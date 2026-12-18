import { useEffect, useState } from 'react';
import { apiRequest } from './lib/api.ts';
import { PublicSite, type PublicPageId } from './components/public/PublicSite.tsx';
import { AdminPortal } from './components/admin/AdminPortal.tsx';
import type { LanguageCode, SiteConfigPublic } from './types/domain.ts';

const DEFAULT_SITE_CONFIG: SiteConfigPublic = {
  brandName: 'Thar Air Access',
  legalEntityName: 'Thar Mobility Access (SMC-Private) Limited (not yet registered)',
  companyRegistrationStatus: 'Planning stage — SECP company registration pending (UA-04)',
  disclosureStrip:
    'Thar Air Access is a charter facilitation service. Flights are operated by licensed airlines, which are responsible for aircraft, crew, safety and conditions of carriage. This is not a flight booking site and no timetable is published.',
  interestBanner: 'Register your interest. No payment now. This is not a reservation.',
  whatsappNumber: '+923002584271',
  supportPhone: '+923002584271',
  supportEmail: 'coordination@tharairaccess.pk',
  supportHours: 'Monday–Saturday, 09:00–18:00 PKT (Sindhi, Urdu, English & Dhatki phone/WhatsApp support)',
  languages: [
    { code: 'en', label: 'English', nativeLabel: 'English', dir: 'ltr' },
    { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', dir: 'rtl' },
    { code: 'sd', label: 'Sindhi', nativeLabel: 'سنڌي', dir: 'rtl' },
  ],
  dhatkiNote:
    'Dhatki language support is available via WhatsApp voice notes and telephone assistance while written script conventions are reviewed by community speakers (OQ-05).',
  routes: [
    {
      id: 'rt_isl_khi',
      code: 'OPIS-OPKC',
      label: 'Islamkot (Mai Bakhtawar Airport, OPIS) → Karachi (Jinnah Intl, OPKC)',
      origin: 'Mai Bakhtawar Airport, Islamkot',
      destination: 'Jinnah International Airport, Karachi',
    },
    {
      id: 'rt_khi_isl',
      code: 'OPKC-OPIS',
      label: 'Karachi (Jinnah Intl, OPKC) → Islamkot (Mai Bakhtawar Airport, OPIS)',
      origin: 'Jinnah International Airport, Karachi',
      destination: 'Mai Bakhtawar Airport, Islamkot',
    },
  ],
  featureFlags: {
    publicSalesEnabled: false,
    modeCEnabled: false,
    paymentCollectionEnabled: false,
    publicOpportunitiesEnabled: false,
  },
  privacyNoticeVersion: 'v1.0-draft-counsel-review',
};

const PUBLIC_PAGE_IDS: readonly PublicPageId[] = [
  'home',
  'about',
  'services',
  'institutional',
  'events',
  'how-it-works',
  'register-interest',
  'charter-inquiry',
  'faq',
  'contact',
  'privacy',
  'terms',
];

const HASH_ALIASES: Record<string, PublicPageId> = {
  '': 'home',
  '/': 'home',
  home: 'home',
  about: 'about',
  services: 'services',
  institutional: 'institutional',
  'institutional-charter': 'institutional',
  events: 'events',
  'group-travel': 'events',
  'how-it-works': 'how-it-works',
  'register-interest': 'register-interest',
  'charter-inquiry': 'charter-inquiry',
  faq: 'faq',
  contact: 'contact',
  privacy: 'privacy',
  terms: 'terms',
};

function parseHash(): { mode: 'public' | 'admin'; page: PublicPageId } {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (raw === 'admin' || raw.startsWith('admin/')) {
    return { mode: 'admin', page: 'home' };
  }
  const alias = HASH_ALIASES[raw];
  if (alias) {
    return { mode: 'public', page: alias };
  }
  if ((PUBLIC_PAGE_IDS as readonly string[]).includes(raw)) {
    return { mode: 'public', page: raw as PublicPageId };
  }
  return { mode: 'public', page: 'home' };
}

export default function App() {
  const initialRoute = parseHash();
  const [mode, setMode] = useState<'public' | 'admin'>(initialRoute.mode);
  const [page, setPage] = useState<PublicPageId>(initialRoute.page);
  const [lang, setLang] = useState<LanguageCode>(() => {
    try {
      const saved = window.localStorage.getItem('taa_lang');
      if (saved === 'en' || saved === 'ur' || saved === 'sd') return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });
  const [siteConfig, setSiteConfig] = useState<SiteConfigPublic>(DEFAULT_SITE_CONFIG);

  // Sync live public site-config from backend (disclosures, languages, contact info, routes, flags)
  useEffect(() => {
    let active = true;
    apiRequest<{ data: SiteConfigPublic }>('/public/site-config')
      .then((res) => {
        if (active && res?.data) {
          setSiteConfig(res.data);
        }
      })
      .catch(() => {
        // Fallback config stays active if API is momentarily unavailable
      });
    return () => {
      active = false;
    };
  }, [mode]);

  // Listen to browser hash navigation (back/forward buttons)
  useEffect(() => {
    const onHashChange = () => {
      const next = parseHash();
      setMode(next.mode);
      setPage(next.page);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Synchronize HTML lang and dir attributes (Admin portal stays English LTR per NFR-LOC-01)
  useEffect(() => {
    const effectiveLang = mode === 'admin' ? 'en' : lang;
    const isRtl = mode === 'public' && (lang === 'ur' || lang === 'sd');
    document.documentElement.lang = effectiveLang;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  }, [mode, lang]);

  const handleNavigatePublic = (target: PublicPageId) => {
    setMode('public');
    setPage(target);
    const nextHash = target === 'home' ? '#/' : `#/${target}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenAdmin = () => {
    setMode('admin');
    if (window.location.hash !== '#/admin') {
      window.location.hash = '#/admin';
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleChangeLang = (nextLang: LanguageCode) => {
    setLang(nextLang);
    try {
      window.localStorage.setItem('taa_lang', nextLang);
    } catch {
      // ignore storage errors
    }
  };

  if (mode === 'admin') {
    return <AdminPortal onBackToPublic={() => handleNavigatePublic('home')} />;
  }

  return (
    <PublicSite
      config={siteConfig}
      page={page}
      lang={lang}
      onNavigate={handleNavigatePublic}
      onChangeLang={handleChangeLang}
      onOpenAdmin={handleOpenAdmin}
    />
  );
}
