# Сторінка Google Play: назва, короткий і повний опис (7 мов, версія 1.1.0 з рекламою й Pass; ASO-правки 10.12, див. `docs/aso-changelog.md`)

Куди вставляти: Play Console → **Grow users → Store presence → Main store listing**. Мова за замовчуванням у Play Console — англійська (en-US); решта мов — через перемикач мови на тій самій сторінці.
Інші мови: **Manage translations → Add your own translations** → обрати мову → скопіювати три поля нижче.

Ліміти Google Play: назва до 30 символів, короткий опис до 80, повний опис до 4000. Кількість символів порахована
програмою (кожен символ, включно з пробілами й переносами рядків, рахується як 1).

Правила, яких дотримано:
- реклама й Pass описані чесно в блоці «PDF: …» кожної мови: 2 нагородні реклами перед PDF або Pass на 30 днів без реклами й без ліміту PDF,
  без автоматичного поновлення; ціну Pass не вказано (її показує Google Play); редагування CV працює без інтернету
  (стан збірки 1.1.0: `adsEnabled: true`, `gatingEnabled: true` у `src/monetization/config.ts`);
- кожне твердження звірено з кодом гілки release-1.1.0 (таблиця нижче); немає формулювання «усе працює офлайн»;
- без «найкращий», «№1», кількості користувачів і смайликів;
- терміни взято з інтерфейсу (`src/domain/i18n/*.ts`) і `docs/translation-review.md`; звертання як в інтерфейсі:
  es/it/de — на «ти», ru/uk — на «ви»;
- застереження про 18+ і орієнтовну оцінку ATS є в кожній мові.

Перед публікацією тексти es/it/de/ru бажано дати носієві (див. `docs/translation-review.md`, розділ 5).

## Що перевірено в коді

| Твердження | Де в коді | Є? |
|---|---|---|
| 15 шаблонів | `src/domain/templates.ts`, `TEMPLATES` | так |
| 12 кольорів акценту | `src/domain/constants.ts`, `ACCENTS` / `ACCENT_IDS` | так |
| Документ 6 мовами (pl, en, es, it, de, ru) | `src/domain/lang.ts`, `DOC_LANGS` | так |
| Інтерфейс 7 мовами (+ uk) | `src/domain/lang.ts`, `UI_LANGS` | так |
| Фото в рамці: зсунути й збільшити, лише в 7 шаблонах (modern, executive, panel, nordic, driver, trades, student) | `src/domain/photo.ts` (`x`, `y`, `zoom`, `zoomAt`); `TEMPLATE_META[...].photo` у `templates.ts` | так |
| Клаузула згоди (RODO/GDPR/RGPD/DSGVO) для всіх 6 мов документа | `src/domain/docText.ts`, `RODO`, `rodoText`; за замовчуванням увімкнена для pl/en/it, для es/de/ru вимкнена, але вмикається вручну (`defaultRodo` у `lang.ts`) | так |
| QR-код із посиланням | `src/domain/qr.ts`, `qrUrl.ts` (лише https), розділ «QR» у редакторі | так |
| Готові фрази для профілю, досвіду й навичок | `src/domain/phrases/` (розділи summary / experience / skills, 8 галузей; переклади `tr/*.ts`) | так |
| Підказки | `src/components/RecruiterTips.tsx`, `recruiterTips` у `src/domain/quality.ts` | так |
| Перевірка, чи є всі важливі розділи | `src/domain/completeness.ts` (`completeness`, `sectionFilled`) + `qualityChecks` у `quality.ts` | так |
| Кілька версій CV | список CV на головному екрані (`src/components/Dashboard.tsx`, стан `cvs[]`) | так |
| Резервна копія у файл і перенесення на інший телефон | `src/domain/backup.ts` (`serializeBackup`, `parseBackup`, `planImport`), «Налаштування → Резервна копія» | так |
| Дані лише на пристрої, без облікового запису й сервера | `localStorage` (`src/store/persist.ts`); у `src/` немає `fetch` / `XMLHttpRequest`; Auto Backup Android вимкнено (1.0.6) | так |
| PDF: 2 нагородні реклами або Pass 30 днів (без автопоновлення), без облікового запису | `gatingEnabled: true`, `adsEnabled: true` у `src/monetization/config.ts`; `ADS_PER_EXPORT` у `src/domain/access.ts`; тексти `gate_*` в `src/domain/i18n/*.ts` | так |
| Редагування CV без інтернету | `gate_offline_note` в `src/domain/i18n/*.ts` | так |
| Перегляд CV | живий макет A4 у редакторі (`src/components/Preview.tsx`); сторінки самого PDF — лише після збереження (`PdfPreview.tsx`). Тому в описах «попередній перегляд CV», а не «перегляд PDF перед збереженням» | так |


