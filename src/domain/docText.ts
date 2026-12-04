import type { Cv, DocLang } from './types';

/** Teksty, które trafiają do samego dokumentu CV (nie do interfejsu). */
export interface DocStrings {
  summary: string;
  exp: string;
  edu: string;
  skills: string;
  hard: string;
  soft: string;
  lang: string;
  interests: string;
  present: string;
  native: string;
  personal: string;
  address: string;
  phone: string;
  email: string;
  link: string;
  birthDate: string;
  birthPlace: string;
  license: string;
}

export const DOC: Record<DocLang, DocStrings> = {
  pl: {
    summary: 'Podsumowanie zawodowe',
    exp: 'Doświadczenie zawodowe',
    edu: 'Wykształcenie',
    skills: 'Umiejętności',
    hard: 'Twarde',
    soft: 'Miękkie',
    lang: 'Języki',
    interests: 'Zainteresowania',
    present: 'obecnie',
    native: 'ojczysty',
    personal: 'Dane osobowe',
    address: 'Adres',
    phone: 'Telefon',
    email: 'E-mail',
    link: 'Strona',
    birthDate: 'Data urodzenia',
    birthPlace: 'Miejsce urodzenia',
    license: 'Prawo jazdy',
  },
  en: {
    summary: 'Professional summary',
    exp: 'Work experience',
    edu: 'Education',
    skills: 'Skills',
    hard: 'Hard skills',
    soft: 'Soft skills',
    lang: 'Languages',
    interests: 'Interests',
    present: 'present',
    native: 'native',
    personal: 'Personal details',
    address: 'Address',
    phone: 'Phone',
    email: 'Email',
    link: 'Website',
    birthDate: 'Date of birth',
    birthPlace: 'Place of birth',
    license: 'Driving licence',
  },
  es: {
    summary: 'Perfil profesional',
    exp: 'Experiencia profesional',
    edu: 'Formación',
    skills: 'Competencias',
    hard: 'Competencias técnicas',
    soft: 'Competencias personales',
    lang: 'Idiomas',
    interests: 'Intereses',
    present: 'actualidad',
    native: 'nativo',
    personal: 'Datos personales',
    address: 'Dirección',
    phone: 'Teléfono',
    email: 'Correo electrónico',
    link: 'Sitio web',
    birthDate: 'Fecha de nacimiento',
    birthPlace: 'Lugar de nacimiento',
    license: 'Permiso de conducir',
  },
  it: {
    summary: 'Profilo professionale',
    exp: 'Esperienza professionale',
    edu: 'Istruzione e formazione',
    skills: 'Competenze',
    hard: 'Competenze tecniche',
    soft: 'Competenze trasversali',
    lang: 'Lingue',
    interests: 'Interessi',
    present: 'oggi',
    native: 'madrelingua',
    personal: 'Dati personali',
    address: 'Indirizzo',
    phone: 'Telefono',
    email: 'E-mail',
    link: 'Sito web',
    birthDate: 'Data di nascita',
    birthPlace: 'Luogo di nascita',
    license: 'Patente di guida',
  },
  de: {
    summary: 'Profil',
    exp: 'Berufserfahrung',
    edu: 'Ausbildung',
    skills: 'Kenntnisse',
    hard: 'Fachkenntnisse',
    soft: 'Soft Skills',
    lang: 'Sprachen',
    interests: 'Interessen',
    present: 'heute',
    native: 'Muttersprache',
    personal: 'Persönliche Daten',
    address: 'Adresse',
    phone: 'Telefon',
    email: 'E-Mail',
    link: 'Website',
    birthDate: 'Geburtsdatum',
    birthPlace: 'Geburtsort',
    license: 'Führerschein',
  },
  ru: {
    summary: 'Профессиональный профиль',
    exp: 'Опыт работы',
    edu: 'Образование',
    skills: 'Навыки',
    hard: 'Профессиональные навыки',
    soft: 'Личные качества',
    lang: 'Языки',
    interests: 'Интересы',
    present: 'настоящее время',
    native: 'родной',
    personal: 'Личные данные',
    address: 'Адрес',
    phone: 'Телефон',
    email: 'Эл. почта',
    link: 'Сайт',
    birthDate: 'Дата рождения',
    birthPlace: 'Место рождения',
    license: 'Водительские права',
  },
};

