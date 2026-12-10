# UTM-посилання на Google Play

Статус: чернетка Phase 0 (10.12.2026). Посилання не використовувались ніде; публікацій не було.

## Підтверджені факти

- Офіційна довідка Play Console про звіти залучення (Google Play Help, статті 6263332 і 9859173) описує джерело трафіку «Ads and referrals»: фільтр і розбивка за `utm_source` та `utm_campaign` із посилань на сторінку застосунку. Знайдено через пошук 10.12.2026; тексту сторінок я повністю не читав.
- Поширений формат за Google Analytics: значення UTM чутливі до регістру; завжди вказувати `utm_source`, `utm_medium`, `utm_campaign` (довідка Analytics, answer/10917952).
- У пошуковій видачі зазначено, що з липня 2026 звіти ефективності сторінки в Play Console змінили метрики (орієнтація на кліки). Фактичні назви метрик перевірте в консолі: NOT VERIFIED.

## Не підтверджено

- Чи показує Play Console `utm_medium` і `utm_content` окремою розбивкою — NOT VERIFIED. Тому **вся потрібна розбивка закодована в `utm_source` і `utm_campaign`**, а `utm_medium`/`utm_content` — додаткові мітки.
- Чи фіксує звіт установки (а не лише переходи) для UTM-посилань — перевірити на першій реальній кампанії.
- Параметр `referrer=` (Install Referrer) читається лише кодом у застосунку. Нових SDK в застосунок додавати не можна без погодження власника, тому ми користуємось лише звітами Play Console.

## Схема іменування (рекомендація)

- `utm_source` = платформа: `facebook`, `telegram`, `reddit`, `linkedin`, `tiktok`, `youtube`, `instagram`, `wykop`, `partner`, `web`.
- `utm_medium` = `organic` (спільноти), `video`, `partner`.
- `utm_campaign` = `{мова}-{код каналу}-{код допису}`, наприклад `pl-c03-p01`. Код каналу — з CHANNEL_DATABASE.csv, допису — з CONTENT_LIBRARY.md.
- `utm_content` = короткий ярлик формату: `post`, `edu`, `video`, `dm`.
- Малі літери, без пробілів. Одне посилання — один допис.

## Готові посилання для пріоритетних каналів (допис p01 — пост про себе як розробника)

Використовувати лише після погодження власника та дозволу адміністратора.

