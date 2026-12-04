/**
 * Фікстури аудиту PDF. Тексти беруться з прикладу CV відповідною мовою (sampleData.ts), тож
 * заголовки й дані йдуть мовою документа. Усі дані вигадані.
 */
import { blankCv, sampleCv, list, lines, filledLanguages, filledExperience, filledEducation, dateRange, mainHas, documentClause } from '../../src/domain/cvOps.ts';
import { extrasView } from '../../src/domain/extrasView.ts';
import { printable } from '../../src/domain/glyphs.ts';
import { DOC } from '../../src/domain/docText.ts';
import { SIDEBAR } from '../../src/domain/templates.ts';
import type { Cv, DocLang, TemplateId } from '../../src/domain/types.ts';

export type FixtureId = 'minimal' | 'medium' | 'large' | 'long' | 'special' | 'emoji';

let n = 0;
const id = () => `fx${++n}`;

function withExtras(cv: Cv): Cv {
  cv.data.extras = {
    driver: { categories: ['B', 'C', 'CE'], code95: true, tachograph: true, adr: true, udt: false, fleet: 'MAN TGX 18.510', routes: ['PL', 'UE'] },
    tech: { sep: 'E1 1 kV', welding: ['MIG', 'TIG'], cnc: 'Fanuc', drawings: true, bhp: true, certs: ['UDT'] },
  };
  cv.data.courses = 'Excel 2.0\nScrum PSM I';
  return cv;
}

/** Повторює перше місце роботи прикладу k разів з різними назвами посад. */
function moreExperience(cv: Cv, k: number, extraBullets = 0): void {
  const base = cv.data.experience[0]!;
  const bullets = lines(base.bullets);
  cv.data.experience = Array.from({ length: k }, (_, i) => ({
    ...base,
    id: id(),
    role: `${base.role} ${i + 1}`,
    company: `${base.company} ${String.fromCharCode(65 + i)}`,
    from: `0${(i % 9) + 1}.20${10 + i}`,
    to: `0${(i % 9) + 1}.20${11 + i}`,
    current: false,
    bullets: [...bullets, ...bullets.slice(0, extraBullets).map((b, j) => `${b} (${j + 2})`)].join('\n'),
  }));
}

export function fixture(f: FixtureId, lang: DocLang, tpl: TemplateId): Cv {
  let cv: Cv;
  switch (f) {
    case 'minimal': {
      // лише ім'я; решта полів порожні (порожні записи досвіду/освіти/мов теж лишаються порожніми)
      cv = blankCv(lang);
      cv.data.basics.name = 'Anna Nowak';
      cv.data.experience = [{ id: id(), role: '', company: '', city: '', from: '', to: '', current: false, bullets: '' }];
      cv.data.education = [{ id: id(), school: '', degree: '', field: '', from: '', to: '' }];
      cv.data.languages = [{ id: id(), name: '', level: 'B2' }];
      break;
    }
    case 'medium':
      cv = withExtras(sampleCv(lang));
      cv.rodo = 'future';
      moreExperience(cv, 5);
      break;
    case 'large':
      cv = withExtras(sampleCv(lang));
      cv.rodo = 'future';
      moreExperience(cv, 10, 2);
      break;
    case 'long': {
      cv = sampleCv(lang);
      cv.rodo = 'current';
      const b = cv.data.basics;
      b.name = 'Maximilian-Alexander Bartholomew Konstantynopolitańczykiewicz-Wolfeschlegel';
      b.title = 'Senior Principal Full-Stack Software Engineering Team Lead and Solutions Architect for Cloud Platforms';
      b.email = 'maximilian.alexander.bartholomew.konstantynopolitanczykiewicz@example.com';
      b.link = 'https://www.example.com/portfolio/projects/2024/very-long-path-segment/another-very-long-path-segment?ref=cv';
      cv.data.experience[0]!.company = 'Przedsiębiorstwo Produkcyjno-Handlowo-Usługowe Międzynarodowe Konsorcjum Technologiczne Sp. z o.o. Sp.k.';
      cv.data.summary = `${cv.data.summary} ${'Supercalifragilisticexpialidocious'.repeat(2)}Antidisestablishmentarianism1234`;
      break;
    }
    case 'special': {
      cv = sampleCv(lang);
      cv.rodo = 'current';
      cv.data.basics.name = 'Żaneta Gęślą-Müller Ñúñez';
      cv.data.basics.city = 'Łódź';
      cv.data.summary = [
        'PL: ąćęłńóśźż ĄĆĘŁŃÓŚŹŻ.',
        'DE: äöüß ÄÖÜ.',
        'ES: áéíóúñü ¿Qué? ¡Sí!',
        'IT: àèéìòù.',
        'RU: ёыэъ ЁЫЭЪ.',
        'UK: їєіґ ЇЄІҐ.',
        'Лапки: „cytat” “quote” «цитата» ’apostrof’. Тире: 2020–2024 — так.',
        'Ціна: 100 € № 5.',
      ].join(' ');
      cv.data.interests = 'Šachy, Fußball, Ёлки';
      break;
    }
    case 'emoji':
      cv = sampleCv(lang);
      cv.data.interests = 'Bieganie 🏃, Fotografia 📷, Kawa ☕';
      break;
  }
  cv.tpl = tpl;
  cv.lang = lang;
  return cv;
}

