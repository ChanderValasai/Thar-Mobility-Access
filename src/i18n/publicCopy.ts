import type { LanguageCode } from '../types/domain.ts';

export interface PublicLocaleCopy {
  dir: 'ltr' | 'rtl';
  brand: string;
  tagline: string;
  nav: {
    services: string;
    institutional: string;
    howItWorks: string;
    faq: string;
    contact: string;
    registerInterest: string;
  };
  disclosureStrip: string;
  interestBanner: string;
  dhatkiNotice: string;
  pilotNoticeTitle: string;
  pilotNoticeBody: string;
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    ctaInterest: string;
    ctaInquiry: string;
    routeLabel: string;
    roadVsAir: string;
  };
  whatWeAre: {
    heading: string;
    isTitle: string;
    isNotTitle: string;
    isItems: string[];
    isNotItems: string[];
    airlineNote: string;
  };
  benefits: {
    heading: string;
    items: { title: string; body: string }[];
  };
  steps: {
    heading: string;
    subtitle: string;
    list: { step: string; title: string; detail: string }[];
  };
  interestForm: {
    title: string;
    subtitle: string;
    noCnicNote: string;
    fullName: string;
    phone: string;
    phoneHint: string;
    route: string;
    purpose: string;
    periodFrom: string;
    periodTo: string;
    travellers: string;
    institution: string;
    consent: string;
    submit: string;
    submitting: string;
    successTitle: string;
    referenceLabel: string;
    copyRef: string;
    copied: string;
    withdrawHeading: string;
  };
  footer: {
    explore: string;
    legal: string;
    about: string;
    services: string;
    institutional: string;
    events: string;
    howItWorks: string;
    faq: string;
    contact: string;
    privacy: string;
    terms: string;
    staffPortal: string;
    whatsappHelp: string;
  };
}

