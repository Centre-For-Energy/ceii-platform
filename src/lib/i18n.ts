/**
 * Translated pages (/fr, /de, /ar). Each is a full landing page in that
 * language, translated from the institutional English in src/lib/site.ts —
 * no statement appears here that is not on the English site. The Centre's
 * name is a proper name and stays in English, with a translated descriptor.
 * Research, data and news remain in English; these pages say so and link to them.
 */
import { INITIATIVES, PRACTICE } from './site'

export const LANGS = ['en', 'fr', 'de', 'ar'] as const
export type Lang = (typeof LANGS)[number]
export type Tongue = Exclude<Lang, 'en'>
export const LANG_NAME: Record<Lang, string> = { en: 'English', fr: 'Français', de: 'Deutsch', ar: 'العربية' }
export const LANG_HOME: Record<Lang, string> = { en: '/', fr: '/fr', de: '/de', ar: '/ar' }
/** Number and date formatting per language (Arabic keeps Western digits, as Gulf and North African financial press do). */
export const INTL_LOCALE: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR', de: 'de-DE', ar: 'ar-u-nu-latn' }

interface Copy {
  title: string
  description: string
  descriptor: string
  nav: { about: string; work: string; initiatives: string; data: string; finance: string; contact: string }
  englishSite: string
  skip: string
  hero: { eyebrow: string; h1: string; lede: string; ctaData: string; ctaContact: string }
  live: { title: string; brent: string; perBarrel: string; naira: string; perDollar: string; economies: string; economiesLabel: string; source: string }
  about: { h: string; body: string; commitment: string }
  work: { h: string; lede: string; items: Record<(typeof PRACTICE)[number]['id'], { title: string; text: string }> }
  initiatives: { h: string; lede: string; items: Record<(typeof INITIATIVES)[number]['id'], { title: string; text: string; place: string }> }
  leadership: { h: string; role: string; bio: string; quote: string }
  data: { h: string; body: string; terminal: string; countries: string; api: string; news: string; note: string }
  finance: { h: string; body: string; cta: string }
  contact: { h: string; hq: string; lagos: string; email: string; phone: string; cta: string; note: string }
  footer: { rights: string; legal: string; privacy: string; terms: string; languages: string }
}

