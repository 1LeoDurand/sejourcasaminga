import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight, Share2, FilePlus2, BadgeCheck, Award, Handshake, UserCheck, Coins,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { REFERRAL_RULES, REFERRAL_TOTALS } from "@/lib/referral-rules";
import heroImage from "@/assets/hero-trudeslund.webp";

// Public explainer for the referral programme. Every figure comes from
// src/lib/referral-rules.ts; the SQL rules must stay identical to it.

const ReferralExplained = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const p = (k: string, vars?: Record<string, string | number>) => t(`referralPage.${k}`, vars);
  const { step1, step2, maxReferred, clawbackDays, codeWindowDays } = REFERRAL_RULES;

  const heroTo = user ? "/referrals" : "/auth?tab=signup";
  const heroLabel = user ? p("heroCtaMember") : p("heroCtaGuest");

  const STEPS = [
    { icon: Share2, title: p("step1Title"), body: p("step1Body") },
    { icon: FilePlus2, title: p("step2Title"), body: p("step2Body") },
    { icon: BadgeCheck, title: p("step3Title"), body: p("step3Body") },
  ];

  const fmt = (n: number) => `+${n}`;

  const CARDS = [
    {
      icon: Handshake,
      title: p("gainTitle"),
      sub: p("gainSub"),
      rows: [
        { label: p("stage1"), amount: step1.referrer },
        { label: p("stage2"), amount: step2.referrer },
      ],
      total: REFERRAL_TOTALS.perReferrer,
      note: p("badgeGain"),
      noteIcon: Award,
    },
    {
      icon: UserCheck,
      title: p("gainedTitle"),
      sub: p("gainedSub"),
      rows: [
        { label: p("stage1"), amount: step1.referred },
        { label: p("stage2"), amount: step2.referred },
      ],
      total: REFERRAL_TOTALS.perReferred,
      note: p("badgeGained"),
      noteIcon: BadgeCheck,
    },
  ];

  const FAQ = [
    { q: p("faq1Q"), a: p("faq1A", { max: maxReferred, maxTotal: REFERRAL_TOTALS.maxReferrer.toLocaleString(i18n.language) }) },
    { q: p("faq2Q"), a: p("faq2A") },
    { q: p("faq3Q"), a: p("faq3A") },
    { q: p("faq4Q"), a: p("faq4A", { days: clawbackDays }) },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEO title={p("seoTitle")} description={p("seoDesc")} canonical="/parrainage" />
      <Navbar />
      <main className="flex-1 overflow-x-hidden">
        {/* 1. Hero */}
        <section className="bg-warm">
          <div className="container max-w-5xl py-12 md:py-20 grid gap-8 md:grid-cols-2 md:items-center">
            <div>
              <h1 className="text-3xl md:text-5xl font-serif font-bold text-foreground mb-4">{p("heroTitle")}</h1>
              <p className="text-muted-foreground text-base md:text-lg leading-relaxed">{p("heroSubtitle")}</p>
              <Link to={heroTo} className="mt-6 inline-block">
                <Button size="lg" className="rounded-full px-7">
                  {heroLabel} <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              </Link>
            </div>
            <div>
              <div className="overflow-hidden rounded-3xl shadow-lg aspect-[4/3]">
                <img src={heroImage} alt={t("home.heroImageAlt")} className="h-full w-full object-cover" />
              </div>
              <a
                href="https://commons.wikimedia.org/wiki/File:Vandkunsten,_architects-_trudeslund_cohousing_community,_birker%C3%B8d,_copenhagen_1979-1981_(6314795544).jpg"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 block text-right text-[10px] leading-tight text-muted-foreground hover:underline"
              >
                {t("home.heroPhotoCredit")}
              </a>
            </div>
          </div>
        </section>

        {/* 2. How it works */}
        <section className="container max-w-5xl py-12 md:py-16">
          <h2 className="text-2xl md:text-3xl font-serif text-foreground mb-8">{p("howTitle")}</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4 rounded-2xl border bg-card p-5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <s.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-primary mb-1">0{i + 1}</p>
                  <h3 className="font-semibold text-foreground">{s.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* 3. What each side earns + example */}
        <section className="border-y bg-crema py-12 md:py-16">
          <div className="container max-w-5xl">
            <div className="grid gap-4 md:grid-cols-2">
              {CARDS.map((c) => (
                <div key={c.title} className="flex flex-col rounded-2xl border bg-background p-5 md:p-6">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <c.icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-serif text-xl text-foreground leading-tight">{c.title}</h2>
                      <p className="text-xs text-muted-foreground">{c.sub}</p>
                    </div>
                  </div>
                  <ul className="divide-y">
                    {c.rows.map((r) => (
                      <li key={r.label} className="flex items-center justify-between gap-4 py-3">
                        <span className="min-w-0 text-sm text-muted-foreground">{r.label}</span>
                        <span className="shrink-0 text-lg font-semibold text-olive">
                          {fmt(r.amount)} <span className="text-xs font-normal text-muted-foreground">{p("pointsUnit")}</span>
                        </span>
                      </li>
                    ))}
                    <li className="flex items-center justify-between gap-4 py-3">
                      <span className="text-sm font-semibold text-foreground">{p("total")}</span>
                      <span className="shrink-0 text-lg font-semibold text-foreground">
                        {fmt(c.total)} <span className="text-xs font-normal text-muted-foreground">{p("pointsUnit")}</span>
                      </span>
                    </li>
                  </ul>
                  <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground leading-relaxed">
                    <c.noteIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{c.note}</span>
                  </p>
                </div>
              ))}
            </div>

            <aside className="mt-6 rounded-2xl border border-primary/30 bg-primary/5 p-5 md:p-6">
              <h3 className="font-serif text-lg text-foreground mb-3">{p("exampleTitle")}</h3>
              <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
                <p>{p("exampleBody1")}</p>
                <p>{p("exampleBody2", { s1r: step1.referrer, s1d: step1.referred })}</p>
                <p>{p("exampleBody3", { s2r: step2.referrer, s2d: step2.referred })}</p>
                <p className="font-medium text-foreground">
                  {p("exampleBody4", { totalR: REFERRAL_TOTALS.perReferrer, totalD: REFERRAL_TOTALS.perReferred })}
                </p>
              </div>
              <p className="mt-4 text-xs text-muted-foreground/80">{p("exampleNote")}</p>
            </aside>
          </div>
        </section>

        {/* 4. Already signed up */}
        <section className="container max-w-3xl py-12 md:py-16">
          <div className="rounded-2xl border bg-warm p-6 md:p-8">
            <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <UserCheck className="h-5 w-5" />
            </div>
            <h2 className="text-2xl font-serif text-foreground mb-3">{p("alreadyTitle")}</h2>
            <p className="text-muted-foreground leading-relaxed">{p("alreadyBody")}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground leading-relaxed">
              <li>{p("alreadyCond1", { days: codeWindowDays })}</li>
              <li>{p("alreadyCond2")}</li>
            </ul>
            {user && (
              <Link to="/edit-profile" className="mt-5 inline-block">
                <Button variant="outline" size="sm" className="rounded-full">
                  {p("alreadyCta")} <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Button>
              </Link>
            )}
          </div>
        </section>

        {/* 5. Rules FAQ */}
        <section className="border-y bg-crema py-12 md:py-16">
          <div className="container max-w-3xl">
            <h2 className="text-2xl md:text-3xl font-serif text-foreground mb-6">{p("faqTitle")}</h2>
            <dl className="space-y-4">
              {FAQ.map((f) => (
                <div key={f.q} className="rounded-2xl border bg-background p-5">
                  <dt className="font-semibold text-foreground">{f.q}</dt>
                  <dd className="mt-1 text-sm text-muted-foreground leading-relaxed">{f.a}</dd>
                </div>
              ))}
            </dl>
            <Link
              to="/comment-fonctionnent-les-points"
              className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
            >
              <Coins className="h-4 w-4" /> {p("pointsLink")}
            </Link>
          </div>
        </section>

        {/* 6. Final call to action */}
        <section className="bg-primary px-5 py-14 md:py-20">
          <div className="max-w-lg mx-auto text-center">
            <h2 className="text-2xl md:text-3xl font-serif text-primary-foreground leading-snug">{p("ctaTitle")}</h2>
            <div className="mt-7 flex justify-center">
              <Link to={heroTo}>
                <Button size="lg" className="bg-white text-foreground hover:bg-white/90 rounded-full font-medium px-8 shadow-lg">
                  {user ? p("ctaMember") : p("ctaGuest")}
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default ReferralExplained;