export const PUBLIC_COPY: Record<LanguageCode, PublicLocaleCopy> = {
  en: {
    dir: 'ltr',
    brand: 'Thar Air Access',
    tagline: 'Charter Facilitation & Group Air Travel · Tharparkar ↔ Karachi',
    nav: {
      services: 'Services',
      institutional: 'Institutional',
      howItWorks: 'How It Works',
      faq: 'FAQ',
      contact: 'Contact',
      registerInterest: 'Register Interest',
    },
    disclosureStrip:
      'Thar Air Access is a charter facilitation service. Flights are operated by licensed airlines, which are responsible for aircraft, crew, safety and conditions of carriage. This is not a flight booking site and no timetable is published.',
    interestBanner: 'Register your interest. No payment now. This is not a reservation.',
    dhatkiNotice:
      'Dhatki language support is available directly by WhatsApp and phone call-back while written script standards are being confirmed.',
    pilotNoticeTitle: 'Planning & Institutional Pilot Stage',
    pilotNoticeBody:
      'We are gathering genuine passenger demand and institutional charter inquiries for a daytime closed-group pilot between Mai Bakhtawar Airport (Islamkot) and Karachi. No flight dates, fares, or schedules are published before written operator confirmation and airport readiness clearance.',
    hero: {
      eyebrow: 'Mai Bakhtawar Airport, Islamkot ↔ Karachi',
      title: 'Organized group charter flights connecting Tharparkar and Karachi',
      subtitle:
        'Thar Air Access facilitates non-scheduled group charters operated by licensed Pakistani airlines—turning a 6–7 hour road journey into an approximately 1-hour flight once sufficient group demand is confirmed.',
      ctaInterest: 'Register Your Interest',
      ctaInquiry: 'Submit Charter Inquiry',
      routeLabel: 'Primary Route',
      roadVsAir: '6–7 hours by road vs. ~1 hour charter flight',
    },
    whatWeAre: {
      heading: 'Clear Boundaries: What Thar Air Access Is and Is Not',
      isTitle: 'Thar Air Access IS',
      isNotTitle: 'Thar Air Access IS NOT',
      isItems: [
        'A charterer and organizer of closed-group and institutional air travel',
        'The coordinator for passenger interest, verification, manifests, and Islamkot ground shuttles',
        'The party that compares written quotations from multiple licensed operators',
        'Building verified demand evidence to support future scheduled air service for Tharparkar',
      ],
      isNotItems: [
        'An airline or aircraft operator (we own no aircraft and employ no flight crews)',
        'A publisher of a fixed flight timetable',
        'A seller of public airline tickets (public sales remain disabled until legally cleared)',
        'Responsible for flight operations, aviation safety, or Air Operator Certificates',
      ],
      airlineNote:
        'Every flight is operated by a licensed airline or aircraft operator, which remains solely responsible for aircraft, crew, flight operations, safety, permits, and Conditions of Carriage.',
    },
    benefits: {
      heading: 'Why Practical Air Access Matters for Tharparkar',
      items: [
        {
          title: 'One hour to a Karachi hospital',
          body: 'Patients and families travelling for planned specialist care avoid an exhausting 6–7 hour highway journey, with sponsored community seats planned alongside institutional blocks.',
        },
        {
          title: 'A full working day saved for business or court',
          body: 'Energy-sector teams, NGOs, visiting doctors, advocates, and professionals can complete meetings, audits, or High Court dates without losing two days to road transit.',
        },
        {
          title: 'Home for festivals and family occasions',
          body: 'Paired round-trip group charters for Eid, Holi, Diwali, and weddings—designed with agreed outbound and return dates once airline confirmation is in place.',
        },
      ],
    },
    steps: {
      heading: 'How It Works in Five Transparent Steps',
      subtitle: 'Demand comes first. No aircraft slot is confirmed until minimum seats and licensed operator agreements are secured.',
      list: [
        {
          step: '01',
          title: 'Register Interest or Institutional Inquiry',
          detail: 'Travellers register non-binding interest with zero payment and no CNIC. Institutions submit group size and travel window.',
        },
        {
          step: '02',
          title: 'Demand Check & Group Pairing',
          detail: 'We verify interest counts by route and travel window and design paired outbound and return trips so travellers are never stranded.',
        },
        {
          step: '03',
          title: 'Competitive Licensed Airline Quotations',
          detail: 'We solicit and compare written quotations from multiple licensed Pakistani operators for the smallest suitable daytime aircraft.',
        },
        {
          step: '04',
          title: 'Confirmation & Approved Arrangement',
          detail: 'At least 5 days before departure, once airport readiness and written operator confirmation are secured, travel proceeds under the approved contractual mode.',
        },
        {
          step: '05',
          title: '72-Hour Manifest, Shuttle & Flight',
          detail: 'Required passenger manifests are prepared for the airline, PAA, and ASF. Coordinated shuttles connect Mithi, Chachro, and Nagarparkar to Islamkot Airport.',
        },
      ],
    },
    interestForm: {
      title: 'Register Your Interest',
      subtitle: 'Help us measure real travel demand between Tharparkar and Karachi. Takes under two minutes.',
      noCnicNote: 'Privacy first: We do NOT ask for your CNIC or any payment on this form.',
      fullName: 'Full Name (English, Urdu, or Sindhi)',
      phone: 'Mobile Number (Pakistan)',
      phoneHint: 'Format: 03XX-XXXXXXX or +92 3XX XXXXXXX. Used only for demand verification.',
      route: 'Preferred Route',
      purpose: 'Primary Travel Purpose',
      periodFrom: 'Preferred Travel Period (From)',
      periodTo: 'Preferred Travel Period (To)',
      travellers: 'Number of Travellers (1–20)',
      institution: 'Organization / Community Group (Optional)',
      consent:
        'I understand this is a non-binding expression of interest—not a flight reservation or ticket—with no payment due now, and I consent to Thar Air Access storing these details solely for travel demand planning under the Privacy Policy.',
      submit: 'Submit Interest Registration',
      submitting: 'Recording Interest...',
      successTitle: 'Interest Recorded — Reference Issued',
      referenceLabel: 'Your Reference Number',
      copyRef: 'Copy Reference',
      copied: 'Copied',
      withdrawHeading: 'Need to withdraw an earlier interest registration?',
    },
    footer: {
      explore: 'Platform Pages',
      legal: 'Governance & Support',
      about: 'About Us',
      services: 'Our Services',
      institutional: 'Institutional Charter',
      events: 'Group & Event Travel',
      howItWorks: 'How It Works',
      faq: 'FAQ',
      contact: 'Contact Us',
      privacy: 'Privacy Policy',
      terms: 'Terms & Conditions',
      staffPortal: 'Staff Admin Portal',
      whatsappHelp: 'WhatsApp Support',
    },
  },
  ur: {
    dir: 'rtl',
    brand: 'تھر ایئر ایکسیس',
    tagline: 'چارٹر سہولت کاری اور گروپ فضائی سفر · تھرپارکر ↔ کراچی',
    nav: {
      services: 'خدمات',
      institutional: 'ادارہ جاتی چارٹر',
      howItWorks: 'طریقہ کار',
      faq: 'سوالات',
      contact: 'رابطہ',
      registerInterest: 'دلچسپی درج کریں',
    },
    disclosureStrip:
      'تھر ایئر ایکسیس ایک چارٹر سہولت کاری سروس ہے۔ پروازیں لائسنس یافتہ ایئر لائنز چلاتی ہیں جو طیارے، عملے، حفاظت اور سفر کی شرائط کی مکمل ذمہ دار ہیں۔ یہ فلائٹ بکنگ ویب سائٹ نہیں ہے اور کوئی طے شدہ ٹائم ٹیبل شائع نہیں کیا گیا ہے۔',
    interestBanner: 'اپنی دلچسپی درج کریں۔ ابھی کوئی ادائیگی نہیں۔ یہ ریزرویشن یا ٹکٹ نہیں ہے۔',
    dhatkiNotice:
      'دھاٹکی زبان میں معاونت واٹس ایپ اور فون کال بیک پر دستیاب ہے جبکہ تحریری رسم الخط کی تصدیق جاری ہے۔',
    pilotNoticeTitle: 'منصوبہ بندی اور ادارہ جاتی پائلٹ مرحلہ',
    pilotNoticeBody:
      'ہم مائی بختاور ایئرپورٹ (اسلام کوٹ) اور کراچی کے درمیان دن کے وقت محدود گروپ پائلٹ پرواز کے لیے حقیقی سفری طلب جمع کر رہے ہیں۔ ایئر لائن کی تحریری تصدیق اور ایئرپورٹ تیاری سے پہلے کوئی تاریخ یا کرایہ شائع نہیں کیا جاتا۔',
    hero: {
      eyebrow: 'مائی بختاور ایئرپورٹ، اسلام کوٹ ↔ کراچی',
      title: 'تھرپارکر اور کراچی کے درمیان منظم گروپ چارٹر فضائی سفر',
      subtitle:
        'تھر ایئر ایکسیس لائسنس یافتہ پاکستانی ایئر لائنز کے ذریعے غیر شیڈول گروپ چارٹر پروازوں کی سہولت فراہم کرتا ہے—مناسب گروپ طلب مکمل ہونے پر 6 سے 7 گھنٹے کا سڑک کا سفر تقریباً 1 گھنٹے میں ممکن ہو سکے گا۔',
      ctaInterest: 'اپنی دلچسپی درج کریں',
      ctaInquiry: 'ادارہ جاتی چارٹر انکوائری',
      routeLabel: 'بنیادی روٹ',
      roadVsAir: 'سڑک کے ذریعے 6–7 گھنٹے بمقابلہ ~1 گھنٹہ چارٹر پرواز',
    },
    whatWeAre: {
      heading: 'واضح دائرہ کار: تھر ایئر ایکسیس کیا ہے اور کیا نہیں ہے',
      isTitle: 'تھر ایئر ایکسیس ہے',
      isNotTitle: 'تھر ایئر ایکسیس نہیں ہے',
      isItems: [
        'ادارہ جاتی اور گروپ فضائی سفر کا منتظم اور چارٹر سہولت کار',
        'مسافروں کی دلچسپی، تصدیق، مینی فیسٹ اور اسلام کوٹ شٹل کا رابطہ کار',
        'متعدد لائسنس یافتہ ایئر لائنز سے تحریری کوٹیشنز کا موازنہ کرنے والا ادارہ',
        'تھرپارکر کے لیے مستقبل کی باقاعدہ پروازوں کے حق میں مستند طلب کا ریکارڈ مرتب کرنے والا',
      ],
      isNotItems: [
        'کوئی ایئر لائن یا طیارہ چلانے والا ادارہ نہیں',
        'کوئی مستقل فلائٹ ٹائم ٹیبل شائع کرنے والا نہیں',
        'قانونی منظوری سے پہلے عام پبلک کو ٹکٹ فروخت کرنے والا نہیں',
        'فلائٹ آپریشنز، ایوی ایشن سیفٹی یا عملے کا ذمہ دار نہیں',
      ],
      airlineNote:
        'ہر پرواز ایک لائسنس یافتہ ایئر لائن چلاتی ہے، جو طیارے، عملے، فلائٹ آپریشنز، سیفٹی اور سفر کی شرائط کی واحد ذمہ دار ہے۔',
    },
    benefits: {
      heading: 'تھرپارکر کے لیے عملی فضائی رسائی کیوں اہم ہے',
      items: [
        {
          title: 'کراچی کے اسپتال تک ایک گھنٹے میں رسائی',
          body: 'مریض اور اہل خانہ 6–7 گھنٹے کے طویل اور تھکا دینے والے سڑک کے سفر کے بغیر منصوبہ بند علاج کے لیے کراچی پہنچ سکتے ہیں۔',
        },
        {
          title: 'دفتر اور عدالت کے کام کے لیے پورا دن بچائیں',
          body: 'توانائی منصوبوں کے ماہرین، این جی اوز، ڈاکٹرز، وکلاء اور پیشہ ور افراد دو دن ضائع کیے بغیر کراچی کے معاملات نمٹا سکتے ہیں۔',
        },
        {
          title: 'تہواروں اور خاندانی تقریبات پر گھر واپسی',
          body: 'عید، ہولی، دیوالی اور شادیوں کے لیے متعین واپسی کی تاریخوں کے ساتھ گروپ چارٹر پروازیں۔',
        },
      ],
    },
    steps: {
      heading: 'پانچ شفاف مراحل میں طریقہ کار',
      subtitle: 'پہلے حقیقی طلب کی تصدیق ہوتی ہے۔ کم از کم مسافر اور ایئر لائن معاہدے کے بغیر کوئی پرواز طے نہیں کی جاتی۔',
      list: [
        {
          step: '01',
          title: 'دلچسپی یا ادارہ جاتی انکوائری درج کریں',
          detail: 'مسافر بغیر کسی ادائیگی اور بغیر شناختی کارڈ نمبر (CNIC) کے اپنی دلچسپی درج کراتے ہیں۔',
        },
        {
          step: '02',
          title: 'طلب کا جائزہ اور واپسی پرواز کی منصوبہ بندی',
          detail: 'ہم روٹ اور تاریخوں کے مطابق گروپ طلب کی تصدیق کرتے ہیں اور جانے و واپسی دونوں پروازوں کو مربوط کرتے ہیں۔',
        },
        {
          step: '03',
          title: 'لائسنس یافتہ ایئر لائنز سے کوٹیشنز کا موازنہ',
          detail: 'ہم متعدد لائسنس یافتہ آپریٹرز سے تحریری کوٹیشنز لے کر مناسب ترین طیارے کا موازنہ کرتے ہیں۔',
        },
        {
          step: '04',
          title: 'پرواز کی تصدیق اور منظور شدہ معاہدہ',
          detail: 'پرواز سے کم از کم 5 دن پہلے ایئرپورٹ کی تیاری اور ایئر لائن کی تحریری تصدیق کے بعد منظوری دی جاتی ہے۔',
        },
        {
          step: '05',
          title: '72 گھنٹے قبل مینی فیسٹ، شٹل اور پرواز',
          detail: 'ایئر لائن، پی اے اے اور اے ایس ایف کے لیے مسافر فہرست تیار کی جاتی ہے اور مٹھی، چھاچھرو اور ننگرپارکر سے شٹل چلائی جاتی ہے۔',
        },
      ],
    },
    interestForm: {
      title: 'اپنی دلچسپی درج کریں',
      subtitle: 'تھرپارکر اور کراچی کے درمیان حقیقی سفری طلب جاننے میں ہماری مدد کریں۔',
      noCnicNote: 'پرائیویسی کا تحفظ: اس فارم پر شناختی کارڈ نمبر (CNIC) یا کوئی ادائیگی نہیں مانگی جاتی۔',
      fullName: 'مکمل نام (انگریزی، اردو یا سندھی)',
      phone: 'موبائل نمبر (پاکستان)',
      phoneHint: 'مثال: 0300-1234567 یا +923001234567',
      route: 'پسندیدہ روٹ',
      purpose: 'سفر کا بنیادی مقصد',
      periodFrom: 'سفر کی متوقع مدت (ابتدا)',
      periodTo: 'سفر کی متوقع مدت (اختتام)',
      travellers: 'مسافروں کی تعداد (1 تا 20)',
      institution: 'ادارہ / کمیونٹی گروپ (اختیاری)',
      consent:
        'میں سمجھتا/سمجھتی ہوں کہ یہ محض غیر پابند دلچسپی کا اندراج ہے، کوئی ٹکٹ یا ریزرویشن نہیں اور ابھی کوئی ادائیگی واجب نہیں۔ میں پرائیویسی پالیسی کے تحت اس ڈیٹا کے محفوظ اندراج پر رضامند ہوں۔',
      submit: 'دلچسپی درج کریں',
      submitting: 'اندراج جاری ہے...',
      successTitle: 'دلچسپی درج ہو گئی — ریفرنس نمبر جاری',
      referenceLabel: 'آپ کا ریفرنس نمبر',
      copyRef: 'ریفرنس کاپی کریں',
      copied: 'کاپی ہو گیا',
      withdrawHeading: 'کیا آپ پہلے سے درج دلچسپی واپس لینا چاہتے ہیں؟',
    },
    footer: {
      explore: 'ویب سائٹ صفحات',
      legal: 'قواعد و رابطہ',
      about: 'ہمارے بارے میں',
      services: 'ہماری خدمات',
      institutional: 'ادارہ جاتی چارٹر',
      events: 'گروپ اور تہوار سفر',
      howItWorks: 'طریقہ کار',
      faq: 'عمومی سوالات',
      contact: 'رابطہ کریں',
      privacy: 'پرائیویسی پالیسی',
      terms: 'شرائط و ضوابط',
      staffPortal: 'اسٹاف ایڈمن پورٹل',
      whatsappHelp: 'واٹس ایپ سپورٹ',
    },
  },
  sd: {
    dir: 'rtl',
    brand: 'ٿر ايئر ايڪسيس',
    tagline: 'چارٽر سهولتڪاري ۽ گروپ هوائي سفر · ٿرپارڪر ↔ ڪراچي',
    nav: {
      services: 'خدمتون',
      institutional: 'ادارتي چارٽر',
      howItWorks: 'طريقيڪار',
      faq: 'سوال جواب',
      contact: 'رابطو',
      registerInterest: 'دلچسپي داخل ڪريو',
    },
    disclosureStrip:
      'ٿر ايئر ايڪسيس هڪ چارٽر سهولتڪاري سروس آهي. اڏامون لائسنس يافته ايئر لائنز هلائينديون آهن، جيڪي جهاز، عملي، حفاظت ۽ سفر جي شرطن جون مڪمل ذميوار آهن. هي فلائٽ بڪنگ سائيٽ ناهي ۽ ڪو به مقرر ٽائيم ٽيبل جاري ناهي ڪيو ويو.',
    interestBanner: 'پنهنجي دلچسپي داخل ڪريو. هاڻي ڪا به ادائيگي ناهي. هي رزرويشن يا ٽڪيٽ ناهي.',
    dhatkiNotice:
      'ڍاٽڪي ٻوليءَ ۾ سهولت واٽس ايپ ۽ فون ڪال ذريعي دستياب آهي، جڏهن ته لکت واري رسم الخط جي تصديق جاري آهي.',
    pilotNoticeTitle: 'منصوبابندي ۽ ادارتي پائلٽ مرحلو',
    pilotNoticeBody:
      'اسان مائي بختاور ايئرپورٽ (اسلام ڪوٽ) ۽ ڪراچي جي وچ ۾ ڏينهن جي وقت محدود گروپ پائلٽ اڏام لاءِ حقيقي سفري گهرج گڏ ڪري رهيا آهيون. ايئر لائن جي لکت واري تصديق کان اڳ ڪا به تاريخ يا ڀاڙو ظاهر نٿو ڪيو وڃي.',
    hero: {
      eyebrow: 'مائي بختاور ايئرپورٽ، اسلام ڪوٽ ↔ ڪراچي',
      title: 'ٿرپارڪر ۽ ڪراچي جي وچ ۾ منظم گروپ چارٽر هوائي سفر',
      subtitle:
        'ٿر ايئر ايڪسيس لائسنس يافته پاڪستاني ايئر لائنز ذريعي غير شيڊول گروپ چارٽر اڏامن جي سهولت فراهم ڪري ٿو—گهرج مڪمل ٿيڻ تي 6 کان 7 ڪلاڪن جو روڊ سفر لڳ ڀڳ 1 ڪلاڪ ۾ طئي ٿي سگهندو.',
      ctaInterest: 'پنهنجي دلچسپي داخل ڪريو',
      ctaInquiry: 'ادارتي چارٽر انڪوائري',
      routeLabel: 'مکيه روٽ',
      roadVsAir: 'روڊ رستي 6–7 ڪلاڪ بمقابله ~1 ڪلاڪ چارٽر اڏام',
    },
    whatWeAre: {
      heading: 'واضح دائرو: ٿر ايئر ايڪسيس ڇا آهي ۽ ڇا ناهي',
      isTitle: 'ٿر ايئر ايڪسيس آهي',
      isNotTitle: 'ٿر ايئر ايڪسيس ناهي',
      isItems: [
        'ادارتي ۽ گروپ هوائي سفر جو منتظم ۽ چارٽر سهولتڪار',
        'مسافرن جي دلچسپي، تصديق، ميني فيسٽ ۽ اسلام ڪوٽ شٽل جو رابطو ڪندڙ',
        'مختلف لائسنس يافته ايئر لائنز کان لکت ۾ ڪوٽيشن وٺي ڀيٽ ڪندڙ',
        'ٿرپارڪر لاءِ باقاعده اڏامن جي حمايت لاءِ حقيقي سفري انگ اکر گڏ ڪندڙ',
      ],
      isNotItems: [
        'ڪا ايئر لائن يا جهاز هلائيندڙ ادارو ناهي',
        'ڪو مستقل فلائٽ ٽائيم ٽيبل جاري ڪندڙ ناهي',
        'قانوني منظوري کان اڳ عام عوام کي ٽڪيٽون وڪرو ڪندڙ ناهي',
        'فلائٽ آپريشنز، جهاز جي حفاظت يا عملي جو ذميوار ناهي',
      ],
      airlineNote:
        'هر اڏام لائسنس يافته ايئر لائن هلائي ٿي، جيڪا جهاز، عملي، حفاظت، پرمٽ ۽ سفر جي شرطن جي واحد ذميوار آهي.',
    },
    benefits: {
      heading: 'ٿرپارڪر لاءِ هوائي رسائي ڇو ضروري آهي',
      items: [
        {
          title: 'ڪراچي جي اسپتال تائين هڪ ڪلاڪ ۾ رسائي',
          body: 'مريض ۽ سندن خاندان 6 کان 7 ڪلاڪن جي ڊگهي روڊ سفر بدران رٿيل علاج لاءِ سولائي سان ڪراچي پهچي سگهن ٿا.',
        },
        {
          title: 'ڪاروبار، آفيس ۽ عدالتي ڪمن لاءِ پورو ڏينهن بچايو',
          body: 'توانائي منصوبن جو عملو، اين جي اوز، ڊاڪٽر ۽ وڪيل ٻه ڏينهن ضايع ڪرڻ کانسواءِ پنهنجا ڪم مڪمل ڪري سگهن ٿا.',
        },
        {
          title: 'عيد، هولي، ڏياري ۽ خوشين تي گهر واپسي',
          body: 'تہوارن ۽ شادين لاءِ وڃڻ ۽ واپسي جي مقرر تاريخن سان گڏ گروپ چارٽر اڏامون.',
        },
      ],
    },
    steps: {
      heading: 'پنجن شفاف مرحلن ۾ طريقيڪار',
      subtitle: 'پهرين حقيقي گهرج جي تصديق ڪئي وڃي ٿي. گھٽ ۾ گھٽ مسافرن ۽ ايئر لائن معاهدي کان سواءِ اڏام طئي نٿي ٿئي.',
      list: [
        {
          step: '01',
          title: 'دلچسپي يا ادارتي انڪوائري داخل ڪريو',
          detail: 'مسافر بنا ڪنهن ادائيگي ۽ بنا سڃاڻپ ڪارڊ (CNIC) جي پنهنجي دلچسپي داخل ڪرائيندا.',
        },
        {
          step: '02',
          title: 'گهرج جو جائزو ۽ واپسي اڏام جي رٿابندي',
          detail: 'اسان روٽ ۽ تاريخن موجب گهرج جي جاچ ڪريون ٿا ۽ وڃڻ ۽ موٽڻ واريون اڏامون جوڙيون ٿا.',
        },
        {
          step: '03',
          title: 'لائسنس يافته ايئر لائنز کان ڪوٽيشن جي ڀيٽ',
          detail: 'مختلف لائسنس يافته آپريٽرن کان لکت ۾ ڪوٽيشن وٺي مناسب جهاز جي چونڊ ڪئي وڃي ٿي.',
        },
        {
          step: '04',
          title: 'اڏام جي تصديق ۽ منظور ٿيل بندوبست',
          detail: 'اڏام کان گھٽ ۾ گھٽ 5 ڏينهن اڳ ايئرپورٽ جي تياري ۽ آپريٽر جي لکت واري تصديق کان پوءِ منظوري ڏني وڃي ٿي.',
        },
        {
          step: '05',
          title: '72 ڪلاڪ اڳ ميني فيسٽ، شٽل ۽ اڏام',
          detail: 'ايئر لائن، پي اي اي ۽ اي ايس ايف لاءِ لسٽ تيار ڪئي وڃي ٿي ۽ مٺي، ڇاڇرو ۽ ننگرپارڪر کان شٽل هلندي.',
        },
      ],
    },
    interestForm: {
      title: 'پنهنجي دلچسپي داخل ڪريو',
      subtitle: 'ٿرپارڪر ۽ ڪراچي جي وچ ۾ حقيقي سفري گهرج ماپڻ ۾ اسان جي مدد ڪريو.',
      noCnicNote: 'رازداري جو تحفظ: هن فارم تي سڃاڻپ ڪارڊ (CNIC) يا ڪا به ادائيگي نه پڇي ويندي.',
      fullName: 'مڪمل نالو (انگريزي، اردو يا سنڌي)',
      phone: 'موبائل نمبر (پاڪستان)',
      phoneHint: 'مثال: 0300-1234567 يا +923001234567',
      route: 'پسنديده روٽ',
      purpose: 'سفر جو مکيه مقصد',
      periodFrom: 'سفر جو ممڪنه وقت (کان)',
      periodTo: 'سفر جو ممڪنه وقت (تائين)',
      travellers: 'مسافرن جو انگ (1 کان 20)',
      institution: 'ادارو / ڪميونٽي گروپ (اختياري)',
      consent:
        'مان سمجهان ٿو ته هي رڳو غير پابند دلچسپي جو اندراج آهي، ڪا رزرويشن يا ٽڪيٽ ناهي ۽ هاڻي ڪا به ادائيگي ناهي. مان پرائيويسي پاليسي تحت انگ اکر محفوظ ڪرڻ تي راضي آهيان.',
      submit: 'دلچسپي داخل ڪريو',
      submitting: 'اندراج جاري آهي...',
      successTitle: 'دلچسپي داخل ٿي وئي — ريفرنس نمبر جاري',
      referenceLabel: 'توهان جو ريفرنس نمبر',
      copyRef: 'ريفرنس ڪاپي ڪريو',
      copied: 'ڪاپي ٿي ويو',
      withdrawHeading: 'ڇا توهان اڳ داخل ڪيل دلچسپي واپس وٺڻ چاهيو ٿا؟',
    },
    footer: {
      explore: 'ويب سائيٽ صفحا',
      legal: 'ضابطا ۽ رابطو',
      about: 'اسان بابت',
      services: 'اسان جون خدمتون',
      institutional: 'ادارتي چارٽر',
      events: 'گروپ ۽ تہوار سفر',
      howItWorks: 'طريقيڪار',
      faq: 'عام سوال',
      contact: 'رابطو ڪريو',
      privacy: 'پرائيويسي پاليسي',
      terms: 'شرطون ۽ ضابطا',
      staffPortal: 'اسٽاف ايڊمن پورٽل',
      whatsappHelp: 'واٽس ايپ سپورٽ',
    },
  },
};