| Канал | Мова | Посилання |
|---|---|---|
| c01 Telegram: Є РОБОТА | ПОЛЬЩА | uk | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=telegram&utm_medium=organic&utm_campaign=uk-c01-p01&utm_content=post` |
| c03 Facebook: Praca dla Ukraińców i Białorusinów | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=facebook&utm_medium=organic&utm_campaign=pl-c03-p01&utm_content=post` |
| c04 Facebook: Ukraińcy w Łodzi | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=facebook&utm_medium=organic&utm_campaign=pl-c04-p01&utm_content=post` |
| c05 Facebook: Foreigners in Lodz | en | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=facebook&utm_medium=organic&utm_campaign=en-c05-p01&utm_content=post` |
| c06 Зелена Лінія (Zielona Linia, 19524), «Fabryka CV» | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=partner&utm_medium=partner&utm_campaign=pl-c06-p01&utm_content=post` |
| c07 Punkt Informacji Zawodowej dla Cudzoziemców (FISE) | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=partner&utm_medium=partner&utm_campaign=pl-c07-p01&utm_content=post` |
| c08 Centrum Przedsiębiorczości Smolna (Варшава), «Przestrzeń pracy – Ukraina» | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=partner&utm_medium=partner&utm_campaign=pl-c08-p01&utm_content=post` |
| c09 Український освітній хаб у Польщі (курс «Pracuj w swojej branży») | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=partner&utm_medium=partner&utm_campaign=pl-c09-p01&utm_content=post` |
| c12 Biuro Karier Uniwersytetu Warszawskiego | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=partner&utm_medium=partner&utm_campaign=pl-c12-p01&utm_content=post` |
| c13 Biuro Karier UMK (Торунь), warsztaty CV | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=partner&utm_medium=partner&utm_campaign=pl-c13-p01&utm_content=post` |
| c18 germany4ukraine.de: огляд регіональних Telegram-груп | de | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=telegram&utm_medium=organic&utm_campaign=de-c18-p01&utm_content=post` |
| c23 ETF-каталог: Telegram/Facebook-групи українців у країнах ЄС (Італія та ін.) | uk | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=telegram&utm_medium=organic&utm_campaign=uk-c23-p01&utm_content=post` |
| c29 LinkedIn: власна сторінка/пост розробника (Польща, EN) | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=linkedin&utm_medium=organic&utm_campaign=pl-c29-p01&utm_content=post` |

## Відео (власні акаунти, після рішення власника)

| Платформа | Мова | Посилання |
|---|---|---|
| TikTok | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=tiktok&utm_medium=video&utm_campaign=pl-vid-v01&utm_content=video` |
| TikTok | uk | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=tiktok&utm_medium=video&utm_campaign=uk-vid-v01&utm_content=video` |
| TikTok | en | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=tiktok&utm_medium=video&utm_campaign=en-vid-v01&utm_content=video` |
| YouTube Shorts | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=youtube&utm_medium=video&utm_campaign=pl-vid-v01&utm_content=video` |
| YouTube Shorts | uk | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=youtube&utm_medium=video&utm_campaign=uk-vid-v01&utm_content=video` |
| YouTube Shorts | en | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=youtube&utm_medium=video&utm_campaign=en-vid-v01&utm_content=video` |
| Instagram Reels | pl | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=instagram&utm_medium=video&utm_campaign=pl-vid-v01&utm_content=video` |
| Instagram Reels | uk | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=instagram&utm_medium=video&utm_campaign=uk-vid-v01&utm_content=video` |
| Instagram Reels | en | `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=instagram&utm_medium=video&utm_campaign=en-vid-v01&utm_content=video` |

## Шаблон для нового посилання
`https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=<платформа>&utm_medium=organic&utm_campaign=<мова>-<канал>-<допис>&utm_content=<формат>`

Кожне використане посилання записувати в `CAMPAIGN_TRACKING.csv`. Дані з Play Console переносити вручну; нічого не вигадувати.

## Пакет 1 — готово до відправки (10.12.2026)

Не публікувати повторно в групах, де ви вже надіслали оголошення (3 групи Facebook із `CAMPAIGN_TRACKING.csv`). Лише нові адресати. Відправляє власник; після кожної відправки записати рядок у `CAMPAIGN_TRACKING.csv`. Слів «безкоштовно / без реклами» в текстах немає (рішення власника).

### 1. Telegram «Є РОБОТА | ПОЛЬЩА» (c01), адміністратор у описі каналу, українською
Перше повідомлення (без посилання; посилання додавати лише після дозволу):
«Доброго дня! Я розробник Android-застосунку для створення резюме (CV Maker: інтерфейс українською, документ польською та іншими мовами, PDF без реєстрації). Чи можна один раз опублікувати в чаті інформаційний допис із посиланням? Якщо ні, можу просто відповідати на запитання про резюме без посилань. Дякую.»
Посилання після дозволу: `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=telegram&utm_medium=organic&utm_campaign=uk-c01-p01&utm_content=post`

### 2. Зелена Лінія (c06), листом через форму/контакт на сайті, польською
Dzień dobry, nazywam się [imię], tworzę aplikację CV Maker, która pomaga szukającym pracy przygotować CV w kilku językach (w tym po polsku), bez rejestracji. Czy byłaby możliwość krótkiej rozmowy, czy takie narzędzie mogłoby się przydać Państwa podopiecznym? Mogę przygotować materiał (instrukcję, ulotkę) bez zobowiązań. Link do aplikacji: https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=partner&utm_medium=partner&utm_campaign=pl-c06-m01&utm_content=dm

### 3. Punkt Informacji Zawodowej dla Cudzoziemców (c07), польською
Той самий текст, посилання: `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=partner&utm_medium=partner&utm_campaign=pl-c07-m01&utm_content=dm`

### 4. Biuro Karier UW (c12), польською
Той самий текст (замінити «podopiecznym» на «studentom i absolwentom»), посилання: `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=partner&utm_medium=partner&utm_campaign=pl-c12-m01&utm_content=dm`

### 5. Facebook «Ukraińcy w Łodzi» (c04) і «Foreigners in Lodz» (c05)
Лише якщо це не ті групи, де ви вже писали. Спочатку запит адміну (UK-A / EN-A з `CONTENT_LIBRARY.md`), потім пост UK-P3 / EN-P3 з посиланнями:
- c04: `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=facebook&utm_medium=organic&utm_campaign=uk-c04-p03&utm_content=post`
- c05: `https://play.google.com/store/apps/details?id=com.savoj13.freecv&utm_source=facebook&utm_medium=organic&utm_campaign=en-c05-p03&utm_content=post`

### Перед відправкою
- Замінити `[імʼя]` своїм ім'ям (або підписом, як вам зручно).
- Не надсилати більше 3–4 листів на день і не дублювати в різних групах один текст.