type RodoCv = Pick<Cv, 'lang' | 'rodo' | 'rodoTarget'>;

/**
 * Шматки клаузули для однієї мови. Клаузула складається з: згода на обробку {data} з метою рекрутації на {where}
 * з посиланням на ст. 6 ч. 1 п. a GDPR (у кожній мові своя назва регламенту: RODO, GDPR, RGPD, DSGVO),
 * плюс речення про майбутні рекрутації для варіанта «future».
 */
interface RodoParts {
  target: (t: string) => string;
  anyPosition: string;
  data: string;
  dataWithImage: string;
  main: (data: string, where: string) => string;
  future: string;
}

const RODO: Record<DocLang, RodoParts> = {
  pl: {
    target: (t) => `stanowisko ${t}`,
    anyPosition: 'aplikowane przeze mnie stanowisko',
    data: 'moich danych osobowych',
    dataWithImage: 'moich danych osobowych (w tym wizerunku)',
    main: (data, where) =>
      `Wyrażam zgodę na przetwarzanie ${data} w celu prowadzenia rekrutacji na ${where}, ` +
      'zgodnie z art. 6 ust. 1 lit. a Rozporządzenia Parlamentu Europejskiego i Rady (UE) 2016/679 (RODO).',
    future: 'Wyrażam również zgodę na przetwarzanie moich danych osobowych dla potrzeb przyszłych rekrutacji.',
  },
  en: {
    target: (t) => `the position of ${t}`,
    anyPosition: 'the position I am applying for',
    data: 'my personal data',
    dataWithImage: 'my personal data (including my image)',
    main: (data, where) =>
      `I consent to the processing of ${data} for the purpose of the recruitment process for ${where}, ` +
      'in accordance with Article 6(1)(a) of Regulation (EU) 2016/679 (GDPR).',
    future: 'I also consent to the processing of my personal data for the purposes of future recruitment processes.',
  },
  es: {
    target: (t) => `el puesto de ${t}`,
    anyPosition: 'el puesto al que me presento',
    data: 'mis datos personales',
    dataWithImage: 'mis datos personales (incluida mi imagen)',
    main: (data, where) =>
      `Doy mi consentimiento para el tratamiento de ${data} con el fin de participar en el proceso de selección para ${where}, ` +
      'de conformidad con el artículo 6.1.a) del Reglamento (UE) 2016/679 (RGPD).',
    future: 'Asimismo, doy mi consentimiento para el tratamiento de mis datos personales en futuros procesos de selección.',
  },
  it: {
    target: (t) => `la posizione di ${t}`,
    anyPosition: 'la posizione per cui mi candido',
    data: 'dei miei dati personali',
    dataWithImage: 'dei miei dati personali (inclusa la mia immagine)',
    main: (data, where) =>
      `Autorizzo il trattamento ${data} ai fini della selezione per ${where}, ` +
      'ai sensi dell’art. 6, par. 1, lett. a) del Regolamento (UE) 2016/679 (GDPR) e del D.Lgs. 196/2003.',
    future: 'Autorizzo inoltre il trattamento dei miei dati personali per future selezioni.',
  },
  de: {
    target: (t) => `die Position ${t}`,
    anyPosition: 'die angestrebte Position',
    data: 'meine personenbezogenen Daten',
    dataWithImage: 'meine personenbezogenen Daten (einschließlich meines Fotos)',
    main: (data, where) =>
      `Ich willige ein, dass ${data} zum Zweck des Bewerbungsverfahrens für ${where} ` +
      'gemäß Art. 6 Abs. 1 lit. a der Verordnung (EU) 2016/679 (DSGVO) verarbeitet werden.',
    future: 'Ich willige außerdem ein, dass meine personenbezogenen Daten für künftige Bewerbungsverfahren verarbeitet werden.',
  },
  ru: {
    target: (t) => `должность ${t}`,
    anyPosition: 'должность, на которую я претендую',
    data: 'моих персональных данных',
    dataWithImage: 'моих персональных данных (включая моё изображение)',
    main: (data, where) =>
      'В соответствии со ст. 6(1)(a) Регламента (ЕС) 2016/679 (GDPR) ' +
      `я даю согласие на обработку ${data} в целях проведения отбора на ${where}.`,
    future: 'Я также даю согласие на обработку моих персональных данных для будущих процессов отбора.',
  },
};

