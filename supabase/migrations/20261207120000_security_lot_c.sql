-- =============================================================================
-- APPLIED on 2026-12-07 (version 20261207161631 security_lot_c), after a dry run.
-- Lot C (2026-12-07) : close the open doors found by the 2026-11-17 audit.
-- Access rules only: no row of data is written by this migration.
--
--   A. audit-01  email queue functions callable by anyone
--   B. audit-02  points created by a request inserted as "accepted"
--                (+ sav-23: request target, dates and status after acceptance)
--   C. audit-05  anyone can add themselves to a conversation
--   D. audit-06  reviews without a stay, self-approved, rewritten by managers
--   E. sav-27    referral rows (invited e-mails) readable by everyone
--   F. sav-37    any member can delete or replace other members' photos;
--                no size or type limit on any bucket
--   G. audit-07  claim request inserted with email_verified = true
--   H. misc      admin_merge_places executable by anon
--   I. sav-40    the first name typed at sign-up was never read
--
-- Compatible with 20261116130000 (migration 2, not applied yet): it drops and
-- recreates the exchange_requests insert policy and the referrals public
-- policy with IF EXISTS, and uses other trigger names.
-- Not covered here (later): audit-03 (address field, UI), audit-04 and
-- audit-09 (Edge functions), audit-10 (has_role & co. are used inside RLS
-- policies evaluated for anon, revoking them would break public pages),
-- audit-11, verify_claim_token (needs a server-side token sent by e-mail).
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- A. Email queue: only the service role (Edge functions) may use it.
-- -----------------------------------------------------------------------------
revoke execute on function public.enqueue_email(text, jsonb) from public, anon, authenticated;
revoke execute on function public.read_email_batch(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.delete_email(text, bigint) from public, anon, authenticated;
revoke execute on function public.move_to_dlq(text, text, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.enqueue_email(text, jsonb) to service_role;
grant execute on function public.read_email_batch(text, integer, integer) to service_role;
grant execute on function public.delete_email(text, bigint) to service_role;
grant execute on function public.move_to_dlq(text, text, bigint, jsonb) to service_role;

alter function public.enqueue_email(text, jsonb) set search_path = public, pgmq;
alter function public.read_email_batch(text, integer, integer) set search_path = public, pgmq;
alter function public.delete_email(text, bigint) set search_path = public, pgmq;
alter function public.move_to_dlq(text, text, bigint, jsonb) set search_path = public, pgmq;

-- -----------------------------------------------------------------------------
-- B. Stay requests
-- -----------------------------------------------------------------------------
-- B1. Insert: a request always starts "pending", without points, on a
--     published listing, addressed to that listing's host.
drop policy if exists "Authenticated users can create requests" on public.exchange_requests;
create policy "Authenticated users can create requests" on public.exchange_requests
  for insert to authenticated
  with check (
    auth.uid() = from_user_id
    and exists (select 1 from public.listings l
                 where l.id = listing_id
                   and l.published = true
                   and l.host_id = to_member_id
                   and l.host_id <> auth.uid())
  );

create or replace function public.guard_exchange_request_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_setting('app.exchange_guard_bypass', true) is distinct from 'on'
     and coalesce(auth.role(), '') <> 'service_role' then
    new.status := 'pending';
    new.points_spent := null;
  end if;
  return new;
end
$$;

drop trigger if exists trg_guard_exchange_request_insert on public.exchange_requests;
create trigger trg_guard_exchange_request_insert
  before insert on public.exchange_requests
  for each row execute function public.guard_exchange_request_insert();

-- B2. Update: besides the existing checks, an accepted request can only be
--     cancelled or completed by the client (going back to "pending" goes
--     through revert_stay_acceptance, which refunds), and its dates are locked.
create or replace function public.guard_exchange_request_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_setting('app.exchange_guard_bypass', true) is distinct from 'on' then
    if new.status = 'accepted' and old.status is distinct from 'accepted' then
      raise exception 'ACCEPT_VIA_RPC_ONLY';
    end if;
    if new.points_spent is distinct from old.points_spent
       or new.from_user_id <> old.from_user_id
       or new.to_member_id <> old.to_member_id
       or new.listing_id   <> old.listing_id then
      raise exception 'PROTECTED_FIELD';
    end if;
    if old.status = 'accepted'
       and new.status not in ('accepted', 'cancelled', 'completed') then
      raise exception 'REVERT_VIA_RPC_ONLY';
    end if;
    if old.status = 'accepted'
       and (new.start_date <> old.start_date or new.end_date <> old.end_date) then
      raise exception 'DATES_LOCKED_AFTER_ACCEPTANCE';
    end if;
  end if;
  return new;
end
$$;

-- B3. Refund what the ledger shows was really paid for this request, never
--     more than points_spent.
create or replace function public.revert_stay_acceptance(_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _req    public.exchange_requests%rowtype;
  _paid   integer;
  _refund integer;
begin
  perform set_config('app.exchange_guard_bypass', 'on', true);

  select * into _req from public.exchange_requests
   where id = _request_id for update;
  if not found then
    raise exception 'REQUEST_NOT_FOUND';
  end if;

  if auth.uid() not in (_req.from_user_id, _req.to_member_id) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if _req.status <> 'accepted' then
    raise exception 'NOT_ACCEPTED';
  end if;

  -- Net amount the traveller paid for this request (redeemed minus refunded).
  select coalesce(-sum(amount), 0)::integer into _paid
    from public.point_transactions
   where user_id = _req.from_user_id
     and related_id = _request_id
     and type in ('stay_redeemed', 'stay_refunded');

  _refund := least(coalesce(_req.points_spent, 0), greatest(_paid, 0));

  if _refund > 0 then
    perform public.add_points(_req.from_user_id, _refund, 'stay_refunded',
      'Remboursement séjour', _request_id);
    perform public.add_points(_req.to_member_id, -_refund, 'stay_reverted',
      'Annulation accueil', _request_id);
  end if;

  update public.exchange_requests
     set status = 'pending', points_spent = null, updated_at = now()
   where id = _request_id;
end
$$;

revoke execute on function public.revert_stay_acceptance(uuid) from public, anon;
grant execute on function public.revert_stay_acceptance(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- C. Conversations: the site never creates them from the browser. Only the
--    server (service role) or an admin may create them or add participants.
--    A participant can only update their own read marker.
-- -----------------------------------------------------------------------------
drop policy if exists "Authenticated users can create conversations" on public.conversations;
drop policy if exists "Authenticated users can add participants" on public.conversation_participants;

create policy "Admins can create conversations" on public.conversations
  for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'::app_role));
create policy "Admins can add participants" on public.conversation_participants
  for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'::app_role));

revoke update on public.conversation_participants from anon, authenticated;
grant update (last_read_at) on public.conversation_participants to authenticated;

-- -----------------------------------------------------------------------------
-- D. Reviews
-- -----------------------------------------------------------------------------
-- D1. Old "reviews" table: the site only reads it. Writes by admins only.
drop policy if exists "Authenticated users can create reviews" on public.reviews;
create policy "Admins can create reviews" on public.reviews
  for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'::app_role));

-- D2. Stay reviews: always start unapproved; a manager can only moderate
--     (approve, note), never rewrite; nobody approves their own review.
create or replace function public.guard_stay_review_write()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  _is_admin boolean := coalesce(public.has_role(auth.uid(), 'admin'::app_role), false);
begin
  if coalesce(auth.role(), '') = 'service_role' or _is_admin then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.approved_by_habitat := false;
    new.approved_at := null;
    new.moderation_note := null;
    return new;
  end if;

  -- UPDATE by the author (pending review only, see policy): no self-approval.
  if auth.uid() = old.user_id then
    if new.approved_by_habitat is distinct from old.approved_by_habitat
       or new.approved_at is distinct from old.approved_at
       or new.moderation_note is distinct from old.moderation_note then
      raise exception 'CANNOT_MODERATE_OWN_REVIEW';
    end if;
    return new;
  end if;

  -- UPDATE by a place manager: moderation columns only.
  if new.user_id is distinct from old.user_id
     or new.place_id is distinct from old.place_id
     or new.listing_id is distinct from old.listing_id
     or new.stay_request_id is distinct from old.stay_request_id
     or new.photos_urls is distinct from old.photos_urls
     or new.text is distinct from old.text
     or new.rating is distinct from old.rating
     or new.is_public is distinct from old.is_public
     or new.created_at is distinct from old.created_at then
    raise exception 'MODERATION_ONLY';
  end if;
  return new;
end
$$;

drop trigger if exists trg_guard_stay_review_write on public.stay_reviews;
create trigger trg_guard_stay_review_write
  before insert or update on public.stay_reviews
  for each row execute function public.guard_stay_review_write();

-- D3. Host reviews: a host can only review a guest they really hosted.
drop policy if exists host_reviews_insert_own on public.host_reviews;
drop policy if exists host_reviews_update_own on public.host_reviews;
create policy host_reviews_insert_own on public.host_reviews
  for insert to authenticated
  with check (
    auth.uid() = host_user_id
    and exists (select 1 from public.exchange_requests r
                 where r.to_member_id = auth.uid()
                   and r.from_user_id = guest_user_id
                   and r.status in ('accepted', 'completed'))
  );
create policy host_reviews_update_own on public.host_reviews
  for update to authenticated
  using (auth.uid() = host_user_id)
  with check (
    auth.uid() = host_user_id
    and exists (select 1 from public.exchange_requests r
                 where r.to_member_id = auth.uid()
                   and r.from_user_id = guest_user_id
                   and r.status in ('accepted', 'completed'))
  );

-- -----------------------------------------------------------------------------
-- E. Referrals: each member only sees their own rows (policy already there).
-- -----------------------------------------------------------------------------
drop policy if exists "Anyone can read referral codes" on public.referrals;

-- -----------------------------------------------------------------------------
-- F. Storage
-- -----------------------------------------------------------------------------
-- F1. place-photos: anyone signed in can add a photo, but only its uploader
--     (or an admin) can replace or delete it.
drop policy if exists "Users can delete their place photos" on storage.objects;
drop policy if exists "Users can update their place photos" on storage.objects;
create policy "Users can delete their place photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'place-photos'
         and (owner_id = auth.uid()::text
              or public.has_role(auth.uid(), 'admin'::app_role)));
create policy "Users can update their place photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'place-photos'
         and (owner_id = auth.uid()::text
              or public.has_role(auth.uid(), 'admin'::app_role)))
  with check (bucket_id = 'place-photos'
              and (owner_id = auth.uid()::text
                   or public.has_role(auth.uid(), 'admin'::app_role)));

-- F2. avatars: upload only into one's own folder (the site uses <uid>/avatar.ext).
drop policy if exists "Authenticated users can upload avatars" on storage.objects;
create policy "Authenticated users can upload avatars" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars'
              and (storage.foldername(name))[1] = auth.uid()::text);

-- F3. Size and type limits (photos are compressed in the browser first).
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/avif','image/heic','image/heif']
 where id = 'place-photos';
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/avif','image/heic','image/heif']
 where id = 'avatars';
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf']
 where id = 'identity-docs';

-- -----------------------------------------------------------------------------
-- G. Claim requests: "e-mail verified" is never set by the browser.
-- -----------------------------------------------------------------------------
create or replace function public.guard_claim_request_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and not coalesce(public.has_role(auth.uid(), 'admin'::app_role), false) then
    new.status := 'pending';
    new.email_verified := false;
    new.email_verified_at := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
  end if;
  return new;
end
$$;

drop trigger if exists trg_guard_claim_request_insert on public.place_claim_requests;
create trigger trg_guard_claim_request_insert
  before insert on public.place_claim_requests
  for each row execute function public.guard_claim_request_insert();

-- -----------------------------------------------------------------------------
-- H. Admin-only function: no reason to be reachable without an account.
-- -----------------------------------------------------------------------------
revoke execute on function public.admin_merge_places from public, anon;

-- -----------------------------------------------------------------------------
-- I. Sign-up: the form sends first_name; never fall back to the e-mail.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data->>'first_name'), ''),
      nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data->>'name'), ''),
      'Membre'
    )
  );
  return new;