---

## Polski (pl-PL)

_Примітка: текст із Play Console (польська не є мовою за замовчуванням)._

**Назва** (20 / 30):
```text
CV Maker: Kreator CV
```

**Короткий опис** (71 / 80):
```text
15 szablonów CV, gotowe zwroty zawodowe i zapis do PDF bez rejestracji.
```

**Повний опис** (1635 / 4000):
```text
CV Maker to prosty kreator CV dla osób, które szukają pracy w Polsce. Wpisujesz dane, wybierasz szablon i zapisujesz gotowy dokument w PDF. Bez zakładania konta.

CO ZYSKUJESZ
• 15 szablonów CV: od prostych, czytelnych dla systemów rekrutacyjnych (ATS), po bardziej wyraziste
• 12 kolorów akcentu do wyboru
• Zdjęcie w kadrze z możliwością przesunięcia i powiększenia (w wybranych szablonach)
• Dokument w 6 językach: po polsku, angielsku, hiszpańsku, włosku, niemiecku lub rosyjsku
• Gotowa klauzula RODO do dodania w CV jednym przełącznikiem
• Kod QR z linkiem (np. do LinkedIn lub portfolio)
• Podpowiedzi i gotowe frazy do opisu doświadczenia, umiejętności i podsumowania
• Sprawdzanie, czy CV ma wszystkie ważne sekcje
• Wiele wersji CV do różnych ofert pracy
• Kopia zapasowa do pliku: możesz przenieść swoje CV na inny telefon

TWOJE DANE ZOSTAJĄ NA TELEFONIE
CV, zdjęcie i dane osobowe są zapisywane na Twoim urządzeniu. Aplikacja nie wymaga konta i nie wysyła Twoich CV na żaden serwer.

PDF: REKLAMY LUB PASS
Tworzenie, edycja i podgląd CV są bez ograniczeń, a CV możesz edytować także bez internetu. Aby pobrać PDF, obejrzyj 2 reklamy albo kup Pass 30 dni: bez reklam i bez limitu PDF, bez automatycznego odnawiania. Cenę Pass pokazuje Google Play.

DLA KOGO
Dla osób szukających pracy: kierowców, pracowników magazynu i produkcji, budowlańców, studentów, specjalistów biurowych i wszystkich, którzy chcą szybko przygotować czytelne CV.

Aplikacja jest przeznaczona dla osób pełnoletnich. Ocena czytelności szablonów dla systemów ATS jest naszą orientacyjną oceną i nie gwarantuje wyniku w konkretnym systemie rekrutacyjnym.
```

---

## English (United States) (en-US)

**Назва** (24 / 30):
```text
CV Maker: Resume Builder
```

**Короткий опис** (76 / 80):
```text
15 resume templates, professional phrases and PDF export. No account needed.
```

**Повний опис** (1700 / 4000):
```text
CV Maker is a simple resume builder for people looking for a job in Poland and other EU countries. Enter your details, choose a template and save the finished document as a PDF. No account needed.

WHAT YOU GET
• 15 CV templates: from simple ones that applicant tracking systems (ATS) read easily to more distinctive designs
• 12 accent colors to choose from
• Photo in a frame you can move and zoom (in selected templates)
• Document in 6 languages: Polish, English, Spanish, Italian, German or Russian
• App interface in 7 languages, including Ukrainian
• Ready-made GDPR (RODO) consent clause you can add to your CV
• QR code with a link (e.g. to your LinkedIn profile or portfolio)
• Tips and ready-made phrases for your work experience, skills and professional summary
• A check that your CV has all the important sections
• Several versions of your CV for different job offers
• Backup to a file: you can move your CVs to another phone

YOUR DATA STAYS ON YOUR PHONE
Your CVs, photo and personal data are saved on your device. The app needs no account and does not send your CVs to any server.

PDF: ADS OR PASS
Creating, editing and previewing your CVs has no limits, and you can edit your CV offline. To download a PDF, watch 2 ads or buy a 30-day Pass: no ads, no PDF limit, no automatic renewal. Google Play shows the Pass price.

WHO IT IS FOR
For job seekers: drivers, warehouse and production workers, construction workers, students, office professionals and anyone who wants to put together a clear CV quickly.

The app is intended for adults (18+). The ATS readability rating of the templates is our own rough estimate and does not guarantee results in any specific recruitment system.
```