/**
 * Klauzula zgody na przetwarzanie danych w rekrutacji (art. 6 ust. 1 lit. a RODO), мовою документа.
 * Wariant „future" dopisuje zgodę na przyszłe rekrutacje; wariant „none" — без клаузули (порожній рядок).
 * Gdy w dokumencie jest zdjęcie (`withPhoto`), klauzula wymienia też wizerunek.
 * Tekst ma charakter wzoru; jego zgodność z wymaganiami konkretnego pracodawcy
 * powinien potwierdzić prawnik lub inspektor ochrony danych. Тексти es/it/de/ru потребують вичитки носієм
 * (docs/translation-review.md).
 */
export function rodoText(cv: RodoCv, withPhoto = false): string {
  if (cv.rodo === 'none') return '';
  const R = RODO[cv.lang];
  const target = cv.rodoTarget.trim();
  let s = R.main(withPhoto ? R.dataWithImage : R.data, target ? R.target(target) : R.anyPosition);
  if (cv.rodo === 'future') s += ` ${R.future}`;
  return s;
}

/**
 * Тексти блоків із додаткових даних (extras, courses) у самому документі CV. Шаблони «Kierowca», «Fachowiec» і «Student»
 * друкують рядки «підпис: значення» або текст через « · »; підписи одні для прев'ю й PDF.
 */
export interface ExtrasDocStrings {
  /** Заголовки блоків у документі */
  driverTitle: string;
  techTitle: string;
  coursesTitle: string;
  /** Kierowca: підписи рядків */
  licCategories: string;
  permits: string;
  fleet: string;
  routes: string;
  /** Kierowca: пункти в рядку «permits» (друкуються лише позначені) */
  code95: string;
  driverCard: string;
  adr: string;
  udt: string;
  /** Kierowca: значення в рядку «routes» */
  routePL: string;
  routeEU: string;
  /** Fachowiec: підписи рядків */
  sep: string;
  welding: string;
  cnc: string;
  alsoTech: string;
  certs: string;
  /** Fachowiec: пункти в рядку «alsoTech» (друкуються лише позначені) */
  drawings: string;
  bhp: string;
}

