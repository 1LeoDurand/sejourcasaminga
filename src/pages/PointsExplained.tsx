import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight, Home, Coins, Plane, Gift, UserCheck, MapPin, BedDouble, Handshake,
  Users, Sofa, Tag, Mountain, Scale, HeartHandshake,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { REFERRAL_TOTALS } from "@/lib/referral-rules";
import heroImage from "@/assets/hero-trudeslund.webp";

// Public explainer for the points rules. Every figure below mirrors the real rules
// (SQL functions add_points triggers, accept_stay_request, src/lib/points-valuation.ts);
// see suivi/REGLES-POINTS-2026-11-16.md for the sources. Do not add a rule here
// without checking it against the code.

const PointsExplained = () => {
  const { t } = useTranslation();
  const p = (k: string, vars?: Record<string, string | number>) => t(`pointsPage.${k}`, vars);

  const STEPS = [
    { icon: Home, title: p("step1Title"), body: p("step1Body") },
    { icon: Coins, title: p("step2Title"), body: p("step2Body") },
    { icon: Plane, title: p("step3Title"), body: p("step3Body") },
  ];

  const EARN = [
    { icon: Gift, amount: "+50", title: p("earnWelcomeTitle"), body: p("earnWelcomeBody"), cta: p("earnWelcomeCta"), to: "/auth?tab=signup" },
    { icon: UserCheck, amount: "+100", title: p("earnProfileTitle"), body: p("earnProfileBody"), cta: p("earnProfileCta"), to: "/edit-profile" },
    { icon: MapPin, amount: "+30", title: p("earnPlaceTitle"), body: p("earnPlaceBody"), cta: p("earnPlaceCta"), to: "/create-place" },
    { icon: BedDouble, amount: "+20", title: p("earnListingTitle"), body: p("earnListingBody"), cta: p("earnListingCta"), to: "/create-listing" },
    { icon: Handshake, amount: `+${REFERRAL_TOTALS.perReferrer}`, title: p("earnReferralTitle"), body: p("earnReferralBody", { referrer: REFERRAL_TOTALS.perReferrer, referred: REFERRAL_TOTALS.perReferred }), cta: p("earnReferralCta"), to: "/parrainage" },
    { icon: Home, amount: p("earnHostingValue"), title: p("earnHostingTitle"), body: p("earnHostingBody"), cta: p("earnHostingCta"), to: "/points" },
  ];

  const CALC = [
    { icon: Users, title: p("calc1Title"), body: p("calc1Body") },
    { icon: Sofa, title: p("calc2Title"), body: p("calc2Body") },
    { icon: Tag, title: p("calc3Title"), body: p("calc3Body") },
    { icon: Mountain, title: p("calc4Title"), body: p("calc4Body") },
  ];

  const FAQ = [
    { q: p("faq1Q"), a: p("faq1A") },
    { q: p("faq2Q"), a: p("faq2A") },
    { q: p("faq3Q"), a: p("faq3A") },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEO title={p("seoTitle")} description={p("seoDesc")} canonical="/comment-fonctionnent-les-points" />
      <Navbar />
      <main className="flex-1 overflow-x-hidden">
        {/* 1. Hero */}
        <section className="bg-warm">
          <div className="container max-w-5xl py-12 md:py-20 grid gap-8 md:grid-cols-2 md:items-center">
            <div>
              <h1 className="text-3xl md:text-5xl font-serif font-bold text-foreground mb-4">{p("heroTitle")}</h1>
              <p className="text-muted-foreground text-base md:text-lg leading-relaxed">{p("heroSubtitle")}</p>
              <Link to="/discover" className="mt-6 inline-block">
                <Button size="lg" className="rounded-full px-7">
                  {p("heroCta")} <ArrowRight className="ml-1 h-4 w-4" />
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

        {/* 2. What are points */}
        <section className="container max-w-3xl py-12 md:py-16 space-y-4">
          <h2 className="text-2xl md:text-3xl font-serif text-foreground">{p("whatTitle")}</h2>
          <p className="text-muted-foreground leading-relaxed">{p("whatBody1")}</p>
          <p className="text-muted-foreground leading-relaxed">{p("whatBody2")}</p>
        </section>

        {/* 3. How it works + example */}
        <section className="border-y bg-crema py-12 md:py-16">
          <div className="container max-w-5xl">
            <h2 className="text-2xl md:text-3xl font-serif text-foreground mb-8">{p("howTitle")}</h2>
            <div className="grid gap-8 lg:grid-cols-5">
              <ol className="space-y-4 lg:col-span-3">
                {STEPS.map((s, i) => (
                  <li key={s.title} className="flex gap-4 rounded-2xl border bg-background p-5">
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
              <aside className="lg:col-span-2 rounded-2xl border border-primary/30 bg-primary/5 p-5 md:p-6 self-start">
                <h3 className="font-serif text-lg text-foreground mb-3">{p("exampleTitle")}</h3>
                <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
                  <p>{p("exampleBody1")}</p>
                  <p>{p("exampleBody2")}</p>
                  <p>{p("exampleBody3")}</p>
                </div>
                <p className="mt-4 text-xs text-muted-foreground/80">{p("exampleNote")}</p>
              </aside>
            </div>
          </div>
        </section>

        {/* 4. How to earn */}
        <section className="container max-w-5xl py-12 md:py-16">
          <h2 className="text-2xl md:text-3xl font-serif text-foreground">{p("earnTitle")}</h2>
          <p className="mt-1 mb-8 text-sm text-muted-foreground">{p("earnSub")}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {EARN.map((e) => (
              <div key={e.title} className="flex flex-col rounded-2xl border bg-card p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <e.icon className="h-5 w-5" />
                  </div>
                  <span className="text-lg font-semibold text-olive text-right">{e.amount}</span>
                </div>
                <h3 className="font-semibold text-foreground">{e.title}</h3>
                <p className="mt-1 mb-4 flex-1 text-sm text-muted-foreground leading-relaxed">{e.body}</p>
                <Link to={e.to} className="self-start">
                  <Button variant="outline" size="sm" className="rounded-full">
                    {e.cta} <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* 5. How a stay's value is calculated */}
        <section className="border-y bg-crema py-12 md:py-16">
          <div className="container max-w-5xl">
            <h2 className="text-2xl md:text-3xl font-serif text-foreground">{p("calcTitle")}</h2>
            <p className="mt-1 mb-8 text-sm text-muted-foreground">{p("calcIntro")}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {CALC.map((c) => (
                <div key={c.title} className="flex gap-4 rounded-2xl border bg-background p-5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <c.icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-foreground">{c.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{c.body}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-6 flex items-start gap-2 text-sm text-muted-foreground leading-relaxed">
              <Scale className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{p("calcAdjust")}</span>
            </p>
          </div>
        </section>

        {/* 6. Not money */}
        <section className="container max-w-3xl py-12 md:py-16">
          <div className="rounded-2xl border bg-warm p-6 md:p-8">
            <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <HeartHandshake className="h-5 w-5" />
            </div>
            <h2 className="text-2xl font-serif text-foreground mb-3">{p("notMoneyTitle")}</h2>
            <p className="text-muted-foreground leading-relaxed">{p("notMoneyBody1")}</p>
            <p className="mt-3 text-muted-foreground leading-relaxed">{p("notMoneyBody2")}</p>
            <Link to="/charte" className="mt-5 inline-block">
              <Button variant="outline" size="sm" className="rounded-full">
                {p("notMoneyCta")} <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </section>

        {/* 7. Misconceptions */}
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
          </div>
        </section>

        {/* 8. Final call to action */}
        <section className="bg-primary px-5 py-14 md:py-20">
          <div className="max-w-lg mx-auto text-center">
            <h2 className="text-2xl md:text-3xl font-serif text-primary-foreground leading-snug">{p("ctaTitle")}</h2>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link to="/create-listing">
                <Button size="lg" className="bg-white text-foreground hover:bg-white/90 rounded-full font-medium px-8 shadow-lg">
                  {p("ctaHost")}
                </Button>
              </Link>
              <Link to="/discover">
                <Button size="lg" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/15 hover:text-white rounded-full">
                  {p("ctaExplore")}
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

export default PointsExplained;
