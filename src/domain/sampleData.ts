import type { DocLang, LangLevel } from './types';

/**
 * Тексти прикладу CV для кожної мови документа. Усі дані вигадані: імена, фірми й номери телефонів
 * нікому не належать (домен example.com зарезервований для прикладів).
 * Структура однакова для всіх мов, тож прев'ю шаблонів виглядає однаково незалежно від мови.
 */
export interface SampleText {
  /** Назва версії на головній сторінці */
  cvName: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  link: string;
  summary: string;
  exp1: { company: string; city: string; bullets: string[] };
  exp2: { company: string; city: string; bullets: string[] };
  edu: { school: string; degree: string; field: string };
  skillsSoft: string;
  languages: [string, LangLevel][];
  interests: string;
  courses: string;
  fleet: string;
  sep: string;
  cert: string;
}

export const SAMPLE_TEXT: Record<DocLang, SampleText> = {
  pl: {
    cvName: 'Frontend Developer – przykład',
    name: 'Anna Kowalska',
    email: 'anna.kowalska@example.com',
    phone: '+48 600 100 200',
    city: 'Warszawa',
    link: 'linkedin.com/in/anna-kowalska-example',
    summary:
      'Frontend Developer z 4-letnim doświadczeniem w budowie aplikacji w React i TypeScript dla e-commerce i fintechu. Skracam czas ładowania stron i upraszczam proces zakupowy, co przekłada się na wzrost konwersji. Szukam zespołu, w którym mogę rozwijać design system i dbać o dostępność.',
    exp1: {
      company: 'Nova Commerce Sp. z o.o.',
      city: 'Warszawa',
      bullets: [
        'Przepisanie koszyka i procesu płatności na React i TypeScript, co zwiększyło konwersję o 12%',
        'Skrócenie czasu ładowania strony głównej z 4,1 s do 1,8 s dzięki code splittingowi i optymalizacji obrazów',
        'Wdrożenie biblioteki komponentów używanej przez 5 zespołów produktowych',
        'Prowadzenie code review i mentoring 2 młodszych programistów',
      ],
    },
    exp2: {
      company: 'Pixelhaus Studio',
      city: 'Kraków',
      bullets: [
        'Realizacja 14 serwisów internetowych dla klientów z sektora MŚP w HTML, SCSS i JavaScript',
        'Integracja REST API oraz płatności online',
        'Poprawa dostępności serwisów do poziomu WCAG 2.1 AA',
      ],
    },
    edu: { school: 'Politechnika Warszawska', degree: 'Inżynier', field: 'Informatyka' },
    skillsSoft: 'Komunikacja w zespole, Rozwiązywanie problemów, Zarządzanie czasem, Mentoring',
    languages: [
      ['Polski', 'native'],
      ['Angielski', 'C1'],
      ['Niemiecki', 'A2'],
    ],
    interests: 'Bieganie, fotografia, wolontariat w fundacji uczącej programowania dzieci',
    courses: 'Kurs Excel (poziom średniozaawansowany)\nProjekt zaliczeniowy: sklep internetowy w React',
    fleet: 'Ciągnik siodłowy z naczepą',
    sep: 'E do 1 kV',
    cert: 'Operator suwnic',
  },
  en: {
    cvName: 'Frontend Developer – example',
    name: 'Emma Clarke',
    email: 'emma.clarke@example.com',
    phone: '+44 7700 900123',
    city: 'London',
    link: 'linkedin.com/in/emma-clarke-example',
    summary:
      'Frontend Developer with 4 years of experience building React and TypeScript applications for e-commerce and fintech. I cut page load times and simplify checkout flows, which drives higher conversion. Looking for a team where I can grow a design system and champion accessibility.',
    exp1: {
      company: 'Nova Commerce Ltd',
      city: 'London',
      bullets: [
        'Rebuilt the basket and checkout in React and TypeScript, increasing conversion by 12%',
        'Reduced home page load time from 4.1 s to 1.8 s through code splitting and image optimisation',
        'Introduced a component library used by 5 product teams',
        'Led code reviews and mentored 2 junior developers',
      ],
    },
    exp2: {
      company: 'Pixelhaus Studio',
      city: 'Manchester',
      bullets: [
        'Delivered 14 websites for small and medium-sized businesses in HTML, SCSS and JavaScript',
        'Integrated REST APIs and online payments',
        'Improved website accessibility to WCAG 2.1 AA',
      ],
    },
    edu: { school: 'University of Leeds', degree: 'BSc', field: 'Computer Science' },
    skillsSoft: 'Teamwork, Problem solving, Time management, Mentoring',
    languages: [
      ['English', 'native'],
      ['Spanish', 'B2'],
      ['German', 'A2'],
    ],
    interests: 'Running, photography, volunteering at a charity that teaches children to code',
    courses: 'Excel course (intermediate)\nFinal project: online shop in React',
    fleet: 'Tractor unit with semi-trailer',
    sep: 'Electrical up to 1 kV',
    cert: 'Overhead crane operator',
  },
  es: {
    cvName: 'Frontend Developer – ejemplo',
    name: 'Lucía Fernández',
    email: 'lucia.fernandez@example.com',
    phone: '+34 600 100 200',
    city: 'Madrid',
    link: 'linkedin.com/in/lucia-fernandez-example',
    summary:
      'Frontend Developer con 4 años de experiencia en el desarrollo de aplicaciones con React y TypeScript para comercio electrónico y fintech. Reduzco los tiempos de carga y simplifico el proceso de compra, lo que se traduce en más conversiones. Busco un equipo en el que pueda impulsar el design system y cuidar la accesibilidad.',
    exp1: {
      company: 'Nova Commerce S.L.',
      city: 'Madrid',
      bullets: [
        'Rediseño del carrito y del proceso de pago con React y TypeScript, con un aumento de la conversión del 12%',
        'Reducción del tiempo de carga de la página de inicio de 4,1 s a 1,8 s mediante code splitting y optimización de imágenes',
        'Implantación de una biblioteca de componentes utilizada por 5 equipos de producto',
        'Revisión de código y mentoría de 2 desarrolladores júnior',
      ],
    },
    exp2: {
      company: 'Pixelhaus Studio',
      city: 'Valencia',
      bullets: [
        'Desarrollo de 14 sitios web para pymes con HTML, SCSS y JavaScript',
        'Integración de API REST y pagos en línea',
        'Mejora de la accesibilidad de los sitios hasta el nivel WCAG 2.1 AA',
      ],
    },
    edu: { school: 'Universidad Politécnica de Madrid', degree: 'Grado', field: 'Ingeniería Informática' },
    skillsSoft: 'Trabajo en equipo, Resolución de problemas, Gestión del tiempo, Mentoría',
    languages: [
      ['Español', 'native'],
      ['Inglés', 'C1'],
      ['Alemán', 'A2'],
    ],
    interests: 'Correr, fotografía, voluntariado en una fundación que enseña programación a niños',
    courses: 'Curso de Excel (nivel intermedio)\nProyecto final: tienda en línea con React',
    fleet: 'Tractocamión con semirremolque',
    sep: 'Instalaciones eléctricas hasta 1 kV',
    cert: 'Operador de puente grúa',
  },
  it: {
    cvName: 'Frontend Developer – esempio',
    name: 'Giulia Rossi',
    email: 'giulia.rossi@example.com',
    phone: '+39 320 100 2000',
    city: 'Milano',
    link: 'linkedin.com/in/giulia-rossi-example',
    summary:
      'Frontend Developer con 4 anni di esperienza nello sviluppo di applicazioni in React e TypeScript per e-commerce e fintech. Riduco i tempi di caricamento e semplifico il processo di acquisto, con un aumento delle conversioni. Cerco un team in cui sviluppare il design system e curare l’accessibilità.',
    exp1: {
      company: 'Nova Commerce S.r.l.',
      city: 'Milano',
      bullets: [
        'Riscrittura di carrello e checkout in React e TypeScript, con conversioni in aumento del 12%',
        'Caricamento della home page ridotto da 4,1 s a 1,8 s con code splitting e immagini ottimizzate',
        'Introduzione di una libreria di componenti usata da 5 team di prodotto',
        'Code review e mentoring di 2 sviluppatori junior',
      ],
    },
    exp2: {
      company: 'Pixelhaus Studio',
      city: 'Torino',
      bullets: [
        'Realizzazione di 14 siti web per PMI in HTML, SCSS e JavaScript',
        'Integrazione di API REST e pagamenti online',
        'Miglioramento dell’accessibilità dei siti al livello WCAG 2.1 AA',
      ],
    },
    edu: { school: 'Politecnico di Milano', degree: 'Laurea triennale', field: 'Ingegneria informatica' },
    skillsSoft: 'Lavoro di squadra, Problem solving, Gestione del tempo, Mentoring',
    languages: [
      ['Italiano', 'native'],
      ['Inglese', 'C1'],
      ['Tedesco', 'A2'],
    ],
    interests: 'Corsa, fotografia, volontariato in un’associazione che insegna programmazione ai bambini',
    courses: 'Corso di Excel (livello intermedio)\nProgetto finale: negozio online in React',
    fleet: 'Trattore stradale con semirimorchio',
    sep: 'Impianti elettrici fino a 1 kV',
    cert: 'Gruista per carroponte',
  },
  de: {
    cvName: 'Frontend Developer – Beispiel',
    name: 'Julia Becker',
    email: 'julia.becker@example.com',
    phone: '+49 151 1000 2000',
    city: 'Berlin',
    link: 'linkedin.com/in/julia-becker-example',
    summary:
      'Frontend Developer mit 4 Jahren Erfahrung in der Entwicklung von React- und TypeScript-Anwendungen für E-Commerce und Fintech. Ich verkürze Ladezeiten und vereinfache den Bestellprozess, was die Conversion-Rate steigert. Ich suche ein Team, in dem ich das Designsystem weiterentwickeln und mich für Barrierefreiheit einsetzen kann.',
    exp1: {
      company: 'Nova Commerce GmbH',
      city: 'Berlin',
      bullets: [
        'Neuentwicklung von Warenkorb und Checkout in React und TypeScript; Conversion-Rate um 12 % gesteigert',
        'Ladezeit der Startseite durch Code-Splitting und Bildoptimierung von 4,1 s auf 1,8 s reduziert',
        'Einführung einer Komponentenbibliothek, die von 5 Produktteams genutzt wird',
        'Code-Reviews und Mentoring von 2 Junior-Entwicklern',
      ],
    },
    exp2: {
      company: 'Pixelhaus Studio',
      city: 'München',
      bullets: [
        'Umsetzung von 14 Websites für kleine und mittlere Unternehmen mit HTML, SCSS und JavaScript',
        'Anbindung von REST-APIs und Online-Zahlungen',
        'Verbesserung der Barrierefreiheit auf WCAG 2.1 AA',
      ],
    },
    edu: { school: 'Technische Universität München', degree: 'Bachelor of Science', field: 'Informatik' },
    skillsSoft: 'Teamfähigkeit, Problemlösung, Zeitmanagement, Mentoring',
    languages: [
      ['Deutsch', 'native'],
      ['Englisch', 'C1'],
      ['Spanisch', 'A2'],
    ],
    interests: 'Laufen, Fotografie, Ehrenamt in einem Programmierclub für Kinder',
    courses: 'Excel-Kurs (Mittelstufe)\nAbschlussprojekt: Onlineshop mit React',
    fleet: 'Sattelzugmaschine mit Auflieger',
    sep: 'Elektrofachkraft bis 1 kV',
    cert: 'Kranführerschein (Brückenkran)',
  },
  ru: {
    cvName: 'Frontend Developer – пример',
    name: 'Анна Смирнова',
    email: 'anna.smirnova@example.com',
    phone: '+48 600 100 200',
    city: 'Варшава',
    link: 'linkedin.com/in/anna-smirnova-example',
    summary:
      'Frontend-разработчик с 4-летним опытом создания приложений на React и TypeScript для электронной коммерции и финтеха. Сокращаю время загрузки страниц и упрощаю процесс покупки, что повышает конверсию. Ищу команду, в которой смогу развивать дизайн-систему и заботиться о доступности.',
    exp1: {
      company: 'Nova Commerce Sp. z o.o.',
      city: 'Варшава',
      bullets: [
        'Переписала корзину и процесс оплаты на React и TypeScript, что увеличило конверсию на 12%',
        'Сократила время загрузки главной страницы с 4,1 с до 1,8 с за счёт code splitting и оптимизации изображений',
        'Внедрила библиотеку компонентов, которой пользуются 5 продуктовых команд',
        'Проводила code review и менторила 2 младших разработчиков',
      ],
    },
    exp2: {
      company: 'Pixelhaus Studio',
      city: 'Краков',
      bullets: [
        'Разработала 14 сайтов для малого и среднего бизнеса на HTML, SCSS и JavaScript',
        'Интегрировала REST API и онлайн-платежи',
        'Повысила доступность сайтов до уровня WCAG 2.1 AA',
      ],
    },
    edu: { school: 'Варшавский политехнический университет', degree: 'Инженер', field: 'Информатика' },
    skillsSoft: 'Работа в команде, Решение проблем, Тайм-менеджмент, Менторство',
    languages: [
      ['Русский', 'native'],
      ['Английский', 'C1'],
      ['Польский', 'B2'],
    ],
    interests: 'Бег, фотография, волонтёрство в детской школе программирования',
    courses: 'Курс Excel (средний уровень)\nВыпускной проект: интернет-магазин на React',
    fleet: 'Седельный тягач с полуприцепом',
    sep: 'Электрооборудование до 1 кВ',
    cert: 'Оператор мостового крана',
  },
};