/** Що має бути в тексті PDF «символ у символ» (у шапці деякі шаблони друкують ім'я/посаду великими літерами). */
export interface Expect {
  what: string;
  text: string;
  /** можна великими літерами */
  upperOk?: boolean;
}

export function expectedTexts(cv: Cv): Expect[] {
  const d = cv.data;
  const b = d.basics;
  const L = DOC[cv.lang];
  const has = mainHas(cv.tpl);
  const side = Boolean(SIDEBAR[cv.tpl]);
  const out: Expect[] = [];
  // з 1.0.5 символи поза шрифтом (емодзі) не друкуються: очікуємо текст після printable (PDF-04)
  const add = (what: string, text: string, upperOk = false) => {
    const t = printable(text).trim();
    if (t) out.push({ what, text: t, upperOk });
  };
  add('ім\'я', b.name, true);
  add('посада', b.title, true);
  for (const v of [b.email, b.phone, b.link]) add('контакт', v);
  if (d.summary.trim()) {
    add('підсумок', d.summary);
    add('заголовок «підсумок»', L.summary, true);
  }
  const exp = filledExperience(d);
  if (exp.length) add('заголовок «досвід»', L.exp, true);
  for (const e of exp) {
    add('посада в досвіді', e.role);
    add('компанія', [e.company, e.city].filter(Boolean).join(', '));
    add('дати', dateRange(e, L));
    for (const x of lines(e.bullets)) add('пункт досвіду', x);
  }
  const edu = filledEducation(d);
  if (edu.length) add('заголовок «освіта»', L.edu, true);
  for (const e of edu) add('школа', e.school);
  const skills = [...list(d.skillsHard), ...list(d.skillsSoft)];
  if (skills.length) add('заголовок «навички»', L.skills, true);
  for (const s of skills) add('навичка', s);
  const langs = filledLanguages(d);
  if (langs.length) add('заголовок «мови»', L.lang, true);
  for (const l of langs) add('мова', l.name);
  if (has.interests || side) for (const i of list(d.interests)) add('інтерес', i);
  add('клаузула', documentClause(cv));
  return out;
}

/** Порядок заголовків розділів основної колонки, як їх додає buildPdfDocument. */
export function expectedHeadings(cv: Cv): string[] {
  const d = cv.data;
  const L = DOC[cv.lang];
  const has = mainHas(cv.tpl);
  const ex = extrasView(cv);
  const out: string[] = [];
  if (d.summary.trim()) out.push(L.summary);
  for (const blk of [ex.driver, ex.tech]) if (blk) out.push(blk.title);
  const exp = filledExperience(d).length ? [L.exp] : [];
  const edu = filledEducation(d).length ? [L.edu] : [];
  if (cv.tpl === 'student') out.push(...edu, ...(ex.courses ? [ex.courses.title] : []), ...exp);
  else out.push(...exp, ...edu);
  if (has.skills && (list(d.skillsHard).length || list(d.skillsSoft).length)) out.push(L.skills);
  if (has.langs && filledLanguages(d).length) out.push(L.lang);
  if (has.interests && d.interests.trim()) out.push(L.interests);
  return out;
}