end
$$;

commit;

-- =============================================================================
-- Checks (run after applying)
-- =============================================================================
-- V1 email queue closed: 4 rows "false/false/true"
-- select p.proname, has_function_privilege('anon',p.oid,'execute'),
--        has_function_privilege('authenticated',p.oid,'execute'),
--        has_function_privilege('service_role',p.oid,'execute')
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname = 'public'
--    and p.proname in ('enqueue_email','read_email_batch','delete_email','move_to_dlq');
-- V2 policies: select tablename, policyname, cmd from pg_policies
--  where tablename in ('exchange_requests','conversations','conversation_participants',
--                      'reviews','host_reviews','referrals') order by 1, 2;
-- V3 buckets: select id, file_size_limit, allowed_mime_types from storage.buckets;
-- V4 Supabase security advisors.

-- =============================================================================
-- ROLLBACK (only if something essential breaks)
-- =============================================================================
-- begin;
-- grant execute on function public.enqueue_email(text, jsonb) to anon, authenticated;
-- grant execute on function public.read_email_batch(text, integer, integer) to anon, authenticated;
-- grant execute on function public.delete_email(text, bigint) to anon, authenticated;
-- grant execute on function public.move_to_dlq(text, text, bigint, jsonb) to anon, authenticated;
-- drop trigger if exists trg_guard_exchange_request_insert on public.exchange_requests;
-- drop policy if exists "Authenticated users can create requests" on public.exchange_requests;
-- create policy "Authenticated users can create requests" on public.exchange_requests
--   for insert with check (auth.uid() = from_user_id);
-- drop policy if exists "Admins can create conversations" on public.conversations;
-- drop policy if exists "Admins can add participants" on public.conversation_participants;
-- create policy "Authenticated users can create conversations" on public.conversations
--   for insert with check (auth.uid() is not null);
-- create policy "Authenticated users can add participants" on public.conversation_participants
--   for insert with check (auth.uid() is not null);
-- grant update on public.conversation_participants to authenticated;
-- drop policy if exists "Admins can create reviews" on public.reviews;
-- create policy "Authenticated users can create reviews" on public.reviews
--   for insert with check (auth.uid() = author_user_id);
-- drop trigger if exists trg_guard_stay_review_write on public.stay_reviews;
-- drop trigger if exists trg_guard_claim_request_insert on public.place_claim_requests;
-- create policy "Anyone can read referral codes" on public.referrals for select using (true);
-- (storage, host_reviews and bucket limits: restore the definitions listed in
--  0.1 Contexte sejour-casaminga/Beta-tests/AUDIT-SECURITE-2026-11-17.md §7)
-- commit;
