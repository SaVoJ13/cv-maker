/** Мова інтерфейсу: польська, англійська, іспанська, італійська, німецька, російська, українська (код uk). Список і назви — у `domain/lang.ts`. */
export type UiLang = 'pl' | 'uk' | 'en' | 'es' | 'it' | 'de' | 'ru';
/** Мова тексту самого документа CV (без української: документ іде роботодавцю в ЄС). */
export type DocLang = 'pl' | 'en' | 'es' | 'it' | 'de' | 'ru';
export type TemplateId =
  | 'classic'
  | 'modern'
  | 'minimal'
  | 'executive'
  | 'creative'
  | 'technical'
  | 'ats'
  | 'panel'
  | 'elegant'
  | 'bold'
  | 'industrial'
  | 'nordic'
  | 'driver'
  | 'trades'
  | 'student';
export type AccentId =
  | 'navy'
  | 'azure'
  | 'graphite'
  | 'emerald'
  | 'burgundy'
  | 'crimson'
  | 'indigo'
  | 'plum'
  | 'forest'
  | 'amber'
  | 'brown'
  | 'rose';
export type DensityId = 'compact' | 'normal' | 'airy';
/** Рівень доступу: безкоштовно чи PRO. */
export type Tier = 'free' | 'pro';
/** Галузі для шаблонів і готових фраз. */
export type IndustryId =
  | 'logistics'
  | 'drivers'
  | 'construction'
  | 'production_cnc'
  | 'it'
  | 'office'
  | 'retail_food'
  | 'students';
/** Форма фото. Для старих CV за замовчуванням circle, як було до цього. */
export type PhotoShape = 'square' | 'rounded' | 'circle';
/** Клаузула про згоду: для цієї рекрутації, також для майбутніх, або без клаузули (`none`, Спринт 7). */
export type RodoMode = 'current' | 'future' | 'none';
export type LangLevel = 'native' | 'C2' | 'C1' | 'B2' | 'B1' | 'A2' | 'A1';

export interface Basics {
  name: string;
  title: string;
  email: string;
  phone: string;
  city: string;
  link: string;
  /** Dobrowolne dane dodatkowe */
  address: string;
  birthDate: string;
  birthPlace: string;
  /** Prawo jazdy, np. „B, C" */
  license: string;
  /** Zdjęcie jako data URL (JPEG). Pusty napis = brak zdjęcia. */
  photo: string;
  /** Kadr: położenie 0–100 w poziomie i w pionie, przybliżenie 1–3, rozmiar ramki 70–125 % */
  photoX: number;
  photoY: number;
  photoZoom: number;
  photoSize: number;
  photoShape: PhotoShape;
}

export interface Experience {
  id: string;
  role: string;
  company: string;
  city: string;
  /** MM.RRRR */
  from: string;
  /** MM.RRRR; ignorowane, gdy current === true */
  to: string;
  current: boolean;
  /** Jedna linia = jeden punkt */
  bullets: string;
}

export interface Education {
  id: string;
  school: string;
  degree: string;
  field: string;
  from: string;
  to: string;
}

export interface LanguageSkill {
  id: string;
  name: string;
  level: LangLevel;
}

/** Додаткові дані для галузевих шаблонів (Спринт 3). Усе необов'язкове. */
export interface CvExtras {
  driver?: {
    categories: string[];
    code95: boolean;
    tachograph: boolean;
    adr: boolean;
    udt: boolean;
    fleet: string;
    routes: ('PL' | 'UE')[];
  };
  tech?: {
    sep: string;
    welding: string[];
    cnc: string;
    drawings: boolean;
    bhp: boolean;
    certs: string[];
  };
  qr?: { enabled: boolean; url: string; label: string };
}

export interface CvData {
  basics: Basics;
  summary: string;
  experience: Experience[];
  education: Education[];
  /** Po przecinku */
  skillsHard: string;
  skillsSoft: string;
  languages: LanguageSkill[];
  interests: string;
  /** Курси й тренінги (шаблон Student, Спринт 3b). Необов'язкове, у редакторі з'явиться разом із шаблоном. */
  courses: string;
  extras: CvExtras;
}

export interface Cv {
  id: string;
  /** Nazwa wersji widoczna na pulpicie */
  name: string;
  updated: number;
  /** Język dokumentu (nie interfejsu) */
  lang: DocLang;
  tpl: TemplateId;
  accent: AccentId;
  density: DensityId;
  rodo: RodoMode;
  /** Stanowisko wpisane w klauzuli RODO */
  rodoTarget: string;
  /** Автопідгонка під одну сторінку (PRO, Спринт 3) */
  autoFit: boolean;
  example: boolean;
  data: CvData;
}
