// Single source of truth for the referral figures shown to members.
// Decided on 2026-11-17. The database rules follow in a separate migration:
// keep both sides identical, and change a number here only with the SQL.

export const REFERRAL_RULES = {
  /** Step 1: the referred person publishes a first stay or a first place. */
  step1: { referrer: 60, referred: 80 },
  /** Step 2: the referred person pays the member price (verification). */
  step2: { referrer: 160, referred: 180 },
  /** Maximum number of referred people that earn points for a referrer. */
  maxReferred: 8,
  /** Step 1 points are taken back if the stay or place is deleted within this delay. */
  clawbackDays: 7,
  /** An existing account can enter a code within this delay after sign-up. */
  codeWindowDays: 30,
} as const;

const { step1, step2, maxReferred } = REFERRAL_RULES;

export const REFERRAL_TOTALS = {
  /** Points the referrer earns for one fully rewarded referral. */
  perReferrer: step1.referrer + step2.referrer,
  /** Points the referred person earns across both steps. */
  perReferred: step1.referred + step2.referred,
  /** Ceiling for a referrer over all rewarded referrals. */
  maxReferrer: (step1.referrer + step2.referrer) * maxReferred,
} as const;
