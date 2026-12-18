import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Globe,
  HeartPulse,
  Lock,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Plane,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api.ts';
import { PUBLIC_COPY } from '../../i18n/publicCopy.ts';
import { RouteSchematic } from './RouteSchematic.tsx';
import type { LanguageCode, OrganizationCategory, SiteConfigPublic } from '../../types/domain.ts';

export type PublicPageId =
  | 'home'
  | 'about'
  | 'services'
  | 'institutional'
  | 'events'
  | 'how-it-works'
  | 'register-interest'
  | 'charter-inquiry'
  | 'faq'
  | 'contact'
  | 'privacy'
  | 'terms';

interface PublicSiteProps {
  config: SiteConfigPublic;
  page: PublicPageId;
  lang: LanguageCode;
  onNavigate: (page: PublicPageId) => void;
  onChangeLang: (lang: LanguageCode) => void;
  onOpenAdmin: () => void;
}

const FAQ_ITEMS = [
  {
    topic: 'Who flies',
    q: 'Is Thar Air Access an airline? Who actually operates the aircraft?',
    a: 'No. Thar Air Access is a charter facilitation and group travel organizer. Every flight is operated by a licensed Pakistani airline or aircraft operator (such as candidate operators approached for written quotations). The operating airline remains solely responsible for aircraft, crew, flight operations, safety, permits, and Conditions of Carriage.',
  },
  {
    topic: 'When are flights',
    q: 'Is there a fixed weekly or monthly flight timetable I can book today?',
    a: 'No. We do not publish a fixed timetable at launch. Flights are strictly demand-triggered: an aircraft slot is requested only after sufficient closed-group or institutional demand is verified, written operator quotations are compared, airport readiness is confirmed, and at least 5 days of lead time are available.',
  },
  {
    topic: 'Safety',
    q: 'How are airport readiness and daytime operations handled at Mai Bakhtawar Airport, Islamkot?',
    a: 'Mai Bakhtawar Airport (opened 2018, ~7,000 ft runway) is planned for daytime-only pilot operations because night capability, operating hours, rescue & fire fighting (RFF) category, and ASF arrangements must be confirmed directly with the Pakistan Airports Authority (PAA) and Airport Manager before any flight date is set.',
  },
  {
    topic: 'Payment',
    q: 'Do I have to pay anything when I register my interest?',
    a: 'No. Registering your interest is 100% free and non-binding. During the initial institutional pilot, flights operate either under Mode A (the institution contracts and pays the licensed airline directly while Thar Air Access coordinates) or Mode B (a licensed travel-agency partner manages bookings). Open public ticket sales remain disabled until regulatory clearances are obtained.',
  },
  {
    topic: 'Refunds',
    q: 'What happens if minimum seats are not reached or a flight is cancelled?',
    a: 'If minimum seats are not reached within the window or a flight is cancelled by the company or operator, any applicable funds follow a clear refund or rollover option to a later flight. Passenger-initiated cancellations follow the operating airline’s cancellation terms disclosed before confirmation.',
  },
  {
    topic: 'Data & CNIC',
    q: 'Why do you not ask for my CNIC on the Register Your Interest form?',
    a: 'We follow strict data minimisation. CNIC and identity details are NEVER collected when you simply register interest. Identity details are requested only later if you are formally assigned to a confirmed flight group and required by the operating airline, PAA, or ASF for the 72-hour passenger manifest.',
  },
  {
    topic: 'Languages',
    q: 'Can I get help in Sindhi, Urdu, or Dhatki?',
    a: 'Yes. The website is available in English, Urdu, and Sindhi. For Dhatki speakers, direct support is available via WhatsApp voice messages and phone call-back while written Dhatki script standards and community reviewers are confirmed.',
  },
];