---

## Español (España) (es-ES)

_Примітка: звертання на «tú», як в інтерфейсі._

**Назва** (26 / 30):
```text
CV Maker: Crear Currículum
```

**Короткий опис** (75 / 80):
```text
15 plantillas de CV, frases profesionales y exportación a PDF sin registro.
```

**Повний опис** (1961 / 4000):
```text
CV Maker te ayuda a crear tu currículum de forma sencilla. Es para quienes buscan trabajo en Polonia y en otros países de la UE. Introduces tus datos, eliges una plantilla y guardas el documento terminado en PDF. Sin crear ninguna cuenta.

QUÉ OBTIENES
• 15 plantillas de CV: desde las sencillas, fáciles de leer para los sistemas de selección (ATS), hasta otras más llamativas
• 12 colores de acento a elegir
• Foto en un marco que puedes mover y ampliar (en algunas plantillas)
• Documento en 6 idiomas: español, inglés, polaco, italiano, alemán o ruso
• Interfaz de la app en 7 idiomas, también en ucraniano
• Cláusula de protección de datos (RGPD) lista para añadir a tu CV
• Código QR con un enlace (por ejemplo, a tu LinkedIn o portafolio)
• Consejos y frases listas para describir tu experiencia profesional, tus competencias y tu perfil profesional
• Comprobación de que tu CV tiene todas las secciones importantes
• Varias versiones del CV para distintas ofertas de empleo
• Copia de seguridad en un archivo: puedes pasar tus CV a otro teléfono

TUS DATOS SE QUEDAN EN TU TELÉFONO
Los CV, la foto y tus datos personales se guardan en tu dispositivo. La app no requiere ninguna cuenta y no envía tus CV a ningún servidor.

PDF: ANUNCIOS O PASS
Crear, editar y previsualizar tus CV no tiene límites, y puedes editar el CV sin internet. Para descargar el PDF, mira 2 anuncios o compra el Pass de 30 días: sin anuncios ni límite de PDF, sin renovación automática. Google Play muestra el precio del Pass.

PARA QUIÉN
Para quienes buscan trabajo: conductores, personal de almacén y producción, trabajadores de la construcción, estudiantes, profesionales de oficina y cualquiera que quiera preparar rápidamente un CV claro.

La app está destinada a personas mayores de edad (18+). La valoración de la legibilidad de las plantillas para los sistemas ATS es una estimación orientativa nuestra y no garantiza el resultado en ningún sistema de selección concreto.
```

---

## Italiano (it-IT)

_Примітка: звертання на «tu», як в інтерфейсі._

**Назва** (25 / 30):
```text
CV Maker: Crea Curriculum
```

**Короткий опис** (78 / 80):
```text
15 modelli di CV, frasi professionali ed esportazione PDF senza registrazione.
```

**Повний опис** (1887 / 4000):
```text
CV Maker è un semplice strumento per creare un curriculum, pensato per chi cerca lavoro in Polonia e in altri Paesi dell’UE. Inserisci i tuoi dati, scegli un modello e salva il documento finito in PDF. Senza creare alcun account.

COSA OTTIENI
• 15 modelli di CV: da quelli semplici, facili da leggere per i sistemi di selezione (ATS), a quelli più d’impatto
• 12 colori d’accento tra cui scegliere
• Foto in una cornice che puoi spostare e ingrandire (in alcuni modelli)
• Documento in 6 lingue: italiano, inglese, polacco, spagnolo, tedesco o russo
• Interfaccia dell’app in 7 lingue, anche in ucraino
• Clausola privacy (GDPR) pronta da aggiungere al CV
• Codice QR con un link (ad es. al tuo profilo LinkedIn o portfolio)
• Suggerimenti e frasi pronte per descrivere esperienza professionale, competenze e profilo professionale
• Controllo che il CV contenga tutte le sezioni importanti
• Più versioni del CV per diverse offerte di lavoro
• Backup su file: puoi trasferire i tuoi CV su un altro telefono

I TUOI DATI RESTANO SUL TELEFONO
I CV, la foto e i dati personali vengono salvati sul tuo dispositivo. L’app non richiede alcun account e non invia i tuoi CV a nessun server.

PDF: ANNUNCI O PASS
Creare, modificare e visualizzare in anteprima i tuoi CV non ha limiti, e puoi modificare il CV anche senza internet. Per scaricare il PDF guarda 2 annunci oppure acquista il Pass di 30 giorni: niente annunci e nessun limite di PDF, senza rinnovo automatico. Il prezzo del Pass è mostrato da Google Play.

PER CHI È
Per chi cerca lavoro: autisti, addetti al magazzino e alla produzione, operai edili, studenti, impiegati e chiunque voglia preparare in fretta un CV chiaro.

L’app è destinata a persone maggiorenni (18+). La valutazione della leggibilità dei modelli per i sistemi ATS è una nostra stima indicativa e non garantisce il risultato in uno specifico sistema di selezione.
```