export const EXTRAS_DOC: Record<DocLang, ExtrasDocStrings> = {
  pl: {
    driverTitle: 'Uprawnienia i kwalifikacje',
    techTitle: 'Uprawnienia i certyfikaty',
    coursesTitle: 'Kursy i projekty',
    licCategories: 'Kategorie prawa jazdy',
    permits: 'Dokumenty zawodowe',
    fleet: 'Pojazdy',
    routes: 'Trasy',
    code95: 'Kod 95',
    driverCard: 'Karta kierowcy (tachograf)',
    adr: 'ADR',
    udt: 'UDT',
    routePL: 'Polska',
    routeEU: 'UE',
    sep: 'Uprawnienia SEP',
    welding: 'Spawanie',
    cnc: 'CNC',
    alsoTech: 'Dodatkowo',
    certs: 'Certyfikaty',
    drawings: 'Czytanie rysunku technicznego',
    bhp: 'BHP',
  },
  en: {
    driverTitle: 'Licences & qualifications',
    techTitle: 'Qualifications & certificates',
    coursesTitle: 'Courses & projects',
    licCategories: 'Licence categories',
    permits: 'Professional documents',
    fleet: 'Vehicles',
    routes: 'Routes',
    code95: 'Code 95 (CPC)',
    driverCard: 'Driver card (tachograph)',
    adr: 'ADR',
    udt: 'UDT',
    routePL: 'Poland',
    routeEU: 'EU',
    sep: 'SEP qualifications',
    welding: 'Welding',
    cnc: 'CNC',
    alsoTech: 'Other skills',
    certs: 'Certificates',
    drawings: 'Reading technical drawings',
    bhp: 'Health & safety (BHP)',
  },
  es: {
    driverTitle: 'Permisos y cualificaciones',
    techTitle: 'Cualificaciones y certificados',
    coursesTitle: 'Cursos y proyectos',
    licCategories: 'Categorías del permiso',
    permits: 'Documentos profesionales',
    fleet: 'Vehículos',
    routes: 'Rutas',
    code95: 'CAP (código 95)',
    driverCard: 'Tarjeta de conductor (tacógrafo)',
    adr: 'ADR',
    udt: 'UDT',
    routePL: 'Polonia',
    routeEU: 'UE',
    sep: 'Cualificaciones SEP',
    welding: 'Soldadura',
    cnc: 'CNC',
    alsoTech: 'Otras competencias',
    certs: 'Certificados',
    drawings: 'Lectura de planos técnicos',
    bhp: 'Prevención de riesgos laborales (BHP)',
  },
  it: {
    driverTitle: 'Patenti e qualifiche',
    techTitle: 'Qualifiche e certificazioni',
    coursesTitle: 'Corsi e progetti',
    licCategories: 'Categorie della patente',
    permits: 'Documenti professionali',
    fleet: 'Veicoli',
    routes: 'Tratte',
    code95: 'CQC (codice 95)',
    driverCard: 'Carta del conducente (tachigrafo)',
    adr: 'ADR',
    udt: 'UDT',
    routePL: 'Polonia',
    routeEU: 'UE',
    sep: 'Abilitazioni SEP',
    welding: 'Saldatura',
    cnc: 'CNC',
    alsoTech: 'Altre competenze',
    certs: 'Certificazioni',
    drawings: 'Lettura del disegno tecnico',
    bhp: 'Sicurezza sul lavoro (BHP)',
  },
  de: {
    driverTitle: 'Führerscheine und Qualifikationen',
    techTitle: 'Qualifikationen und Zertifikate',
    coursesTitle: 'Kurse und Projekte',
    licCategories: 'Führerscheinklassen',
    permits: 'Berufliche Nachweise',
    fleet: 'Fahrzeuge',
    routes: 'Einsatzgebiet',
    code95: 'Schlüsselzahl 95 (BKrFQG)',
    driverCard: 'Fahrerkarte (Tachograf)',
    adr: 'ADR',
    udt: 'UDT',
    routePL: 'Polen',
    routeEU: 'EU',
    sep: 'SEP-Qualifikationen',
    welding: 'Schweißen',
    cnc: 'CNC',
    alsoTech: 'Weitere Kenntnisse',
    certs: 'Zertifikate',
    drawings: 'Lesen technischer Zeichnungen',
    bhp: 'Arbeitsschutz (BHP)',
  },
  ru: {
    driverTitle: 'Права и квалификация',
    techTitle: 'Квалификация и сертификаты',
    coursesTitle: 'Курсы и проекты',
    licCategories: 'Категории прав',
    permits: 'Профессиональные документы',
    fleet: 'Транспорт',
    routes: 'Маршруты',
    code95: 'Код 95',
    driverCard: 'Карта водителя (тахограф)',
    adr: 'ADR',
    udt: 'UDT',
    routePL: 'Польша',
    routeEU: 'ЕС',
    sep: 'Допуски SEP',
    welding: 'Сварка',
    cnc: 'ЧПУ (CNC)',
    alsoTech: 'Дополнительно',
    certs: 'Сертификаты',
    drawings: 'Чтение технических чертежей',
    bhp: 'Охрана труда (BHP)',
  },
};