export const COPY: Record<Tongue, Copy> = {
  fr: {
    title: 'CEII — Centre for Energy Investment and Innovation, Abuja',
    description: 'Le CEII est une organisation de recherche sur l’énergie basée à Abuja, qui travaille avec les gouvernements, les investisseurs et l’industrie pour une croissance énergétique durable, l’investissement responsable et la sécurité d’approvisionnement.',
    descriptor: 'Centre pour l’investissement et l’innovation énergétiques',
    nav: { about: 'Le Centre', work: 'Nos activités', initiatives: 'Initiatives', data: 'Données', finance: 'Financement', contact: 'Contact' },
    englishSite: 'Site en anglais',
    skip: 'Aller au contenu',
    hero: {
      eyebrow: 'Énergie, investissement et innovation, depuis le Nigeria',
      h1: 'Accélérer la durabilité, l’innovation et l’investissement énergétiques au service du développement mondial.',
      lede: 'Fondé en 2022 et basé à Abuja, le CEII est un pôle énergétique mondial : une organisation pluridisciplinaire de conseil et de facilitation de l’investissement, consacrée à la sécurité énergétique, à la transition énergétique et au développement durable.',
      ctaData: 'Ouvrir le terminal énergétique', ctaContact: 'Contacter le Centre',
    },
    live: { title: 'Aujourd’hui sur le terminal', brent: 'Brent', perBarrel: 'le baril', naira: 'Naira', perDollar: 'pour un dollar américain', economies: '217', economiesLabel: 'économies dotées d’un profil énergétique', source: 'Sources : U.S. EIA, ExchangeRate-API. Mis à jour en continu.' },
    about: { h: 'Le Centre', body: 'Le CEII travaille avec les gouvernements, les investisseurs et l’industrie pour une croissance énergétique durable, un investissement responsable et un approvisionnement sûr. Nous réunissons professionnels du secteur, chercheurs et décideurs publics, et nous concevons les cadres qui relient capitaux internationaux, politiques publiques et infrastructures énergétiques locales.', commitment: 'Nous nous engageons à favoriser une croissance durable du secteur de l’énergie, à promouvoir l’investissement responsable et à garantir un approvisionnement énergétique sûr et fiable pour les générations à venir.' },
    work: {
      h: 'Nos activités', lede: 'Six domaines de pratique, du conseil aux gouvernements à la recherche ouverte.',
      items: {
        'investment-advisory': { title: 'Conseil en investissement énergétique', text: 'Cadres de gouvernance et d’investissement pour les gouvernements nationaux et fédérés, notamment l’État du Niger (Nigeria) et le Liberia.' },
        'sovereign-funds': { title: 'Conception de fonds souverains', text: 'Conception de véhicules souverains et de financement mixte, comme le projet de Fonds nigérian pour la transition énergétique.' },
        'transition-strategy': { title: 'Stratégie de transition énergétique', text: 'Feuilles de route nationales de décarbonation et planification de la transition.' },
        policy: { title: 'Plaidoyer politique', text: 'Conseil aux gouvernements sur la politique énergétique et la réforme réglementaire.' },
        'human-capital': { title: 'Développement du capital humain', text: 'Programmes de formation, cadres d’apprentissage et renforcement des capacités.' },
        research: { title: 'Recherche et publications', text: 'Analyse des marchés de l’énergie et données ouvertes sur 217 économies grâce au terminal énergétique du CEII.' },
      },
    },
    initiatives: {
      h: 'Initiatives', lede: 'Les programmes que le Centre a conçus avec des gouvernements.',
      items: {
        netfund: { title: 'Fonds nigérian pour la transition énergétique (NETFUND)', text: 'Attirer l’investissement direct étranger dans le secteur énergétique nigérian.', place: 'Nigeria' },
        'new-niger': { title: 'Cadre de gouvernance et d’investissement « New Niger »', text: 'Cadre d’investissement souverain pour l’État du Niger.', place: 'État du Niger' },
        'new-liberia': { title: 'Cadre de gouvernance et d’investissement « New Liberia » (NLGIF)', text: 'Feuille de route stratégique pour la République du Liberia.', place: 'Liberia' },
        decarbonisation: { title: 'Programme national de décarbonation', text: 'Élaboration de la feuille de route de décarbonation du Nigeria.', place: 'Nigeria' },
      },
    },
    leadership: { h: 'Direction', role: 'Fondateur et président', bio: 'Grema Sulaiman est un dirigeant reconnu du secteur énergétique africain, fondateur et président du Centre for Energy Investment and Innovation. Il conçoit des cadres de haut niveau qui relient capitaux internationaux, politiques publiques et infrastructures énergétiques locales en Afrique subsaharienne.', quote: 'Nous créons un environnement propice à l’innovation, à l’investissement et au partage des connaissances, et contribuons ainsi de manière significative à la croissance et au développement du secteur de l’énergie.' },
    data: { h: 'Données ouvertes sur l’énergie', body: 'Le terminal énergétique du CEII publie gratuitement les prix du pétrole, du gaz et de l’électricité, les taux de change et des profils énergétiques pour 217 économies, chacun avec sa source et sa date.', terminal: 'Terminal énergétique', countries: 'Profils pays', api: 'API de données ouvertes', news: 'Salle de presse', note: 'Nos recherches, nos données et notre salle de presse sont publiées en anglais.' },
    finance: { h: 'Financement du développement', body: 'Notre site consacré au financement suit en temps réel les projets énergétiques financés par la Banque mondiale dans chaque pays, recense les institutions qui financent l’énergie et explique comment les projets énergétiques sont financés.', cta: 'Découvrir CEII Energy Finance' },
    contact: { h: 'Contact', hq: 'Siège', lagos: 'Bureau de Lagos', email: 'Courriel', phone: 'Téléphone', cta: 'Écrire au Centre', note: 'Vous pouvez nous écrire en français ; nous répondons dans la langue de votre message chaque fois que possible.' },
    footer: { rights: 'Tous droits réservés.', legal: 'Informations légales', privacy: 'Confidentialité', terms: 'Conditions d’utilisation', languages: 'Langues' },
  },
  de: {
    title: 'CEII — Centre for Energy Investment and Innovation, Abuja',
    description: 'CEII ist eine forschungsorientierte Energieorganisation in Abuja, die mit Regierungen, Investoren und der Industrie für nachhaltiges Energiewachstum, verantwortungsvolle Investitionen und eine sichere Versorgung arbeitet.',
    descriptor: 'Zentrum für Energieinvestitionen und Innovation',
    nav: { about: 'Das Zentrum', work: 'Unsere Arbeit', initiatives: 'Initiativen', data: 'Daten', finance: 'Finanzierung', contact: 'Kontakt' },
    englishSite: 'Englische Website',
    skip: 'Zum Inhalt springen',
    hero: {
      eyebrow: 'Energie, Investitionen und Innovation – aus Nigeria',
      h1: 'Energie nachhaltiger machen, Innovation und Investitionen beschleunigen – für globale Entwicklung.',
      lede: 'CEII wurde 2022 gegründet und hat seinen Sitz in Abuja. Als globaler Energie-Hub ist das Zentrum eine multidisziplinäre Beratungs- und Investitionsförderorganisation mit den Schwerpunkten Energiesicherheit, Energiewende und nachhaltige Entwicklung.',
      ctaData: 'Energie-Terminal öffnen', ctaContact: 'Das Zentrum kontaktieren',
    },
    live: { title: 'Heute im Terminal', brent: 'Brent', perBarrel: 'je Barrel', naira: 'Naira', perDollar: 'je US-Dollar', economies: '217', economiesLabel: 'Volkswirtschaften mit Energieprofil', source: 'Quellen: U.S. EIA, ExchangeRate-API. Laufend aktualisiert.' },
    about: { h: 'Das Zentrum', body: 'CEII arbeitet mit Regierungen, Investoren und der Industrie für nachhaltiges Energiewachstum, verantwortungsvolle Investitionen und eine sichere Versorgung. Wir bringen Fachleute aus der Branche, Forschende und politische Entscheidungsträger zusammen und entwickeln Rahmenwerke, die internationales Kapital, staatliche Politik und lokale Energieinfrastruktur verbinden.', commitment: 'Wir setzen uns für nachhaltiges Wachstum im Energiesektor, für verantwortungsvolle Investitionen und für eine sichere und zuverlässige Energieversorgung künftiger Generationen ein.' },
    work: {
      h: 'Unsere Arbeit', lede: 'Sechs Tätigkeitsfelder – von der Regierungsberatung bis zur offenen Forschung.',
      items: {
        'investment-advisory': { title: 'Beratung zu Energieinvestitionen', text: 'Governance- und Investitionsrahmen für nationale und bundesstaatliche Regierungen, darunter Niger State (Nigeria) und Liberia.' },
        'sovereign-funds': { title: 'Aufbau von Staatsfonds', text: 'Konzeption staatlicher Fonds und Blended-Finance-Vehikel, etwa des geplanten nigerianischen Energiewendefonds.' },
        'transition-strategy': { title: 'Strategie für die Energiewende', text: 'Nationale Dekarbonisierungsfahrpläne und Transformationsplanung.' },
        policy: { title: 'Politikberatung', text: 'Beratung von Regierungen zu Energiepolitik und Regulierungsreformen.' },
        'human-capital': { title: 'Entwicklung von Fachkräften', text: 'Schulungsprogramme, Lernrahmen und Kapazitätsaufbau.' },
        research: { title: 'Forschung und Publikationen', text: 'Analysen der Energiemärkte und offene Energiedaten zu 217 Volkswirtschaften im CEII-Energie-Terminal.' },
      },
    },
    initiatives: {
      h: 'Initiativen', lede: 'Programme, die das Zentrum gemeinsam mit Regierungen entwickelt hat.',
      items: {
        netfund: { title: 'Nigerianischer Energiewendefonds (NETFUND)', text: 'Ausländische Direktinvestitionen in den nigerianischen Energiesektor lenken.', place: 'Nigeria' },
        'new-niger': { title: 'Governance- und Investitionsrahmen „New Niger“', text: 'Staatlicher Investitionsrahmen für Niger State.', place: 'Niger State' },
        'new-liberia': { title: 'Governance- und Investitionsrahmen „New Liberia“ (NLGIF)', text: 'Strategischer Fahrplan für die Republik Liberia.', place: 'Liberia' },
        decarbonisation: { title: 'Nationales Dekarbonisierungsprogramm', text: 'Entwicklung des Dekarbonisierungsfahrplans für Nigeria.', place: 'Nigeria' },
      },
    },
    leadership: { h: 'Leitung', role: 'Gründer und Vorsitzender', bio: 'Grema Sulaiman ist eine prägende Führungspersönlichkeit der afrikanischen Energiewirtschaft sowie Gründer und Vorsitzender des Centre for Energy Investment and Innovation. Er entwickelt Rahmenwerke, die internationales Kapital, staatliche Politik und lokale Energieinfrastruktur in Subsahara-Afrika zusammenführen.', quote: 'Wir schaffen ein förderliches Umfeld für Innovation, Investitionen und Wissensaustausch und leisten damit einen wesentlichen Beitrag zum Wachstum und zur Entwicklung der Energiewirtschaft.' },
    data: { h: 'Offene Energiedaten', body: 'Das CEII-Energie-Terminal veröffentlicht kostenlos Öl-, Gas- und Strompreise, Wechselkurse und Energieprofile für 217 Volkswirtschaften – jeweils mit Quelle und Datum.', terminal: 'Energie-Terminal', countries: 'Länderprofile', api: 'Offene Daten-API', news: 'Newsroom', note: 'Unsere Forschung, Daten und Nachrichten erscheinen auf Englisch.' },
    finance: { h: 'Entwicklungsfinanzierung', body: 'Unsere Finanzierungsseite verfolgt live die von der Weltbank finanzierten Energieprojekte in jedem Land, stellt die Institutionen vor, die Energie finanzieren, und erklärt, wie Energieprojekte finanziert werden.', cta: 'Zu CEII Energy Finance' },
    contact: { h: 'Kontakt', hq: 'Hauptsitz', lagos: 'Büro Lagos', email: 'E-Mail', phone: 'Telefon', cta: 'Dem Zentrum schreiben', note: 'Sie können uns gern auf Deutsch schreiben; wir antworten nach Möglichkeit in der Sprache Ihrer Nachricht.' },
    footer: { rights: 'Alle Rechte vorbehalten.', legal: 'Rechtliches', privacy: 'Datenschutz', terms: 'Nutzungsbedingungen', languages: 'Sprachen' },
  },
  ar: {
    title: 'CEII — مركز الاستثمار والابتكار في مجال الطاقة، أبوجا',
    description: 'مركز CEII منظمة بحثية في مجال الطاقة مقرها أبوجا، تعمل مع الحكومات والمستثمرين والقطاع الصناعي من أجل نمو مستدام للطاقة واستثمار مسؤول وإمدادات آمنة.',
    descriptor: 'مركز الاستثمار والابتكار في مجال الطاقة',
    nav: { about: 'عن المركز', work: 'مجالات عملنا', initiatives: 'المبادرات', data: 'البيانات', finance: 'التمويل', contact: 'اتصل بنا' },
    englishSite: 'الموقع بالإنجليزية',
    skip: 'انتقل إلى المحتوى',
    hero: {
      eyebrow: 'الطاقة والاستثمار والابتكار، انطلاقًا من نيجيريا',
      h1: 'تسريع استدامة الطاقة والابتكار والاستثمار فيها من أجل تنمية عالمية.',
      lede: 'تأسس مركز CEII عام 2022 ومقره أبوجا، وهو مركز عالمي للطاقة: منظمة استشارية متعددة التخصصات لتيسير الاستثمار، تُعنى بأمن الطاقة وتحوّلها والتنمية المستدامة في أنحاء العالم.',
      ctaData: 'افتح منصة بيانات الطاقة', ctaContact: 'تواصل مع المركز',
    },
    live: { title: 'اليوم على المنصة', brent: 'خام برنت', perBarrel: 'للبرميل', naira: 'النايرا', perDollar: 'مقابل الدولار الأمريكي', economies: '217', economiesLabel: 'اقتصادًا لها ملف طاقة', source: 'المصادر: إدارة معلومات الطاقة الأمريكية، ExchangeRate-API. تُحدَّث باستمرار.' },
    about: { h: 'عن المركز', body: 'يعمل مركز CEII مع الحكومات والمستثمرين والقطاع الصناعي من أجل نمو مستدام للطاقة واستثمار مسؤول وإمدادات آمنة. نجمع المختصين في القطاع والباحثين وصانعي السياسات، ونصمم الأطر التي تربط رأس المال الدولي بالسياسات الحكومية والبنية التحتية المحلية للطاقة.', commitment: 'نلتزم بدفع النمو المستدام في قطاع الطاقة، وتعزيز الاستثمار المسؤول، وضمان إمدادات طاقة آمنة وموثوقة للأجيال القادمة.' },
    work: {
      h: 'مجالات عملنا', lede: 'ستة مجالات، من تقديم المشورة للحكومات إلى البحث المفتوح.',
      items: {
        'investment-advisory': { title: 'الاستشارات في استثمارات الطاقة', text: 'أطر الحوكمة والاستثمار للحكومات الوطنية وحكومات الولايات، ومنها ولاية النيجر في نيجيريا وليبيريا.' },
        'sovereign-funds': { title: 'تطوير الصناديق السيادية', text: 'تصميم أدوات سيادية وأدوات للتمويل المختلط، مثل صندوق نيجيريا المقترح للتحول في مجال الطاقة.' },
        'transition-strategy': { title: 'استراتيجية تحوّل الطاقة', text: 'خرائط طريق وطنية لإزالة الكربون وتخطيط التحول.' },
        policy: { title: 'المناصرة في السياسات', text: 'تقديم المشورة للحكومات بشأن سياسات الطاقة وإصلاح الأطر التنظيمية.' },
        'human-capital': { title: 'تنمية رأس المال البشري', text: 'برامج تدريبية وأطر تعليمية وبناء القدرات.' },
        research: { title: 'الأبحاث والمنشورات', text: 'تحليل أسواق الطاقة وبيانات مفتوحة عن 217 اقتصادًا عبر منصة CEII لبيانات الطاقة.' },
      },
    },
    initiatives: {
      h: 'المبادرات', lede: 'برامج صممها المركز بالتعاون مع الحكومات.',
      items: {
        netfund: { title: 'صندوق نيجيريا للتحول في مجال الطاقة (NETFUND)', text: 'جذب الاستثمار الأجنبي المباشر إلى قطاع الطاقة في نيجيريا.', place: 'نيجيريا' },
        'new-niger': { title: 'إطار الحوكمة والاستثمار «النيجر الجديدة»', text: 'إطار استثمار سيادي لولاية النيجر.', place: 'ولاية النيجر' },
        'new-liberia': { title: 'إطار الحوكمة والاستثمار «ليبيريا الجديدة» (NLGIF)', text: 'خريطة طريق استراتيجية لجمهورية ليبيريا.', place: 'ليبيريا' },
        decarbonisation: { title: 'البرنامج الوطني لإزالة الكربون', text: 'إعداد خريطة الطريق لجهود نيجيريا في إزالة الكربون.', place: 'نيجيريا' },
      },
    },
    leadership: { h: 'القيادة', role: 'المؤسس ورئيس مجلس الإدارة', bio: 'غريما سليمان من أبرز قادة قطاع الطاقة في أفريقيا، وهو مؤسس مركز الاستثمار والابتكار في مجال الطاقة ورئيس مجلس إدارته. يصمم أطرًا رفيعة المستوى تربط رأس المال الدولي بسياسات الدول والبنية التحتية المحلية للطاقة في أفريقيا جنوب الصحراء.', quote: 'نعمل على تهيئة بيئة مواتية للابتكار والاستثمار وتبادل المعرفة، بما يسهم إسهامًا كبيرًا في نمو قطاع الطاقة وتطوره.' },
    data: { h: 'بيانات طاقة مفتوحة', body: 'تنشر منصة CEII لبيانات الطاقة مجانًا أسعار النفط والغاز والكهرباء وأسعار الصرف وملفات الطاقة لـ217 اقتصادًا، مع ذكر المصدر والتاريخ لكل رقم.', terminal: 'منصة بيانات الطاقة', countries: 'ملفات الدول', api: 'واجهة البيانات المفتوحة', news: 'غرفة الأخبار', note: 'تُنشر أبحاثنا وبياناتنا وأخبارنا باللغة الإنجليزية.' },
    finance: { h: 'تمويل التنمية', body: 'يتتبع موقعنا المخصص للتمويل، بشكل مباشر، مشروعات الطاقة التي يمولها البنك الدولي في كل دولة، ويعرّف بالمؤسسات التي تموّل الطاقة، ويشرح كيفية تمويل مشروعات الطاقة.', cta: 'زيارة CEII Energy Finance' },
    contact: { h: 'اتصل بنا', hq: 'المقر الرئيسي', lagos: 'مكتب لاغوس', email: 'البريد الإلكتروني', phone: 'الهاتف', cta: 'راسل المركز', note: 'يمكنكم مراسلتنا بالعربية، ونرد بلغة رسالتكم كلما أمكن ذلك.' },
    footer: { rights: 'جميع الحقوق محفوظة.', legal: 'معلومات قانونية', privacy: 'الخصوصية', terms: 'شروط الاستخدام', languages: 'اللغات' },
  },
}