---

## Deutsch (de-DE)

_Примітка: звертання на «du», як в інтерфейсі._

**Назва** (30 / 30):
```text
CV Maker: Lebenslauf erstellen
```

**Короткий опис** (73 / 80):
```text
15 Lebenslauf-Vorlagen, fertige Formulierungen und PDF-Export ohne Konto.
```

**Повний опис** (2057 / 4000):
```text
Mit CV Maker kannst du ganz einfach einen Lebenslauf erstellen – für alle, die in Polen oder einem anderen EU-Land Arbeit suchen. Du gibst deine Daten ein, wählst eine Vorlage und speicherst das fertige Dokument als PDF. Ganz ohne Konto.

DAS BEKOMMST DU
• 15 Lebenslauf-Vorlagen: von schlichten, für Bewerbermanagementsysteme (ATS) gut lesbaren bis zu auffälligeren Designs
• 12 Akzentfarben zur Auswahl
• Foto in einem Rahmen, den du verschieben und vergrößern kannst (in ausgewählten Vorlagen)
• Dokument in 6 Sprachen: Deutsch, Englisch, Polnisch, Spanisch, Italienisch oder Russisch
• App-Oberfläche in 7 Sprachen, auch auf Ukrainisch
• Fertige Datenschutzklausel (DSGVO), die du deinem Lebenslauf hinzufügen kannst
• QR-Code mit einem Link (z. B. zu deinem LinkedIn-Profil oder Portfolio)
• Tipps und fertige Formulierungen für Berufserfahrung, Kenntnisse und Profil
• Prüfung, ob dein Lebenslauf alle wichtigen Abschnitte enthält
• Mehrere Versionen deines Lebenslaufs für verschiedene Stellenanzeigen
• Datensicherung in eine Datei: So kannst du deine Lebensläufe auf ein anderes Handy übertragen

DEINE DATEN BLEIBEN AUF DEINEM HANDY
Lebensläufe, Foto und persönliche Daten werden auf deinem Gerät gespeichert. Die App braucht kein Konto und sendet deine Lebensläufe an keinen Server.

PDF: WERBUNG ODER PASS
Lebensläufe erstellen, bearbeiten und in der Vorschau ansehen ist unbegrenzt möglich, und du kannst deinen Lebenslauf auch ohne Internet bearbeiten. Zum Herunterladen des PDF siehst du 2 Werbespots an oder kaufst den 30-Tage-Pass: keine Werbung und kein PDF-Limit, keine automatische Verlängerung. Den Preis des Pass zeigt Google Play an.

FÜR WEN
Für Arbeitsuchende: Berufskraftfahrer, Lager- und Produktionsmitarbeiter, Bauarbeiter, Studierende, Bürofachkräfte und alle, die schnell einen übersichtlichen Lebenslauf erstellen möchten.

Die App ist für Volljährige (18+) bestimmt. Die Bewertung der ATS-Lesbarkeit der Vorlagen ist unsere eigene grobe Einschätzung und garantiert kein Ergebnis in einem bestimmten Bewerbermanagementsystem.
```

---

## Русский (ru-RU)

_Примітка: звертання на «вы», як в інтерфейсі._

**Назва** (24 / 30):
```text
CV Maker: Создать резюме
```

**Короткий опис** (73 / 80):
```text
15 шаблонов резюме, готовые профессиональные фразы и PDF без регистрации.
```