export function PublicSite({
  config,
  page,
  lang,
  onNavigate,
  onChangeLang,
  onOpenAdmin,
}: PublicSiteProps) {
  const t = PUBLIC_COPY[lang];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const whatsappHref = useMemo(() => {
    const digits = config.whatsappNumber.replace(/\D/g, '');
    return `https://wa.me/${digits || '923000000000'}?text=${encodeURIComponent(
      'Assalam-o-Alaikum Thar Air Access, I have a question regarding Tharparkar ↔ Karachi charter facilitation.',
    )}`;
  }, [config.whatsappNumber]);

  const navigateAndScroll = (target: PublicPageId) => {
    setMobileMenuOpen(false);
    onNavigate(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div dir={t.dir} className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#0F172A]">
      {/* Compact Utility Language Strip (keeps Top Bar strictly 3-zone) */}
      <div className="bg-[#0B1F3A] text-slate-200 text-xs border-b border-white/10">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
          <p className="truncate text-slate-300 hidden sm:block">
            {t.tagline}
          </p>
          <div className="flex items-center gap-3 ms-auto">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <Globe className="w-3.5 h-3.5 text-[#5EEAD4]" />
              <span className="sr-only">Language</span>
            </span>
            {config.languages.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => onChangeLang(item.code)}
                className={`px-1.5 py-0.5 rounded text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === item.code
                    ? 'bg-white/15 text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.nativeLabel}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Strict 3-Zone Top Bar (Brand | 5 Concise Nav Links | 1 Primary CTA) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E7DFCF]">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => navigateAndScroll('home')}
            className="flex items-center gap-2.5 text-start cursor-pointer shrink-0"
          >
            <div className="w-9 h-9 rounded-lg bg-[#0F294A] text-white flex items-center justify-center shrink-0">
              <Plane className="w-4 h-4 -rotate-45 text-[#5EEAD4]" />
            </div>
            <div className="leading-tight">
              <span className="block font-bold text-base text-[#0F294A] whitespace-nowrap">
                {t.brand}
              </span>
              <span className="block text-[11px] text-slate-500 whitespace-nowrap">
                Charter Facilitation
              </span>
            </div>
          </button>

          {/* Zone 2: Primary Navigation (5 concise single-line links) */}
          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
            {(
              [
                ['services', t.nav.services],
                ['institutional', t.nav.institutional],
                ['how-it-works', t.nav.howItWorks],
                ['faq', t.nav.faq],
                ['contact', t.nav.contact],
              ] as [PublicPageId, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => navigateAndScroll(id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                  page === id
                    ? 'text-[#0F766E] border-b-2 border-[#0F766E]'
                    : 'text-slate-700 hover:text-[#0F294A]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigateAndScroll('register-interest')}
              className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {t.nav.registerInterest}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 text-[#0F294A] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {(
              [
                ['home', 'Home'],
                ['about', t.footer.about],
                ['services', t.nav.services],
                ['institutional', t.nav.institutional],
                ['events', t.footer.events],
                ['how-it-works', t.nav.howItWorks],
                ['charter-inquiry', t.hero.ctaInquiry],
                ['faq', t.nav.faq],
                ['contact', t.nav.contact],
              ] as [PublicPageId, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => navigateAndScroll(id)}
                className={`w-full text-start px-3 py-3 rounded-lg text-sm font-medium cursor-pointer ${
                  page === id ? 'bg-[#FAF8F4] text-[#0F766E] font-semibold' : 'text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigateAndScroll('register-interest')}
              className="w-full min-h-[44px] mt-2 px-4 py-3 rounded-lg bg-[#0F766E] text-white text-sm font-semibold cursor-pointer"
            >
              {t.nav.registerInterest}
            </button>
          </div>
        )}
      </header>

      {/* Main Page Content */}
      <main className="flex-1">
        {page === 'home' && <HomePage t={t} onNavigate={navigateAndScroll} />}
        {page === 'about' && <AboutPage config={config} onNavigate={navigateAndScroll} />}
        {page === 'services' && <ServicesPage onNavigate={navigateAndScroll} />}
        {page === 'institutional' && <InstitutionalPage onNavigate={navigateAndScroll} />}
        {page === 'events' && <EventsPage onNavigate={navigateAndScroll} />}
        {page === 'how-it-works' && <HowItWorksPage t={t} onNavigate={navigateAndScroll} />}
        {page === 'register-interest' && (
          <RegisterInterestPage config={config} lang={lang} t={t} />
        )}
        {page === 'charter-inquiry' && <CharterInquiryPage config={config} />}
        {page === 'faq' && <FaqPage onNavigate={navigateAndScroll} />}
        {page === 'contact' && (
          <ContactPage config={config} lang={lang} whatsappHref={whatsappHref} />
        )}
        {page === 'privacy' && <PrivacyPolicyPage config={config} />}
        {page === 'terms' && <TermsPage config={config} />}
      </main>

      {/* Mandatory Operating-Airline Disclosure Strip + Footer (SDS Table 24 & FR-SEC-10) */}
      <footer className="bg-[#0F294A] text-slate-200 mt-16 border-t border-[#163863]">
        {/* Persistent Operating-Airline Disclosure Strip */}
        <div className="bg-[#0B1F3A] border-b border-white/10">
          <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#5EEAD4] shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm leading-relaxed text-slate-200">
              {t.disclosureStrip}
            </p>
          </div>
        </div>

        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2">
              <Plane className="w-4 h-4 -rotate-45 text-[#5EEAD4]" />
              <span className="font-bold text-white text-base">{t.brand}</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Proposed Legal Entity: <strong className="text-white">{config.legalEntityName}</strong>
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              {t.dhatkiNotice}
            </p>
            <div className="pt-2 flex flex-wrap gap-3 text-xs">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F766E] text-white font-medium hover:bg-[#115E59]"
              >
                <MessageCircle className="w-4 h-4" />
                {t.footer.whatsappHelp}
              </a>
              <a
                href={`tel:${config.supportPhone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/20 text-white hover:bg-white/10"
              >
                <Phone className="w-4 h-4" />
                <span className="font-mono-data">{config.supportPhone}</span>
              </a>
            </div>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              {t.footer.explore}
            </h3>
            <ul className="grid grid-cols-2 gap-y-2 gap-x-4 text-sm">
              {(
                [
                  ['about', t.footer.about],
                  ['services', t.footer.services],
                  ['institutional', t.footer.institutional],
                  ['events', t.footer.events],
                  ['how-it-works', t.footer.howItWorks],
                  ['register-interest', t.nav.registerInterest],
                  ['charter-inquiry', t.hero.ctaInquiry],
                  ['faq', t.footer.faq],
                ] as [PublicPageId, string][]
              ).map(([id, label]) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => navigateAndScroll(id)}
                    className="text-slate-300 hover:text-white text-start cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              {t.footer.legal}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => navigateAndScroll('contact')}
                  className="text-slate-300 hover:text-white cursor-pointer"
                >
                  {t.footer.contact}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateAndScroll('privacy')}
                  className="text-slate-300 hover:text-white cursor-pointer"
                >
                  {t.footer.privacy}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateAndScroll('terms')}
                  className="text-slate-300 hover:text-white cursor-pointer"
                >
                  {t.footer.terms}
                </button>
              </li>
              <li className="pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5EEAD4] hover:text-white cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {t.footer.staffPortal}
                </button>
              </li>
            </ul>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky WhatsApp Button (SDS Table 25) */}
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contact Thar Air Access on WhatsApp"
        className="sm:hidden fixed bottom-4 end-4 z-40 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-[#0F766E] text-white text-sm font-semibold shadow-lg"
      >
        <MessageCircle className="w-4 h-4" />
        WhatsApp
      </a>
    </div>
  );
}

// ============================================================================
// PAGE 1: HOME
// ============================================================================
function HomePage({
  t,
  onNavigate,
}: {
  t: (typeof PUBLIC_COPY)['en'];
  onNavigate: (p: PublicPageId) => void;
}) {
  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white border-b border-[#E7DFCF]">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
              {t.hero.eyebrow}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F294A] leading-tight">
              {t.hero.title}
            </h1>
            <p className="text-base text-slate-700 leading-relaxed">
              {t.hero.subtitle}
            </p>

            {/* Clear non-booking notice */}
            <div className="rounded-lg border border-amber-300/80 bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
              <span>{t.interestBanner}</span>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('register-interest')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                {t.hero.ctaInterest}
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('charter-inquiry')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg border border-[#0F294A] text-[#0F294A] hover:bg-[#0F294A] hover:text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                {t.hero.ctaInquiry}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <RouteSchematic />
          </div>
        </div>
      </section>

      {/* Regional Benefits (3 real-world outcomes from Design Note §12) */}
      <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-2xl mb-8">
          <h2 className="text-2xl font-bold text-[#0F294A]">{t.benefits.heading}</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[HeartPulse, Building2, Calendar].map((Icon, idx) => {
            const item = t.benefits.items[idx];
            return (
              <div
                key={item.title}
                className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-lg bg-[#FAF8F4] border border-[#E7DFCF] text-[#0F766E] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#0F294A]">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5-Step How It Works */}
      <section className="bg-white border-y border-[#E7DFCF]">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="max-w-2xl mb-8">
            <h2 className="text-2xl font-bold text-[#0F294A]">{t.steps.heading}</h2>
            <p className="mt-2 text-sm text-slate-600">{t.steps.subtitle}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {t.steps.list.map((s) => (
              <div
                key={s.step}
                className="rounded-xl border border-slate-200 bg-[#FAF8F4] p-5 flex flex-col gap-2"
              >
                <span className="font-mono-data text-xs font-bold text-[#0F766E]">
                  STEP {s.step}
                </span>
                <h3 className="text-sm font-bold text-[#0F294A]">{s.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{s.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What Thar Air Access Is and Is Not (Design Note Section 5) */}
      <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <h2 className="text-2xl font-bold text-[#0F294A] mb-6">{t.whatWeAre.heading}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-xl border border-[#E7DFCF] bg-white p-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F766E] mb-4">
              {t.whatWeAre.isTitle}
            </h3>
            <ul className="space-y-3">
              {t.whatWeAre.isItems.map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-[#E7DFCF] bg-white p-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F294A] mb-4">
              {t.whatWeAre.isNotTitle}
            </h3>
            <ul className="space-y-3">
              {t.whatWeAre.isNotItems.map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <X className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-4 text-xs sm:text-sm text-slate-600">{t.whatWeAre.airlineNote}</p>

        {/* Honest Pilot Status Callout */}
        <div className="mt-8 rounded-xl border border-[#E7DFCF] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h3 className="text-base font-bold text-[#0F294A]">{t.pilotNoticeTitle}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{t.pilotNoticeBody}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-slate-300 text-sm font-semibold text-[#0F294A] hover:bg-[#FAF8F4] shrink-0 cursor-pointer"
          >
            Read Pilot Roadmap
          </button>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// PAGE 2: ABOUT US
// ============================================================================
function AboutPage({
  config,
  onNavigate,
}: {
  config: SiteConfigPublic;
  onNavigate: (p: PublicPageId) => void;
}) {
  const gates = [
    ['Phase 0 · Now', 'Airline inquiries & proposals (South Air, ASSL Air, PIA); demand survey & institutional letters; legal counsel consultation.', 'At least one written operator quote & terms'],
    ['Phase 1 · Registration', 'SECP registration (proposed: Thar Mobility Access (SMC-Private) Limited), NTN, FBR/SRB tax registration, dedicated customer bank account.', 'Company registered'],
    ['Phase 2 · Regulator Guidance', 'Submit formal letters to CAA & PAA with registration certificate and operator interest; complete legal review.', 'Written guidance or confirmed compliant route'],
    ['Phase 3 · Closed-Group Pilot', 'Single daytime flight for institutional groups (Mode A direct institutional contract or Mode B licensed agency partner).', 'Pilot flown safely with demand data'],
    ['Phase 4 · Licensing', 'Apply for Travel Agency / Tour Operator licence under Travel Agencies Act 1976 & Rules 1977 in the confirmed category.', 'Licence granted'],
    ['Phase 5–6 · Growth & Advocacy', 'Event round trips, paired periodic charters, and presentation of anonymised passenger demand evidence to airlines, PAA, CAA & Sindh Govt.', 'Sustained demand & scheduled service interest'],
  ];

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">About Us</p>
        <h1 className="text-3xl font-bold text-[#0F294A]">
          Opening practical, compliant air access for Tharparkar
        </h1>
        <p className="text-base text-slate-700 leading-relaxed">
          Mai Bakhtawar Airport at Islamkot was built by the Government of Sindh and opened in 2018 with an approximately 7,000-foot runway—yet regular scheduled flights have not been established because airlines are cautious about unproven regional demand. Meanwhile, residents, patients, engineers, NGOs, and professionals face a 6–7 hour road journey to Karachi.
        </p>
        <p className="text-base text-slate-700 leading-relaxed">
          <strong>Thar Air Access</strong> is designed to supply the missing link: organized, verified group demand delivered safely through non-scheduled charters operated by licensed airlines.
        </p>
      </div>

      <div className="rounded-xl border border-[#E7DFCF] bg-white p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Brand &amp; Proposed Legal Structure</h2>
          <p className="mt-2 text-sm text-slate-700 leading-relaxed">
            <strong>Brand Name:</strong> Thar Air Access<br />
            <strong>Proposed Legal Entity:</strong> {config.legalEntityName}<br />
            <strong>Current Status:</strong> {config.companyRegistrationStatus}
          </p>
          <p className="mt-2 text-xs text-slate-500 leading-relaxed">
            Our proposed corporate name deliberately avoids words such as &ldquo;Air&rdquo; or &ldquo;Airline&rdquo; to make clear that our business objects cover group travel facilitation, charter coordination through licensed operators, ground transport, and event mobility—never air carrier operations.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Honesty About Approvals</h2>
          <p className="mt-2 text-sm text-slate-700 leading-relaxed">
            We do not claim regulatory, SECP, CAA, PAA, or travel-agency approvals that have not yet been granted. All regulated capabilities—including direct public ticket sales and company-collected passenger payments—are technically disabled by default until appropriate written legal clearances are obtained.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-[#E7DFCF] bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-[#FAF8F4]">
          <h2 className="text-base font-bold text-[#0F294A]">Roadmap &amp; Decision Gates</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Stage</th>
                <th className="px-6 py-3">Activities</th>
                <th className="px-6 py-3">Gate to Proceed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {gates.map(([stage, act, gate]) => (
                <tr key={stage}>
                  <td className="px-6 py-3.5 font-semibold text-[#0F294A] whitespace-nowrap">{stage}</td>
                  <td className="px-6 py-3.5 text-slate-700">{act}</td>
                  <td className="px-6 py-3.5 text-slate-600">{gate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate('register-interest')}
          className="min-h-[44px] px-5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold cursor-pointer"
        >
          Register Your Interest
        </button>
        <button
          type="button"
          onClick={() => onNavigate('charter-inquiry')}
          className="min-h-[44px] px-5 rounded-lg border border-[#0F294A] text-[#0F294A] text-sm font-semibold cursor-pointer"
        >
          Submit Institutional Charter Inquiry
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// PAGE 3: OUR SERVICES
// ============================================================================
function ServicesPage({ onNavigate }: { onNavigate: (p: PublicPageId) => void }) {
  const services = [
    {
      title: 'Institutional Charter Facilitation',
      status: 'Pilot Focus · Accepting Inquiries',
      planned: false,
      audience: 'Energy & coal project contractors, NGOs, hospitals, universities, and corporate offices',
      body: 'Charter an entire suitable turboprop aircraft or share a block of seats across compatible institutions for daytime rotations between Islamkot and Karachi.',
      action: () => onNavigate('institutional'),
      actionLabel: 'Explore Institutional Charters',
    },
    {
      title: 'Event & Community Round Trips',
      status: 'Accepting Non-Binding Group Interest',
      planned: false,
      audience: 'Community associations, festival travellers (Eid, Holi, Diwali), and wedding parties',
      body: 'Advance-registered closed community group flights with paired outbound and return dates (for example Thursday out, Sunday back) confirmed only once operator slots and minimum seats are secured.',
      action: () => onNavigate('events'),
      actionLabel: 'Explore Group & Event Travel',
    },
    {
      title: 'Islamkot Ground Shuttles & Demand Evidence',
      status: 'Core Coordination Service',
      planned: false,
      audience: 'Confirmed charter passengers across Tharparkar & aviation stakeholders',
      body: 'Coordinated airport transfers connecting Mithi, Chachro, and Nagarparkar with Mai Bakhtawar Airport, plus anonymised travel-demand evidence packs supporting long-term scheduled air access.',
      action: () => onNavigate('how-it-works'),
      actionLabel: 'See How It Works',
    },
    {
      title: 'Saver Group Flight',
      status: 'Planned — Not Yet Available',
      planned: true,
      audience: 'Future post-licensing phase subject to regulatory clearance',
      body: 'Pooled group flights planned about a month ahead on larger aircraft with transparent actual-cost-per-seat reconciliation. Unavailable until post-pilot travel-agency licensing and legal clearances are obtained.',
      action: null,
      actionLabel: '',
    },
    {
      title: 'Urgent Corporate Charter',
      status: 'Planned — Not Yet Available',
      planned: true,
      audience: 'Future post-pilot phase',
      body: 'Short-notice institutional charters designed to support urgent operational missions and help cross-subsidize community medical seats in later operational phases.',
      action: null,
      actionLabel: '',
    },
  ];

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="max-w-3xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">Our Services</p>
        <h1 className="text-3xl font-bold text-[#0F294A]">
          Structured group travel services—starting with closed institutional charters
        </h1>
        <p className="text-sm text-slate-600">
          All flights are non-scheduled charters operated by licensed airlines. Planned future services are clearly marked as not yet available.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {services.map((s) => (
          <div
            key={s.title}
            className={`rounded-xl border p-6 flex flex-col justify-between gap-4 ${
              s.planned ? 'border-dashed border-slate-300 bg-slate-50/70' : 'border-[#E7DFCF] bg-white'
            }`}
          >
            <div className="space-y-2.5">
              <p
                className={`text-xs font-semibold uppercase tracking-wider ${
                  s.planned ? 'text-slate-500' : 'text-[#0F766E]'
                }`}
              >
                {s.status}
              </p>
              <h2 className="text-lg font-bold text-[#0F294A]">{s.title}</h2>
              <p className="text-xs font-medium text-slate-500">For: {s.audience}</p>
              <p className="text-sm text-slate-700 leading-relaxed">{s.body}</p>
            </div>
            {s.action && (
              <button
                type="button"
                onClick={s.action}
                className="self-start inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:text-[#115E59] cursor-pointer"
              >
                {s.actionLabel}
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// PAGE 4: INSTITUTIONAL CHARTER SERVICES
// ============================================================================
function InstitutionalPage({ onNavigate }: { onNavigate: (p: PublicPageId) => void }) {
  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
          Institutional Charter Services
        </p>
        <h1 className="text-3xl font-bold text-[#0F294A]">
          Whole-aircraft or shared-block charters for organizations working in Tharparkar
        </h1>
        <p className="text-base text-slate-700 leading-relaxed">
          Energy companies, subcontractors, NGOs, hospitals, and development partners can charter a full regional aircraft or pool seats with other verified institutions on a single daytime rotation.
        </p>
      </div>

      {/* Mode A Plain Language Explanation (SDS Table 25) */}
      <div className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-3">
        <h2 className="text-lg font-bold text-[#0F294A]">
          Clean Pilot Structure (Direct Institutional Contracting — Mode A)
        </h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          For the initial closed-group pilot, your institution contracts and pays the licensed operating airline directly under a formal charter agreement, while Thar Air Access handles multi-operator quotation comparison, passenger manifest preparation, Islamkot airport coordination, and ground shuttles for a separate, transparent coordination fee. Alternatively, bookings may be handled through a licensed travel-agency partner (Mode B).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F294A]">What Your Institution Decides</h3>
          <ul className="space-y-2 text-sm text-slate-700 list-disc ps-4">
            <li>Travel window, group size, and return-date requirements</li>
            <li>Approval of the selected licensed operator quotation</li>
            <li>Approved passenger list and internal seat allocations</li>
            <li>Direct charter contract signature with the operating airline (Mode A)</li>
          </ul>
        </div>
        <div className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F766E]">What Thar Air Access Coordinates</h3>
          <ul className="space-y-2 text-sm text-slate-700 list-disc ps-4">
            <li>Soliciting and comparing written quotes from multiple operators</li>
            <li>Shared-aircraft seat pooling with compatible organizations</li>
            <li>Airport readiness verification with PAA &amp; Airport Manager</li>
            <li>72-hour passenger manifest preparation &amp; Mithi/Islamkot shuttles</li>
          </ul>
        </div>
        <div className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600">What the Licensed Airline Handles</h3>
          <ul className="space-y-2 text-sm text-slate-700 list-disc ps-4">
            <li>Airworthy aircraft, licensed flight crew, and operational control</li>
            <li>CAA flight permits, slots, safety compliance, and insurance</li>
            <li>Baggage rules, weather disruption decisions, and Conditions of Carriage</li>
          </ul>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onNavigate('charter-inquiry')}
        className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
      >
        Submit an Institutional Charter Inquiry
        <ArrowRight className="w-4 h-4 rtl:rotate-180" />
      </button>
    </div>
  );
}

// ============================================================================
// PAGE 5: GROUP & EVENT TRAVEL
// ============================================================================
function EventsPage({ onNavigate }: { onNavigate: (p: PublicPageId) => void }) {
  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
          Group &amp; Event Travel
        </p>
        <h1 className="text-3xl font-bold text-[#0F294A]">
          Paired round-trip group travel for festivals, weddings, and community associations
        </h1>
        <p className="text-base text-slate-700 leading-relaxed">
          During Eid, Holi, Diwali, winter family visits, and community weddings, highway buses sell out weeks ahead. We coordinate advance-registered community groups on paired round trips—such as Thursday outbound and Sunday return—so travellers always have a planned return flight.
        </p>
      </div>

      <div className="rounded-xl border border-amber-300 bg-[#FFFBEB] p-5 text-sm text-[#92400E] flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 shrink-0 text-[#B45309]" />
        <div>
          <strong>No fixed dates are published.</strong> Dates depend on verified group demand, airport readiness at Islamkot, and written licensed airline confirmation. Registering interest creates no obligation and requires no payment.
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            title: 'Festivals (Eid, Holi, Diwali)',
            body: 'Coordinated with Thari community associations in Karachi and local committees in Mithi, Chachro, and Nagarparkar.',
          },
          {
            title: 'Family Weddings & Gatherings',
            body: 'Groups of 15–50 relatives travelling together can register a single group interest to test aircraft suitability.',
          },
          {
            title: 'Sponsored Community Seats',
            body: 'Where CSR or community sponsors contribute, designated lower-fare community seats are transparently allocated for patients and families.',
          },
        ].map((card) => (
          <div key={card.title} className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-2">
            <h2 className="text-base font-bold text-[#0F294A]">{card.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{card.body}</p>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onNavigate('register-interest')}
        className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
      >
        Register Group or Event Interest (No Payment)
        <ArrowRight className="w-4 h-4 rtl:rotate-180" />
      </button>
    </div>
  );
}

// ============================================================================
// PAGE 6: HOW IT WORKS
// ============================================================================
function HowItWorksPage({
  t,
  onNavigate,
}: {
  t: (typeof PUBLIC_COPY)['en'];
  onNavigate: (p: PublicPageId) => void;
}) {
  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="max-w-3xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">How It Works</p>
        <h1 className="text-3xl font-bold text-[#0F294A]">{t.steps.heading}</h1>
        <p className="text-base text-slate-700">{t.steps.subtitle}</p>
      </div>

      <div className="space-y-4">
        {t.steps.list.map((s) => (
          <div
            key={s.step}
            className="rounded-xl border border-[#E7DFCF] bg-white p-6 flex flex-col sm:flex-row gap-4"
          >
            <div className="font-mono-data text-lg font-bold text-[#0F766E] w-14 shrink-0">
              {s.step}
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[#0F294A]">{s.title}</h2>
              <p className="text-sm text-slate-700 leading-relaxed">{s.detail}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-2">
          <h2 className="text-base font-bold text-[#0F294A]">Proposed vs. Confirmed Status</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Any early discussion or demand window is strictly <strong>Proposed: not confirmed</strong>. A flight becomes <strong>Confirmed</strong> only when minimum seats are evidenced, written operator confirmation and airport readiness are attached, lead time is at least 5 days, and an authorized manager records approval.
          </p>
        </div>
        <div className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-2">
          <h2 className="text-base font-bold text-[#0F294A]">Plain-Language Refund &amp; Rollover Policy</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Where payments apply under an approved arrangement, customer funds are tracked per specific flight. If minimum seats are not reached or the flight is cancelled by the company or operator, full refund or rollover credit to a later flight applies. Passenger-initiated cancellations follow the operating airline&apos;s published cancellation terms.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate('register-interest')}
          className="min-h-[44px] px-5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold cursor-pointer"
        >
          Register Your Interest
        </button>
        <button
          type="button"
          onClick={() => onNavigate('faq')}
          className="min-h-[44px] px-5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#0F294A] cursor-pointer"
        >
          Read Frequently Asked Questions
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// PAGE 7: REGISTER YOUR INTEREST (UC-01 — STRICTLY <=8 FIELDS, NO CNIC, NO PAYMENT)
// ============================================================================
function RegisterInterestPage({
  config,
  lang,
  t,
}: {
  config: SiteConfigPublic;
  lang: LanguageCode;
  t: (typeof PUBLIC_COPY)['en'];
}) {
  const defaultFrom = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const defaultTo = new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [routeId, setRouteId] = useState(config.routes[0]?.id ?? 'rt_isl_khi');
  const [purpose, setPurpose] = useState('Specialist medical consultation / hospital');
  const [preferredFrom, setPreferredFrom] = useState(defaultFrom);
  const [preferredTo, setPreferredTo] = useState(defaultTo);
  const [travellerCount, setTravellerCount] = useState(1);
  const [institution, setInstitution] = useState('');
  const [consent, setConsent] = useState(false);

  // Client-generated idempotency key preserved across network retries (NFR-REL-01, TC-21)
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; requestId?: string } | null>(null);
  const [success, setSuccess] = useState<{ reference: string; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Withdraw interest micro-flow
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawRef, setWithdrawRef] = useState('');
  const [withdrawLast4, setWithdrawLast4] = useState('');
  const [withdrawResult, setWithdrawResult] = useState<string | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!consent) {
      setError({ message: 'Please confirm privacy consent before submitting.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ data: { reference: string; message: string } }>(
        '/public/interests',
        {
          method: 'POST',
          idempotencyKey,
          body: {
            fullName: fullName.trim(),
            phone: phone.trim(),
            routeId,
            purpose,
            preferredFrom,
            preferredTo,
            travellerCount: Number(travellerCount),
            institution: institution.trim() || null,
            language: lang,
            consent: true,
          },
        },
      );
      setSuccess(res.data);
      setIdempotencyKey(crypto.randomUUID());
    } catch (err) {
      if (err instanceof ApiError) {
        setError({ message: err.message, requestId: err.requestId });
      } else {
        setError({ message: 'Could not submit right now. Your details have been kept—please retry.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError(null);
    setWithdrawResult(null);
    try {
      const res = await apiRequest<{ data: { message: string } }>(
        `/public/interests/${encodeURIComponent(withdrawRef.trim())}/withdraw`,
        {
          method: 'POST',
          body: { phoneLast4: withdrawLast4.trim() },
        },
      );
      setWithdrawResult(res.data.message);
    } catch (err) {
      setWithdrawError(err instanceof Error ? err.message : 'Unable to withdraw registration.');
    }
  };

  return (
    <div className="max-w-[680px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F294A]">{t.interestForm.title}</h1>
        <p className="text-sm text-slate-600">{t.interestForm.subtitle}</p>
      </div>

      {/* Mandatory Non-Reservation Banner (SDS Table 24) */}
      <div className="rounded-xl border border-amber-300 bg-[#FFFBEB] p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
        <div className="text-sm text-[#92400E] space-y-1">
          <p className="font-semibold">{t.interestBanner}</p>
          <p className="text-xs">{t.interestForm.noCnicNote}</p>
        </div>
      </div>

      {success ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#0F766E]/30 bg-white p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center gap-2.5 text-[#0F766E]">
            <CheckCircle2 className="w-6 h-6" />
            <h2 className="text-lg font-bold text-[#0F294A]">{t.interestForm.successTitle}</h2>
          </div>
          <p className="text-sm text-slate-700">{success.message}</p>
          <div className="rounded-lg bg-[#FAF8F4] border border-[#E7DFCF] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">{t.interestForm.referenceLabel}</p>
              <p className="font-mono-data text-lg font-bold text-[#0F294A]">{success.reference}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(success.reference);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-sm font-medium text-[#0F294A] cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-[#0F766E]" /> : <Copy className="w-4 h-4" />}
              {copied ? t.interestForm.copied : t.interestForm.copyRef}
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setSuccess(null);
              setFullName('');
              setPhone('');
              setInstitution('');
              setConsent(false);
            }}
            className="text-sm font-semibold text-[#0F766E] hover:underline cursor-pointer"
          >
            Register another traveller interest
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-5 shadow-xs"
          noValidate
        >
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 space-y-1"
            >
              <p className="font-medium">{error.message}</p>
              {error.requestId && (
                <p className="font-mono-data text-xs text-red-700">Request ID: {error.requestId}</p>
              )}
            </div>
          )}

          {/* Field 1: Full Name (Unicode Urdu/Sindhi supported) */}
          <div>
            <label htmlFor="int-name" className="block text-sm font-semibold text-[#0F294A] mb-1.5">
              {t.interestForm.fullName} *
            </label>
            <input
              id="int-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Dr. Rajesh Kumar / سلیم احمد"
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm"
            />
          </div>

          {/* Field 2: Mobile Phone */}
          <div>
            <label htmlFor="int-phone" className="block text-sm font-semibold text-[#0F294A] mb-1.5">
              {t.interestForm.phone} *
            </label>
            <input
              id="int-phone"
              type="tel"
              inputMode="tel"
              required
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+92 300 1234567"
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono-data"
            />
            <p className="mt-1 text-xs text-slate-500">{t.interestForm.phoneHint}</p>
          </div>

          {/* Field 3: Preferred Route */}
          <div>
            <label htmlFor="int-route" className="block text-sm font-semibold text-[#0F294A] mb-1.5">
              {t.interestForm.route} *
            </label>
            <select
              id="int-route"
              value={routeId}
              onChange={(e) => setRouteId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm"
            >
              {config.routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {/* Field 4: Travel Purpose */}
          <div>
            <label htmlFor="int-purpose" className="block text-sm font-semibold text-[#0F294A] mb-1.5">
              {t.interestForm.purpose} *
            </label>
            <select
              id="int-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm"
            >
              <option value="Specialist medical consultation / hospital">
                Specialist medical consultation / hospital visit
              </option>
              <option value="Energy / mining project staff rotation">
                Energy / coal / project sector staff rotation
              </option>
              <option value="NGO, health or development team visit">
                NGO, visiting doctors or development team
              </option>
              <option value="Business, banking, audit or High Court date">
                Business, banking, audit or High Court date
              </option>
              <option value="Festival or family event (Eid, Holi, Diwali, wedding)">
                Festival or family event (Eid, Holi, Diwali, wedding)
              </option>
              <option value="Student, exam or interview">Student, exam or interview</option>
              <option value="Other personal travel">Other personal travel</option>
            </select>
          </div>

          {/* Field 5 & 6: Preferred Period */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="int-from" className="block text-sm font-semibold text-[#0F294A] mb-1.5">
                {t.interestForm.periodFrom} *
              </label>
              <input
                id="int-from"
                type="date"
                required
                value={preferredFrom}
                onChange={(e) => setPreferredFrom(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono-data"
              />
            </div>
            <div>
              <label htmlFor="int-to" className="block text-sm font-semibold text-[#0F294A] mb-1.5">
                {t.interestForm.periodTo} *
              </label>
              <input
                id="int-to"
                type="date"
                required
                value={preferredTo}
                onChange={(e) => setPreferredTo(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono-data"
              />
            </div>
          </div>

          {/* Field 7 & 8: Travellers + Optional Institution */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="int-count" className="block text-sm font-semibold text-[#0F294A] mb-1.5">
                {t.interestForm.travellers} *
              </label>
              <input
                id="int-count"
                type="number"
                min={1}
                max={20}
                required
                value={travellerCount}
                onChange={(e) => setTravellerCount(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono-data"
              />
            </div>
            <div>
              <label htmlFor="int-inst" className="block text-sm font-semibold text-[#0F294A] mb-1.5">
                {t.interestForm.institution}
              </label>
              <input
                id="int-inst"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Company, NGO, or Association"
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm"
              />
            </div>
          </div>

          {/* Mandatory Consent Checkbox (FR-PAX-06) */}
          <label className="flex items-start gap-3 pt-2 cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 w-5 h-5 rounded border-slate-300 text-[#0F766E] shrink-0"
            />
            <span className="text-xs text-slate-700 leading-relaxed">{t.interestForm.consent}</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-lg bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            {submitting ? t.interestForm.submitting : t.interestForm.submit}
          </button>
        </form>
      )}

      {/* Withdraw Interest Section (FR-PAX-09) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <button
          type="button"
          onClick={() => setShowWithdraw((v) => !v)}
          className="w-full flex items-center justify-between text-sm font-semibold text-[#0F294A] cursor-pointer"
        >
          <span>{t.interestForm.withdrawHeading}</span>
          {showWithdraw ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {showWithdraw && (
          <form onSubmit={handleWithdraw} className="mt-4 pt-4 border-t border-slate-100 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Reference (e.g. TAA-INT-2026-00005)"
                value={withdrawRef}
                onChange={(e) => setWithdrawRef(e.target.value)}
                className="min-h-[44px] px-3 rounded-lg border border-slate-300 text-sm font-mono-data"
              />
              <input
                type="text"
                required
                maxLength={4}
                placeholder="Last 4 digits of phone"
                value={withdrawLast4}
                onChange={(e) => setWithdrawLast4(e.target.value)}
                className="min-h-[44px] px-3 rounded-lg border border-slate-300 text-sm font-mono-data"
              />
            </div>
            {withdrawError && <p className="text-xs text-red-700">{withdrawError}</p>}
            {withdrawResult && <p className="text-xs text-[#0F766E] font-semibold">{withdrawResult}</p>}
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-lg border border-slate-300 text-sm font-semibold text-[#0F294A] hover:bg-slate-50 cursor-pointer"
            >
              Withdraw Interest Registration
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// PAGE 8: SUBMIT CHARTER INQUIRY (UC-02 — TWO-STEP FORM + SUMMARY)
// ============================================================================
function CharterInquiryPage({ config }: { config: SiteConfigPublic }) {
  const defaultFrom = new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10);
  const defaultTo = new Date(Date.now() + 25 * 86400000).toISOString().slice(0, 10);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [organizationName, setOrganizationName] = useState('');
  const [organizationCategory, setOrganizationCategory] =
    useState<OrganizationCategory>('energy_company');
  const [city, setCity] = useState('Islamkot / Mithi');
  const [contactName, setContactName] = useState('');
  const [contactDesignation, setContactDesignation] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  const [originText, setOriginText] = useState('Mai Bakhtawar Airport, Islamkot');
  const [destinationText, setDestinationText] = useState('Jinnah International Airport, Karachi');
  const [dateFrom, setDateFrom] = useState(defaultFrom);
  const [dateTo, setDateTo] = useState(defaultTo);
  const [tripType, setTripType] = useState<'one_way' | 'return'>('return');
  const [paxEstimate, setPaxEstimate] = useState(35);
  const [paxCategory, setPaxCategory] = useState('Staff & technical contractors');
  const [baggageNotes, setBaggageNotes] = useState('Standard 15 kg check-in + 7 kg cabin bag');
  const [assistanceNotes, setAssistanceNotes] = useState('Mithi / Islamkot shuttle transfer requested');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [consent, setConsent] = useState(false);

  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ reference: string; message: string } | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!consent) {
      setError('Please confirm that this inquiry is not a booking before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ data: { reference: string; message: string } }>(
        '/public/charter-inquiries',
        {
          method: 'POST',
          idempotencyKey,
          body: {
            organizationName,
            organizationCategory,
            city,
            contactName,
            contactDesignation,
            contactEmail,
            contactPhone,
            originText,
            destinationText,
            dateFrom,
            dateTo,
            tripType,
            paxEstimate: Number(paxEstimate),
            paxCategory,
            baggageNotes,
            assistanceNotes,
            additionalInfo,
            consent: true,
          },
        },
      );
      setResult(res.data);
      setIdempotencyKey(crypto.randomUUID());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[740px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
          Institutional Charter Inquiry
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F294A]">
          Submit a Charter Inquiry for Your Organization
        </h1>
        <p className="text-sm text-slate-600">
          For companies, NGOs, hospitals, universities, and community institutions seeking a whole-aircraft charter or shared seat block.
        </p>
      </div>

      <div className="rounded-xl border border-amber-300 bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
        <strong>Not a booking:</strong> Submitting this inquiry carries no price or flight-date commitment. Our Charter Coordinator will review your requirements and request written quotations from licensed airlines.
      </div>

      {result ? (
        <div className="rounded-xl border border-[#0F766E]/30 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#0F766E]">
            <CheckCircle2 className="w-6 h-6" />
            <h2 className="text-lg font-bold text-[#0F294A]">Institutional Inquiry Logged</h2>
          </div>
          <p className="text-sm text-slate-700">{result.message}</p>
          <div className="rounded-lg bg-[#FAF8F4] border border-[#E7DFCF] p-4">
            <p className="text-xs text-slate-500">Inquiry Reference</p>
            <p className="font-mono-data text-lg font-bold text-[#0F294A]">{result.reference}</p>
          </div>
          <p className="text-xs text-slate-500">{config.disclosureStrip}</p>
        </div>
      ) : (
        <div className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-6">
          {/* Stepper indicator */}
          <div className="flex items-center gap-2 text-xs font-semibold border-b border-slate-100 pb-4">
            {[
              [1, '1. Organization & Contact'],
              [2, '2. Trip & Group Details'],
              [3, '3. Review & Submit'],
            ].map(([num, label]) => (
              <span
                key={String(num)}
                className={`px-3 py-1.5 rounded-md ${
                  step === num ? 'bg-[#0F294A] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {label}
              </span>
            ))}
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#0F294A] mb-1">
                  Organization Name *
                </label>
                <input
                  type="text"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="e.g. Engro Thar Logistics / Indus Health Network"
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Category *</label>
                  <select
                    value={organizationCategory}
                    onChange={(e) => setOrganizationCategory(e.target.value as OrganizationCategory)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  >
                    <option value="energy_company">Energy / Mining / Project Company</option>
                    <option value="ngo_development">NGO / Development Organization</option>
                    <option value="hospital_health">Hospital / Health Provider</option>
                    <option value="educational">Educational Institution</option>
                    <option value="corporate">Corporate Organization</option>
                    <option value="government">Government Body</option>
                    <option value="community_association">Community Association</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">City / Base *</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Contact Person *</label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Designation *</label>
                  <input
                    type="text"
                    value={contactDesignation}
                    onChange={(e) => setContactDesignation(e.target.value)}
                    placeholder="e.g. Admin / Logistics Lead"
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Work Email *</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm font-mono-data"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!organizationName.trim() || !contactName.trim() || !contactEmail.trim() || !contactPhone.trim()) {
                    setError('Please complete all required organization and contact fields.');
                    return;
                  }
                  setError(null);
                  setStep(2);
                }}
                className="min-h-[44px] px-6 rounded-lg bg-[#0F294A] text-white text-sm font-semibold cursor-pointer"
              >
                Continue to Trip Details
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Departure Location *</label>
                  <input
                    type="text"
                    value={originText}
                    onChange={(e) => setOriginText(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Destination *</label>
                  <input
                    type="text"
                    value={destinationText}
                    onChange={(e) => setDestinationText(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Date Window From *</label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 text-sm font-mono-data"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Date Window To *</label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 text-sm font-mono-data"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Trip Type *</label>
                  <select
                    value={tripType}
                    onChange={(e) => setTripType(e.target.value as 'one_way' | 'return')}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 text-sm"
                  >
                    <option value="return">Paired Return Trip</option>
                    <option value="one_way">One-Way</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">
                    Estimated Passengers (1–500) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={paxEstimate}
                    onChange={(e) => setPaxEstimate(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm font-mono-data"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Passenger Category *</label>
                  <input
                    type="text"
                    value={paxCategory}
                    onChange={(e) => setPaxCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#0F294A] mb-1">Baggage &amp; Equipment Notes</label>
                <input
                  type="text"
                  value={baggageNotes}
                  onChange={(e) => setBaggageNotes(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#0F294A] mb-1">Special Assistance / Ground Shuttle</label>
                <input
                  type="text"
                  value={assistanceNotes}
                  onChange={(e) => setAssistanceNotes(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#0F294A] mb-1">Additional Information</label>
                <textarea
                  rows={3}
                  value={additionalInfo}
                  onChange={(e) => setAdditionalInfo(e.target.value)}
                  placeholder="Share whether you prefer a whole aircraft or shared block, or Mode A direct airline contracting."
                  className="w-full p-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="min-h-[44px] px-4 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="min-h-[44px] px-6 rounded-lg bg-[#0F294A] text-white text-sm font-semibold cursor-pointer"
                >
                  Review Summary
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-lg bg-[#FAF8F4] border border-[#E7DFCF] p-4 text-sm space-y-2">
                <p><strong>Organization:</strong> {organizationName} ({city})</p>
                <p><strong>Contact:</strong> {contactName} ({contactDesignation}) · {contactEmail} · {contactPhone}</p>
                <p><strong>Route:</strong> {originText} → {destinationText} ({tripType === 'return' ? 'Paired Return' : 'One-Way'})</p>
                <p><strong>Window &amp; Size:</strong> {dateFrom} to {dateTo} · {paxEstimate} est. passengers</p>
                <p><strong>Baggage / Assistance:</strong> {baggageNotes} · {assistanceNotes}</p>
              </div>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 w-5 h-5 rounded border-slate-300 text-[#0F766E] shrink-0"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  I confirm that this inquiry is for charter quotation feasibility only, is not a booking, carries no price or flight date commitment, and authorizes Thar Air Access to solicit non-personal quotation requests from licensed aircraft operators.
                </span>
              </label>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-[44px] px-4 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Edit Details
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="min-h-[44px] px-6 rounded-lg bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {submitting ? 'Submitting Inquiry...' : 'Submit Institutional Inquiry'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// PAGE 9: FAQ (TEXT-ONLY ACCORDION BY TOPIC — SDS TABLE 25)
// ============================================================================
function FaqPage({ onNavigate }: { onNavigate: (p: PublicPageId) => void }) {
  const [query, setQuery] = useState('');
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const filtered = FAQ_ITEMS.filter(
    (item) =>
      item.q.toLowerCase().includes(query.toLowerCase()) ||
      item.a.toLowerCase().includes(query.toLowerCase()) ||
      item.topic.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">FAQ</p>
        <h1 className="text-3xl font-bold text-[#0F294A]">Frequently Asked Questions</h1>
        <p className="text-sm text-slate-600">
          Plain-language answers on who flies, safety, payments, refunds, privacy, and languages.
        </p>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-3.5" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search questions (e.g. CNIC, airline, refund, Dhatki)..."
          className="w-full min-h-[44px] ps-10 pe-4 rounded-lg border border-slate-300 bg-white text-sm"
        />
      </div>

      <div className="divide-y divide-slate-200 rounded-xl border border-[#E7DFCF] bg-white overflow-hidden">
        {filtered.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className="p-5">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full flex items-start justify-between gap-4 text-start cursor-pointer"
              >
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                    {item.topic}
                  </span>
                  <span className="text-sm sm:text-base font-semibold text-[#0F294A]">{item.q}</span>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-5 h-5 text-slate-500 shrink-0 mt-1" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-slate-500 shrink-0 mt-1" />
                )}
              </button>
              {isOpen && (
                <p className="mt-3 text-sm text-slate-700 leading-relaxed">{item.a}</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={() => onNavigate('contact')}
          className="text-sm font-semibold text-[#0F766E] hover:underline cursor-pointer"
        >
          Still have a question? Contact our support desk →
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// PAGE 10: CONTACT US (CREATES REAL SUPPORT TICKET — FR-COM-08)
// ============================================================================
function ContactPage({
  config,
  lang,
  whatsappHref,
}: {
  config: SiteConfigPublic;
  lang: LanguageCode;
  whatsappHref: string;
}) {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [category, setCategory] = useState('General Question');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketRef, setTicketRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ data: { reference: string } }>('/public/contact', {
        method: 'POST',
        body: { name, contact, category, language: lang, subject, message },
      });
      setTicketRef(res.data.reference);
      setName('');
      setContact('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">Contact Us</p>
        <h1 className="text-3xl font-bold text-[#0F294A]">Speak with our Tharparkar &amp; Karachi coordination desk</h1>
        <p className="text-sm text-slate-700 leading-relaxed">
          Customer support is available in Sindhi, Urdu, Dhatki (WhatsApp &amp; phone call-back), and English.
        </p>

        <div className="rounded-xl border border-[#E7DFCF] bg-white p-5 space-y-4 text-sm">
          <div className="flex items-start gap-3">
            <MessageCircle className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#0F294A]">WhatsApp Support</p>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0F766E] font-mono-data hover:underline"
              >
                {config.whatsappNumber}
              </a>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#0F294A]">Phone Desk</p>
              <a href={`tel:${config.supportPhone.replace(/\s+/g, '')}`} className="font-mono-data text-slate-700">
                {config.supportPhone}
              </a>
              <p className="text-xs text-slate-500 mt-0.5">{config.supportHours}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#0F294A]">Email</p>
              <p className="font-mono-data text-slate-700">{config.supportEmail}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#0F294A]">Regional Coordination Points</p>
              <p className="text-xs text-slate-600">
                Mithi (District Tharparkar) · Islamkot Airport Coordination · Karachi Community Liaison
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0F294A]">Send a Message (Creates Support Ticket)</h2>
          {ticketRef ? (
            <div className="rounded-lg border border-[#0F766E]/30 bg-[#FAF8F4] p-5 space-y-2">
              <p className="font-semibold text-[#0F766E]">Support Ticket Created</p>
              <p className="text-sm text-slate-700">
                Reference: <strong className="font-mono-data text-[#0F294A]">{ticketRef}</strong>. Our Customer Support Representative will follow up shortly.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <p className="text-sm text-red-700">{error}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Your Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Phone or Email *</label>
                  <input
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="+92 3XX or email"
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Topic</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  >
                    <option value="General Question">General Question</option>
                    <option value="Institutional Charter">Institutional Charter</option>
                    <option value="Dhatki / Sindhi Call-back Request">Dhatki / Sindhi Call-back Request</option>
                    <option value="Data Withdrawal / Privacy">Data Withdrawal / Privacy</option>
                    <option value="Post-Flight Feedback">Post-Flight Feedback</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#0F294A] mb-1">Subject *</label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#0F294A] mb-1">Message *</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full p-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-6 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
              >
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PAGE 11: PRIVACY POLICY (VERSIONED DRAFT FOR COUNSEL REVIEW)
// ============================================================================
function PrivacyPolicyPage({ config }: { config: SiteConfigPublic }) {
  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="space-y-2">
        <p className="font-mono-data text-xs text-[#0F766E] font-semibold">
          Privacy Notice {config.privacyNoticeVersion} · Draft for Legal Counsel Review
        </p>
        <h1 className="text-3xl font-bold text-[#0F294A]">Privacy Policy &amp; Passenger Data Protection</h1>
      </div>

      <div className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-5 text-sm text-slate-700 leading-relaxed">
        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#0F294A]">1. Data Minimisation &amp; CNIC Rule</h2>
          <p>
            When you register non-binding travel interest on our public website, we collect only your name, mobile number, preferred route, travel purpose, travel period, traveller count, and optional organization name. <strong>We never collect CNIC or government identity numbers at the interest stage.</strong>
          </p>
        </section>
        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#0F294A]">2. When Identity Details Are Collected</h2>
          <p>
            Identity details (such as CNIC or passport number, date of birth, and gender) are collected only if you are assigned to a confirmed flight group and required by the operating airline, Pakistan Airports Authority (PAA), or Airport Security Force (ASF) for the pre-flight passenger manifest. All sensitive fields are encrypted at rest, masked by default in staff interfaces, and audit-logged on every authorized view or export.
          </p>
        </section>
        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#0F294A]">3. Purpose Limitation &amp; Anonymised Demand Evidence</h2>
          <p>
            Your details are used strictly for charter coordination, travel safety/security manifests, and customer support. When we share travel-demand statistics with licensed airlines, CAA, PAA, or the Government of Sindh, all records are strictly anonymised and small counts are suppressed so no individual can be identified.
          </p>
        </section>
        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#0F294A]">4. Withdrawal &amp; Erasure Rights</h2>
          <p>
            You may withdraw your interest registration at any time using your reference number and the last four digits of your phone number, or request erasure via our Contact page, subject to statutory financial and aviation manifest retention duties.
          </p>
        </section>
      </div>
    </div>
  );
}

// ============================================================================
// PAGE 12: TERMS & CONDITIONS
// ============================================================================
function TermsPage({ config }: { config: SiteConfigPublic }) {
  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="space-y-2">
        <p className="font-mono-data text-xs text-[#0F766E] font-semibold">
          Draft for Legal Counsel Review · Aligned with Operating Airline Conditions of Carriage
        </p>
        <h1 className="text-3xl font-bold text-[#0F294A]">Terms &amp; Conditions</h1>
      </div>

      <div className="rounded-xl border border-[#E7DFCF] bg-white p-6 space-y-5 text-sm text-slate-700 leading-relaxed">
        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#0F294A]">1. Role of Thar Air Access</h2>
          <p>{config.disclosureStrip}</p>
        </section>
        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#0F294A]">2. Interest vs. Reservation</h2>
          <p>
            Registering interest or submitting an institutional charter inquiry does not constitute a booking, ticket, contract of carriage, or guarantee of any flight date or fare. Flights operate only after written operator confirmation, airport readiness verification, and execution of the applicable contractual arrangement (Mode A direct institutional contract, Mode B licensed travel agency partner, or cleared Mode C).
          </p>
        </section>
        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#0F294A]">3. Operating Airline Responsibility</h2>
          <p>
            All passengers on confirmed charter flights are carried under the named operating airline&apos;s Conditions of Carriage. The operating airline holds sole authority over aircraft airworthiness, crew, flight dispatch, weather delays, operational cancellations, baggage limits, and aviation safety.
          </p>
        </section>
        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#0F294A]">4. Refunds, Rollovers &amp; Disruptions</h2>
          <p>
            Where passenger funds are handled under an approved arrangement, they are accounted for per specific flight. If minimum demand is not reached or a flight is cancelled prior to operation, refund or rollover terms apply transparently. Passenger-initiated cancellations are governed by the operating airline&apos;s cancellation tiers disclosed prior to confirmation.
          </p>
        </section>
      </div>
    </div>
  );
}
