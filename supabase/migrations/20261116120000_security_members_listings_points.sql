-- ============================================================================
-- Revue du 2026-11-17 (relecture critique, Opus) : PRÊTE À APPLIQUER.
--   Décisions de Léo intégrées :
--     - B6 ajouté : +30 « lieu ajouté » plafonné aux 3 premiers lieux (net des
--       reprises B5) d'un même compte. Non rétroactif.
--     - Aucune limite de 24 h sur le parrainage dans ce fichier (il n'y en avait
--       pas ; la refonte « 30 jours » viendra en migration 2).
--     - Testeuse 5146b586… : la migration n'écrit aucune donnée, son solde (180)
--       reste inchangé (vérifié après l'essai à blanc). Attention : son annonce
--       7df46d5e… a rapporté +20 (listing_created) ; si on la supprime un jour,
--       B5 reprendra ces 20 points.
--   Corrections faites :
--     - enforce_listing_points_bracket : OLD n'est plus lu sur INSERT (plus de
--       dépendance à l'ordre d'évaluation d'un OR avec OLD nul).
--     - GRANT : execute retiré à anon/public/authenticated sur les fonctions de
--       déclencheur de points déjà existantes (on_place_created_points,
--       on_listing_created_points, on_referral_completed,
--       award_profile_completion_bonus).
--     - Bloc ROLLBACK complété pour B6.
--   Vérifié en base (lecture) : noms de tables / colonnes / contraintes ;
--   tous les appelants de add_points (on_place_created_points,
--   on_listing_created_points, on_referral_completed, award_profile_completion_bonus,
--   reverse_creation_points, accept_stay_request, revert_stay_acceptance) sont
--   SECURITY DEFINER propriété de postgres : ils gardent le droit d'exécution.
--   Edge Functions : toutes en service_role (pas de RLS, droits conservés) ;
--   aucune n'appelle add_points ni n'écrit dans place_members / listings / referrals.
--   Essai à blanc : migration entière + 17 tests (rôle authenticated simulé)
--   dans un bloc DO terminé par une exception (annulation garantie) : tous les
--   tests conformes, rien n'a persisté.
--   Risques résiduels hors périmètre : le créateur d'un lieu peut encore changer
--   attraction_level / shared_amenities de son lieu (gonfle la suggestion de
--   ±30 %) ; un créateur qui supprime son lieu supprime en cascade les annonces
--   des autres membres ; file d'e-mails ouverte (migration séparée prévue).
-- ============================================================================
--
-- 20261116120000_security_members_listings_points.sql
--
-- Step 1 (urgent) of PLAN-ADHESION-ARCHIVAGE-2026-11-16:
--   A. Close the membership hole on place_members / listings.
--   B. Points rules decided on 2026-11-16 + close every client path that can
--      credit points outside the rules.
--
-- STATUS: NOT APPLIED. Prepared on 2026-11-16, read-only checks only.
-- Target: giekhaohqksirsadkfnt (sejour.casaminga.com).
--
-- What this migration does
--   A1. place_members: no more self-join on someone else's place, role / place_id
--       no longer editable by the member (column-level grants + UPDATE with check).
--   A2. New trigger: a place's creator becomes a member (role 'admin') on insert.
--   A3. TRANSITIONAL shim so that the current front (CreatePlace*.tsx still calls
--       useJoinPlace right after creating the place) keeps working: a creator may
--       still insert himself on HIS OWN place; the duplicate row created by A2 is
--       absorbed. To drop in step 2 once useJoinPlace is gone.
--   A4. New admin RPC admin_review_claim_request (the current client flow fails
--       silently on places / place_members because of RLS).
--   A5. listings: insert only on a place where the host is a member (or admin);
--       place_id can only be changed to such a place; DELETE is admin-only.
--   B1. No more +10 points per availability (trigger dropped; past points kept).
--   B3. add_points is no longer callable from the API (it was granted to anon!).
--       referrals: clients can no longer insert/update a 'completed' referral
--       (each completed row credits +50/+50). Signup bonus made idempotent.
--   B4. listings.points_per_night locked to the ±30 % bracket around a suggestion
--       computed server-side (points_suggested is now overwritten by the DB).
--   B5. Anti-loop: deleting a place / listing takes back the +30 / +20 it earned.
--   B6. +30 "place created" capped at 3 places per account (net of B5).
--
-- GRANT rule of this project (20260626170000_security_hardening.sql):
--   every SECURITY DEFINER function -> revoke execute from anon, public;
--   grant execute to authenticated only when the client must call it.
--   Trigger-only functions -> revoke from anon, public, authenticated.
--
-- Client roles are detected with current_user in ('authenticated','anon') inside
-- SECURITY INVOKER trigger functions: inside SECURITY DEFINER RPCs (owner
-- postgres) current_user is 'postgres', so server-side flows are not blocked.
-- ============================================================================

begin;

set local lock_timeout = '5s';

-- ----------------------------------------------------------------------------
-- 0. Helpers
-- ----------------------------------------------------------------------------

-- Is _user an accepted member of _place? (one row in place_members = member)
create or replace function public.is_place_member(_place uuid, _user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select _user is not null
     and exists (select 1 from public.place_members
                  where place_id = _place and user_id = _user)
$$;

-- Server-side points suggestion from raw values (same formula as
-- suggest_points_per_night(listing_id), which needs an existing row).
create or replace function public.compute_points_suggestion(
  _capacity integer, _listing_type text, _place_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select greatest(10, (round(
      ( 50
        + greatest(least(coalesce(_capacity, 2), 8) - 2, 0) * 12
        + least(coalesce(array_length(pl.shared_amenities, 1), 0) * 3, 30)
      )
      * case _listing_type
          when 'home_exchange'  then 1.0
          when 'immersion_stay' then 0.8
          when 'hosted_stay'    then 0.7
          when 'private_room'   then 0.6
          when 'guest_room'     then 0.6
          else 0.8 end
      * case coalesce(pl.attraction_level, 'standard')
          when 'prime'     then 1.3
          when 'near_site' then 1.15
          else 1.0 end
      / 5.0) * 5))::int
  from public.places pl
  where pl.id = _place_id
$$;

-- ----------------------------------------------------------------------------
-- A1. place_members: RLS + column grants
-- ----------------------------------------------------------------------------

drop policy if exists "Users can join places" on public.place_members;
drop policy if exists "Users can update their membership" on public.place_members;
drop policy if exists "Members can edit their relationship" on public.place_members;
drop policy if exists "Creators can add themselves to their own place (transitional)" on public.place_members;

-- Role, place_id, user_id are no longer writable by clients.
revoke insert, update on public.place_members from anon, authenticated;
grant insert (place_id, user_id, relationship_to_place) on public.place_members to authenticated;  -- A3 only
grant update (relationship_to_place) on public.place_members to authenticated;

create policy "Members can edit their relationship" on public.place_members
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- "Users can leave places" (DELETE own row) and the public SELECT are kept.

-- ----------------------------------------------------------------------------
-- A2. Creator becomes member automatically
-- ----------------------------------------------------------------------------

create or replace function public.on_place_created_add_creator()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Seeds may use a created_by that is not a real account (FK on user_id).
  if exists (select 1 from auth.users where id = new.created_by) then
    insert into public.place_members (place_id, user_id, role, relationship_to_place)
    values (new.id, new.created_by, 'admin', 'Co-fondateur·ice')
    on conflict (place_id, user_id) do nothing;
  end if;
  return new;
end
$$;

drop trigger if exists on_place_created_add_creator on public.places;
create trigger on_place_created_add_creator
  after insert on public.places
  for each row execute function public.on_place_created_add_creator();

-- ----------------------------------------------------------------------------
-- A3. TRANSITIONAL: keep CreatePlace.tsx / CreatePlaceQuick.tsx working until
--     their useJoinPlace call is removed (step 2). Drop both objects then.
-- ----------------------------------------------------------------------------

-- A creator may (re)insert himself on his own place, nothing else.
create policy "Creators can add themselves to their own place (transitional)" on public.place_members
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.places p
                 where p.id = place_id and p.created_by = auth.uid())
  );

-- The A2 trigger already inserted the creator: absorb the duplicate client
-- insert instead of failing on the unique (place_id, user_id) constraint.
-- SECURITY INVOKER on purpose: runs as the client, only touches his own row
-- (DELETE policy "Users can leave places"), and is a no-op for server flows.
-- If the RLS check fails afterwards, the whole statement (delete included)
-- is rolled back.
create or replace function public.place_members_absorb_client_duplicate()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  _old public.place_members;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  select * into _old from public.place_members
   where place_id = new.place_id and user_id = new.user_id;
  if found then
    delete from public.place_members where id = _old.id;
    new.role      := _old.role;        -- keep 'admin' set by the A2 trigger
    new.joined_at := _old.joined_at;
    new.relationship_to_place := coalesce(new.relationship_to_place, _old.relationship_to_place);
  else
    new.role := 'member';              -- column not granted anyway; belt and braces
  end if;
  return new;
end
$$;

drop trigger if exists place_members_absorb_client_duplicate on public.place_members;
create trigger place_members_absorb_client_duplicate
  before insert on public.place_members
  for each row execute function public.place_members_absorb_client_duplicate();

-- ----------------------------------------------------------------------------
-- A4. Claim approval as one atomic admin RPC
--     (src/hooks/use-claim-requests.ts useReviewClaimRequest fails silently on
--      places + place_members today; the front switches to this RPC in step 2)
-- ----------------------------------------------------------------------------

create or replace function public.admin_review_claim_request(_id uuid, _approve boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _r public.place_claim_requests;
begin
  if not public.has_role(auth.uid(), 'admin'::app_role) then
    raise exception 'admin only' using errcode = '42501';
  end if;

  select * into _r from public.place_claim_requests where id = _id for update;
  if not found then raise exception 'claim request not found'; end if;
  if _r.status <> 'pending' then raise exception 'claim request already reviewed'; end if;

  update public.place_claim_requests
     set status      = case when _approve then 'approved' else 'rejected' end,
         reviewed_by = auth.uid(),
         reviewed_at = now()
   where id = _id;

  if _approve then
    update public.places
       set claim_status = 'claimed', claimed_by_user_id = _r.user_id, claimed_at = now()
     where id = _r.place_id;

    insert into public.place_members (place_id, user_id, role, relationship_to_place)
    values (_r.place_id, _r.user_id, 'admin', 'Gestionnaire vérifié')
    on conflict (place_id, user_id)
      do update set role = 'admin', relationship_to_place = excluded.relationship_to_place;
  else
    update public.places
       set claim_status = case when is_imported then 'imported' else 'claimed' end
     where id = _r.place_id
       and claimed_by_user_id is null
       and claim_status = 'claim_pending';
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- A5. listings: membership required, DELETE admin-only
-- ----------------------------------------------------------------------------

drop policy if exists "Hosts can create listings" on public.listings;
drop policy if exists "Members can create listings on their place" on public.listings;
create policy "Members can create listings on their place" on public.listings
  for insert to authenticated
  with check (
    auth.uid() = host_id
    and (public.is_place_member(place_id, auth.uid())
         or public.has_role(auth.uid(), 'admin'::app_role))
  );

-- UPDATE policy "Hosts can update their listings" is kept (its USING also acts
-- as WITH CHECK, so host_id cannot be reassigned). Moving a listing to another
-- place is guarded by a trigger: a host who left the place can still edit or
-- unpublish his listing, but cannot re-attach it to a place he is not in.
create or replace function public.guard_listing_place_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon')
     and new.place_id is distinct from old.place_id
     and not (public.is_place_member(new.place_id, auth.uid())
              or public.has_role(auth.uid(), 'admin'::app_role)) then
    raise exception 'NOT_PLACE_MEMBER: you must be a member of this place'
      using errcode = '42501';
  end if;
  return new;
end
$$;

drop trigger if exists guard_listing_place_change on public.listings;
create trigger guard_listing_place_change
  before update of place_id on public.listings
  for each row execute function public.guard_listing_place_change();

-- Hosts no longer hard-delete (cascade would destroy other members' stay
-- requests and reviews). Archiving comes in the next step.
drop policy if exists "Hosts can delete their listings" on public.listings;
drop policy if exists "Admins can delete listings" on public.listings;
create policy "Admins can delete listings" on public.listings
  for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'::app_role));

-- ----------------------------------------------------------------------------
-- B1. No more points for an added availability (past points are kept)
-- ----------------------------------------------------------------------------

drop trigger if exists on_availability_created_add_points on public.availabilities;
-- Function on_availability_created_points() is kept (unused) for rollback.

-- ----------------------------------------------------------------------------
-- B3. No client path may credit points
-- ----------------------------------------------------------------------------

-- add_points(user, amount, ...) was executable by PUBLIC, anon, authenticated:
-- anyone could credit any amount to anyone through /rest/v1/rpc/add_points.
-- Callers are SECURITY DEFINER functions owned by postgres (triggers,
-- accept_stay_request, revert_stay_acceptance): they keep working.
revoke execute on function public.add_points(uuid, integer, text, text, uuid)
  from public, anon, authenticated;

-- referrals: each row that becomes 'completed' credits +50 / +50
-- (on_referral_completed). Clients may only create 'pending' invitations and
-- flag email_sent; completion goes through claim_referral() (definer) only.
create or replace function public.guard_referral_client_write()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'pending' or new.referred_user_id is not null or new.completed_at is not null then
      raise exception 'REFERRAL_FORBIDDEN: only pending invitations can be created'
        using errcode = '42501';
    end if;
  else
    if new.status           is distinct from old.status
       or new.referred_user_id is distinct from old.referred_user_id
       or new.referrer_user_id is distinct from old.referrer_user_id
       or new.code             is distinct from old.code
       or new.completed_at     is distinct from old.completed_at then
      raise exception 'REFERRAL_FORBIDDEN: referral status is server-managed'
        using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

drop trigger if exists guard_referral_client_write on public.referrals;
create trigger guard_referral_client_write
  before insert or update on public.referrals
  for each row execute function public.guard_referral_client_write();

-- Signup bonus: deleting then re-inserting one's profile (both allowed by RLS)
-- added a new +50 line to the ledger each time. Make it once per user.
create or replace function public.initialize_user_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.point_balances (user_id, balance) values (new.user_id, 50)
  on conflict (user_id) do nothing;
  if not exists (select 1 from public.point_transactions
                  where user_id = new.user_id and type = 'signup_bonus') then
    insert into public.point_transactions (user_id, amount, type, description)
    values (new.user_id, 50, 'signup_bonus', 'Bonus de bienvenue');
  end if;
  if not exists (select 1 from public.referrals
                  where referrer_user_id = new.user_id and referred_user_id is null
                    and referred_email is null) then
    insert into public.referrals (referrer_user_id, code)
    values (new.user_id, 'CM-' || substr(md5(random()::text), 1, 8))
    on conflict do nothing;
  end if;
  return new;
end
$$;

-- ----------------------------------------------------------------------------
-- B4. points_per_night locked to ±30 % of a server-side suggestion
--
-- Front (src/lib/points-valuation.ts priceBracket):
--   min = max(round5(s * 0.7), 10), max = round5(s * 1.3), step 5.
-- DB bounds are the widest multiples of 5 around the same values
--   lo = max(10, floor5(s * 0.7)), hi = ceil5(s * 1.3)
-- so every value the slider can produce is accepted (checked for s = 10..400),
-- and nothing beyond ±30 % plus at most one rounding step of 5 passes.
-- points_suggested is overwritten with the DB value (the client sent it).
-- Enforced for client roles on INSERT and when price, capacity, type or place
-- change (capacity / type / place change would otherwise let a host keep a
-- price computed for a bigger listing). Server flows (admin_merge_places,
-- SQL editor) only get points_suggested refreshed.
-- ----------------------------------------------------------------------------

create or replace function public.enforce_listing_points_bracket()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  _s     integer;
  _lo    integer;
  _hi    integer;
  _check boolean;
begin
  _s := public.compute_points_suggestion(new.capacity, new.listing_type::text, new.place_id);
  if _s is null then
    return new;                        -- place not found: the FK will reject the row
  end if;
  new.points_suggested := _s;

  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  -- OLD is only read on UPDATE (no reliance on OR short-circuit with a null OLD).
  if tg_op = 'INSERT' then
    _check := true;
  else
    _check := new.points_per_night is distinct from old.points_per_night
           or new.capacity         is distinct from old.capacity
           or new.listing_type     is distinct from old.listing_type
           or new.place_id         is distinct from old.place_id;
  end if;

  if _check then
    _lo := greatest(10, (floor(_s * 0.7 / 5) * 5)::int);
    _hi := (ceil(_s * 1.3 / 5) * 5)::int;
    if new.points_per_night < _lo or new.points_per_night > _hi then
      raise exception 'POINTS_OUT_OF_RANGE: % points per night is outside % - % (suggested %)',
        new.points_per_night, _lo, _hi, _s
        using errcode = '23514';
    end if;
  end if;
  return new;
end
$$;

drop trigger if exists enforce_listing_points_bracket on public.listings;
create trigger enforce_listing_points_bracket
  before insert or update of points_per_night, points_suggested, capacity, listing_type, place_id
  on public.listings
  for each row execute function public.enforce_listing_points_bracket();

-- ----------------------------------------------------------------------------
-- B5. Anti-loop: deleting a place / listing takes back the points it earned
--     (create -> delete -> create used to earn +30 / +20 each time).
--     Once per object; skipped when the owner account no longer exists
--     (cascade from a user deletion). The balance may go below zero if the
--     points were already spent.
-- ----------------------------------------------------------------------------

create or replace function public.reverse_creation_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _award_type text;
  _rev_type   text;
  _label      text;
  _user       uuid;
  _amount     integer;
begin
  if tg_table_name = 'places' then
    _award_type := 'place_created';   _rev_type := 'place_deleted';   _label := old.name;
  else
    _award_type := 'listing_created'; _rev_type := 'listing_deleted'; _label := old.title;
  end if;

  select user_id, amount into _user, _amount
    from public.point_transactions
   where type = _award_type and related_id = old.id
   order by created_at
   limit 1;
  if not found or _amount <= 0 then return old; end if;
  if exists (select 1 from public.point_transactions
              where type = _rev_type and related_id = old.id) then return old; end if;
  if not exists (select 1 from auth.users where id = _user) then return old; end if;

  perform public.add_points(_user, -_amount, _rev_type,
                            'Points repris (suppression) : ' || coalesce(_label, ''), old.id);
  return old;
end
$$;

drop trigger if exists reverse_place_creation_points on public.places;
create trigger reverse_place_creation_points
  after delete on public.places
  for each row execute function public.reverse_creation_points();

drop trigger if exists reverse_listing_creation_points on public.listings;
create trigger reverse_listing_creation_points
  after delete on public.listings
  for each row execute function public.reverse_creation_points();

-- ----------------------------------------------------------------------------
-- B6. Cap the +30 "place created" award at 3 places per account
--     (decided by Léo on 2026-11-17). Counts net awards: a place deleted with
--     its +30 taken back by B5 frees one slot. Not retroactive.
-- ----------------------------------------------------------------------------

create or replace function public.on_place_created_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _net integer;
begin
  select count(*) filter (where type = 'place_created')
       - count(*) filter (where type = 'place_deleted')
    into _net
    from public.point_transactions
   where user_id = new.created_by
     and type in ('place_created', 'place_deleted');
  if _net < 3 then
    perform public.add_points(new.created_by, 30, 'place_created',
                              'Lieu ajouté : ' || new.name, new.id);
  end if;
  return new;
end
$$;

-- ----------------------------------------------------------------------------
-- GRANTs
-- ----------------------------------------------------------------------------

-- Called by RLS / invoker triggers on behalf of the client: authenticated only.
revoke execute on function public.is_place_member(uuid, uuid)                    from anon, public;
revoke execute on function public.compute_points_suggestion(integer, text, uuid) from anon, public;
revoke execute on function public.admin_review_claim_request(uuid, boolean)      from anon, public;
grant  execute on function public.is_place_member(uuid, uuid)                    to authenticated;
grant  execute on function public.compute_points_suggestion(integer, text, uuid) to authenticated;
grant  execute on function public.admin_review_claim_request(uuid, boolean)      to authenticated;

-- Trigger-only functions: nobody calls them through the API.
revoke execute on function public.on_place_created_add_creator()          from anon, public, authenticated;
revoke execute on function public.place_members_absorb_client_duplicate() from anon, public, authenticated;
revoke execute on function public.guard_listing_place_change()            from anon, public, authenticated;
revoke execute on function public.guard_referral_client_write()           from anon, public, authenticated;
revoke execute on function public.enforce_listing_points_bracket()        from anon, public, authenticated;
revoke execute on function public.reverse_creation_points()               from anon, public, authenticated;
revoke execute on function public.initialize_user_points()                from anon, public, authenticated;
revoke execute on function public.on_availability_created_points()        from anon, public, authenticated;
-- Pre-existing point triggers, still granted to anon (harmless: a trigger
-- function cannot be called directly, but keep the project rule).
revoke execute on function public.on_place_created_points()               from anon, public, authenticated;
revoke execute on function public.on_listing_created_points()             from anon, public, authenticated;
revoke execute on function public.on_referral_completed()                 from anon, public, authenticated;
revoke execute on function public.award_profile_completion_bonus()        from anon, public, authenticated;

commit;

-- ============================================================================
-- VERIFICATIONS (read-only, run after applying)
-- ============================================================================
--
-- V1. Policies on place_members / listings: expect
--     place_members: SELECT public, DELETE own, UPDATE "Members can edit their relationship",
--                    INSERT only "Creators can add themselves ... (transitional)"
--     listings: INSERT "Members can create listings on their place",
--               DELETE "Admins can delete listings", no "Hosts can delete ..."
-- select c.relname, p.polname, p.polcmd,
--        pg_get_expr(p.polqual, p.polrelid) as using_expr,
--        pg_get_expr(p.polwithcheck, p.polrelid) as check_expr
--   from pg_policy p join pg_class c on c.oid = p.polrelid
--  where c.relname in ('place_members', 'listings') order by 1, 2;
--
-- V2. Column grants on place_members: authenticated has INSERT only on
--     place_id, user_id, relationship_to_place and UPDATE only on relationship_to_place.
-- select grantee, privilege_type, column_name
--   from information_schema.column_privileges
--  where table_name = 'place_members' and grantee in ('anon', 'authenticated')
--    and privilege_type in ('INSERT', 'UPDATE') order by 1, 2, 3;
-- select grantee, privilege_type from information_schema.role_table_grants
--  where table_name = 'place_members' and grantee in ('anon','authenticated')
--    and privilege_type in ('INSERT','UPDATE');            -- expect 0 rows
--
-- V3. add_points no longer executable by the API roles (expect false, false, false).
-- select has_function_privilege('anon',          'public.add_points(uuid,integer,text,text,uuid)', 'execute'),
--        has_function_privilege('authenticated', 'public.add_points(uuid,integer,text,text,uuid)', 'execute'),
--        has_function_privilege('public',        'public.add_points(uuid,integer,text,text,uuid)', 'execute');
--
-- V4. Triggers present / dropped.
-- select c.relname, t.tgname from pg_trigger t join pg_class c on c.oid = t.tgrelid
--  where not t.tgisinternal and c.relname in ('places','place_members','listings','availabilities','referrals')
--  order by 1, 2;
--   expect: no on_availability_created_add_points;
--           on_place_created_add_creator, reverse_place_creation_points (places);
--           place_members_absorb_client_duplicate (place_members);
--           guard_listing_place_change, enforce_listing_points_bracket,
--           reverse_listing_creation_points (listings);
--           guard_referral_client_write (referrals).
--
-- V5. No existing listing outside the bracket (expect 0; 0 before applying).
-- select count(*) from public.listings l
--  cross join lateral (select public.compute_points_suggestion(l.capacity, l.listing_type::text, l.place_id) s) x
--  where l.points_per_night < greatest(10, floor(x.s * 0.7 / 5) * 5)
--     or l.points_per_night > ceil(x.s * 1.3 / 5) * 5;
--
-- V6. Live tests, all inside a transaction that is ROLLED BACK (writes nothing).
--     Replace <TESTER> by a real non-admin user id and <OTHER_PLACE> by a place
--     where that user is not a member. Each "expect error" line must fail;
--     run them one at a time (an error aborts the transaction).
-- begin;
--   set local role authenticated;
--   select set_config('request.jwt.claims', '{"sub":"<TESTER>","role":"authenticated"}', true);
--   insert into public.place_members (place_id, user_id) values ('<OTHER_PLACE>', '<TESTER>');   -- expect RLS error
--   select public.add_points('<TESTER>', 1000, 'hack', null, null);                               -- expect permission denied
--   insert into public.referrals (referrer_user_id, referred_user_id, code, status)
--     values ('<TESTER>', '<TESTER>', 'X-TEST', 'completed');                                      -- expect REFERRAL_FORBIDDEN
--   insert into public.listings (host_id, place_id, title) values ('<TESTER>', '<OTHER_PLACE>', 'x'); -- expect RLS error
-- rollback;
--
-- V7. Advisors: run get_advisors (security, then performance).

-- ============================================================================
-- ROLLBACK (manual, in one transaction). Restores the exact pre-migration state,
-- including the security hole: use only if a blocking regression is found.
-- ============================================================================
-- begin;
-- -- B6
-- create or replace function public.on_place_created_points() returns trigger
--   language plpgsql security definer set search_path to 'public' as $f$
-- BEGIN PERFORM public.add_points(NEW.created_by, 30, 'place_created', 'Lieu ajouté : ' || NEW.name, NEW.id); RETURN NEW; END;
-- $f$;
-- -- B5
-- drop trigger if exists reverse_place_creation_points on public.places;
-- drop trigger if exists reverse_listing_creation_points on public.listings;
-- drop function if exists public.reverse_creation_points();
-- -- B4
-- drop trigger if exists enforce_listing_points_bracket on public.listings;
-- drop function if exists public.enforce_listing_points_bracket();
-- -- B3
-- drop trigger if exists guard_referral_client_write on public.referrals;
-- drop function if exists public.guard_referral_client_write();
-- grant execute on function public.add_points(uuid, integer, text, text, uuid) to public, anon, authenticated;
-- create or replace function public.initialize_user_points() returns trigger
--   language plpgsql security definer set search_path to 'public' as $f$
-- begin
--   insert into public.point_balances (user_id, balance) values (new.user_id, 50) on conflict (user_id) do nothing;
--   insert into public.point_transactions (user_id, amount, type, description) values (new.user_id, 50, 'signup_bonus', 'Bonus de bienvenue');
--   insert into public.referrals (referrer_user_id, code) values (new.user_id, 'CM-' || substr(md5(random()::text), 1, 8)) on conflict do nothing;
--   return new;
-- end $f$;
-- grant execute on function public.initialize_user_points() to public, anon, authenticated;
-- -- B1
-- create trigger on_availability_created_add_points after insert on public.availabilities
--   for each row execute function public.on_availability_created_points();
-- grant execute on function public.on_availability_created_points() to public, anon, authenticated;
-- -- A5
-- drop policy if exists "Admins can delete listings" on public.listings;
-- create policy "Hosts can delete their listings" on public.listings for delete using (auth.uid() = host_id);
-- drop trigger if exists guard_listing_place_change on public.listings;
-- drop function if exists public.guard_listing_place_change();
-- drop policy if exists "Members can create listings on their place" on public.listings;
-- create policy "Hosts can create listings" on public.listings for insert with check (auth.uid() = host_id);
-- -- A4
-- drop function if exists public.admin_review_claim_request(uuid, boolean);
-- -- A3 / A2
-- drop trigger if exists place_members_absorb_client_duplicate on public.place_members;
-- drop function if exists public.place_members_absorb_client_duplicate();
-- drop policy if exists "Creators can add themselves to their own place (transitional)" on public.place_members;
-- drop trigger if exists on_place_created_add_creator on public.places;
-- drop function if exists public.on_place_created_add_creator();
-- -- A1
-- drop policy if exists "Members can edit their relationship" on public.place_members;
-- grant insert, update on public.place_members to anon, authenticated;
-- create policy "Users can join places" on public.place_members for insert with check (auth.uid() = user_id);
-- create policy "Users can update their membership" on public.place_members for update using (auth.uid() = user_id);
-- -- Helpers
-- drop function if exists public.compute_points_suggestion(integer, text, uuid);
-- drop function if exists public.is_place_member(uuid, uuid);
-- commit;
-- Note: rows written meanwhile (creator memberships added by A2, "place_deleted"
-- / "listing_deleted" reversals, points_suggested refreshed) are kept on rollback.