**Повний опис** (1809 / 4000):
```text
CV Maker — простой конструктор резюме для тех, кто ищет работу в Польше и других странах ЕС. Вы вводите данные, выбираете шаблон и сохраняете готовый документ в PDF. Без регистрации.

ЧТО ВЫ ПОЛУЧАЕТЕ
• 15 шаблонов резюме: от простых, удобных для систем отбора кандидатов (ATS), до более выразительных
• 12 акцентных цветов на выбор
• Фото в рамке, которую можно сдвигать и увеличивать (в некоторых шаблонах)
• Документ на 6 языках: русском, английском, польском, испанском, итальянском или немецком
• Интерфейс приложения на 7 языках, в том числе на украинском
• Готовое согласие на обработку данных (GDPR), которое можно добавить в резюме
• QR-код со ссылкой (например, на LinkedIn или портфолио)
• Подсказки и готовые фразы для описания опыта работы, навыков и профессионального профиля
• Проверка, есть ли в резюме все важные разделы
• Несколько версий резюме для разных вакансий
• Резервная копия в файл: резюме можно перенести на другой телефон

ВАШИ ДАННЫЕ ОСТАЮТСЯ НА ТЕЛЕФОНЕ
Резюме, фото и личные данные сохраняются на вашем устройстве. Приложению не нужна учётная запись, и оно не отправляет ваши резюме ни на какой сервер.

PDF: РЕКЛАМА ИЛИ PASS
Создавать, редактировать и просматривать резюме можно без ограничений, а редактировать резюме можно и без интернета. Чтобы скачать PDF, посмотрите 2 рекламы или купите Pass на 30 дней: без рекламы и без ограничений на PDF, без автоматического продления. Цену Pass показывает Google Play.

ДЛЯ КОГО
Для тех, кто ищет работу: водителей, работников склада и производства, строителей, студентов, офисных специалистов и всех, кто хочет быстро подготовить понятное резюме.

Приложение предназначено для совершеннолетних (18+). Оценка читаемости шаблонов для систем ATS — наша ориентировочная оценка, она не гарантирует результат в конкретной системе отбора.
```

---

## Українська (uk)

_Примітка: звертання на «ви»; мови документа без української (так у коді)._

**Назва** (28 / 30):
```text
CV Maker: Конструктор резюме
```

**Короткий опис** (70 / 80):
```text
15 шаблонів, професійні фрази та резюме польською. PDF без реєстрації.
```

**Повний опис** (1744 / 4000):
```text
CV Maker — простий конструктор резюме для тих, хто шукає роботу в Польщі та інших країнах ЄС. Ви вводите дані, обираєте шаблон і зберігаєте готовий документ у PDF. Без створення облікового запису.

ЩО ВИ ОТРИМУЄТЕ
• 15 шаблонів CV: від простих, зручних для систем відбору кандидатів (ATS), до виразніших
• 12 кольорів акценту на вибір
• Фото в рамці, яку можна зсувати й збільшувати (у деяких шаблонах)
• Документ 6 мовами: польською, англійською, іспанською, італійською, німецькою або російською
• Інтерфейс застосунку 7 мовами, зокрема українською
• Готове застереження RODO (згода на обробку персональних даних), яке можна додати до CV
• QR-код із посиланням (наприклад, на LinkedIn або портфоліо)
• Підказки й готові фрази для опису досвіду роботи, навичок і професійного резюме
• Перевірка, чи є в CV усі важливі розділи
• Кілька версій CV під різні вакансії
• Резервна копія у файл: можна перенести свої CV на інший телефон

ВАШІ ДАНІ ЛИШАЮТЬСЯ НА ТЕЛЕФОНІ
CV, фото й особисті дані зберігаються на вашому пристрої. Застосунок не потребує облікового запису й не надсилає ваші CV на жоден сервер.

PDF: РЕКЛАМА АБО PASS
Створювати, редагувати й переглядати CV можна без обмежень, а редагувати CV можна й без інтернету. Щоб завантажити PDF, перегляньте 2 реклами або купіть Pass на 30 днів: без реклами й без обмежень на PDF, без автоматичного поновлення. Ціну Pass показує Google Play.

ДЛЯ КОГО
Для тих, хто шукає роботу: водіїв, працівників складу й виробництва, будівельників, студентів, офісних фахівців і всіх, хто хоче швидко підготувати зрозуміле CV.

Застосунок призначений для повнолітніх (18+). Оцінка читабельності шаблонів для систем ATS — це наша орієнтовна оцінка, вона не гарантує результату в конкретній системі рекрутації.
```

---

## Підсумок довжин

| Мова | Назва | Короткий | Повний |
|---|---|---|---|
| pl-PL | 20 | 71 | 1635 |
| en-US | 24 | 76 | 1700 |
| es-ES | 26 | 75 | 1961 |
| it-IT | 25 | 78 | 1887 |
| de-DE | 30 | 73 | 2057 |
| ru-RU | 24 | 73 | 1809 |
| uk | 28 | 70 | 1744 |
