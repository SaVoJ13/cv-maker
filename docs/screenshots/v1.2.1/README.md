# Візуальна презентація дизайну CV Maker 1.2.1

> Реальні PNG-скриншоти фактично реалізованого мобільного інтерфейсу (1080 × 2400 px, viewport `360 × 800 @ 3x`), зняті безпосередньо з поточного коду застосунку без модифікації вихідного коду.

![Загальний огляд усіх 10 екранів CV Maker 1.2.1](overview-all-screens.png)

**Пряме посилання на оглядову картку:**  
https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/overview-all-screens.png

---

## 1. Огляд реалізованих екранів (1080 × 2400 px)

| № | Екран | Опис реалізації | Скриншот | Пряме посилання (GitHub Raw) |
|---|-------|-----------------|----------|------------------------------|
| 01 | **Головний екран** | Порожній стан (onboarding): віяло шаблонів `TemplateFan`, 3-кроковий гайд, CTA-кнопка створення першого CV | [01-home.png](01-home.png) | https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/01-home.png |
| 02 | **Бібліотека резюме** | Список збережених CV із живими мініатюрами, пошуком, сортуванням, індикатором заповненості (`6/6`) та швидкими діями | [02-library.png](02-library.png) | https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/02-library.png |
| 03 | **Галерея шаблонів** | Екран `TemplatePicker` із фільтрами («Усі», «Одна колонка», «З фото»), палітрою акцентів і горизонтальним гортанням реальних шаблонів | [03-template-gallery.png](03-template-gallery.png) | https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/03-template-gallery.png |
| 04 | **Вибір шаблону та кольору** | Вкладка «Вигляд» (`LookTab`): 14 шаблонів із бейджами (`ФОТО`, `2 КОЛОНКИ`) та 12 акцентних кольорів | [04-template-color.png](04-template-color.png) | https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/04-template-color.png |
| 05 | **Редактор резюме** | Вкладка «Зміст» (`ContentTab`): прогрес-бар заповнення секцій (`6/6`), акордеони з формами, нижня панель «Форма / Перегляд» і кнопка «Завантажити PDF» | [05-editor.png](05-editor.png) | https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/05-editor.png |
| 06 | **Попередній перегляд PDF** | Модальний екран «CV готове» (`PdfPreview`): реальний рендер згенерованого PDF через `pdfjs-dist`, керування масштабом, кнопки «Відкрити в PDF-програмі» та «Поділитися» | [06-pdf-preview.png](06-pdf-preview.png) | https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/06-pdf-preview.png |
| 07 | **AI-помічник** | Діалог «Допомога ШІ з текстом» (`AiAssist`): покращення професійного опису й булітів досвіду з попередженням про перевірку фактів і кнопкою підстановки | [07-ai-assist.png](07-ai-assist.png) | https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/07-ai-assist.png |
| 08 | **Преміальна картка Pass** | Діалог `ExportGateDialog` (екран «Pass на 30 днів»): експорт PDF без реклами та обмежень, прозора ціна без автопоновлення | [08-pass-card.png](08-pass-card.png) | https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/08-pass-card.png |
| 09 | **Налаштування** | Екран `Settings`: вибір із 7 мов інтерфейсу рідними назвами, тема (Системна / Світла / Темна), резервна копія JSON | [09-settings.png](09-settings.png) | https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/09-settings.png |
| 10 | **Навігаційне меню** | Плаваюча нижня капсула навігації (`.nav`) поверх контенту: «Головна», акцентна кнопка «Нове CV» та «Налаштування» | [10-navigation.png](10-navigation.png) | https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/10-navigation.png |

---

## 2. Порівняння «До / Після» (змінені екрани)

Порівняння виконано між початковим інтерфейсом (`before-redesign`, v1.0) та поточним реалізованим дизайном (v1.2.1):

### 2.1. Головний екран
- **До:** Стандартний синій стиль, перемикач лише 2 мов (`PL` / `EN`) у шапці, текстова картка онбордингу.
- **Після:** Тепла паперова палітра з лісовим зеленим акцентом, шрифт із засічками у заголовках, інтерактивне віяло з 3 шаблонів `TemplateFan`, 3 візуальні кроки з іконками.

![Порівняння: Головний екран](compare/compare-01-home.png)  
Пряме посилання: https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/compare/compare-01-home.png

### 2.2. Бібліотека резюме
- **До:** Компактний список із базовими кнопками.
- **Після:** Оновлені картки з більшими мініатюрами документів, чіткою типографікою, індикатором прогресу (`6/6`), тегами шаблону/мови та округлими кнопками дій.

![Порівняння: Бібліотека резюме](compare/compare-02-library.png)  
Пряме посилання: https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/compare/compare-02-library.png

### 2.3. Галерея шаблонів
- **До:** Проста сітка вибору шаблонів.
- **Після:** Повноцінна галерея з миттєвим перемиканням 12 акцентних кольорів, фільтрами за типом (`Усі`, `Одна колонка`, `З фото`), горизонтальною каруселлю та фіксованою панеллю підтвердження внизу.

![Порівняння: Галерея шаблонів](compare/compare-03-template-gallery.png)  
Пряме посилання: https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/compare/compare-03-template-gallery.png

### 2.4. Вибір шаблону та кольору
- **До:** Базові чіпси вибору в редакторі.
- **Після:** Округлі картки-опції з візуальними тегами (`ФОТО`, `2 КОЛОНКИ`), кольоровими кружечками для 12 акцентів та швидким переходом до галереї шаблонів.

![Порівняння: Вибір шаблону та кольору](compare/compare-04-template-color.png)  
Пряме посилання: https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/compare/compare-04-template-color.png

### 2.5. Редактор резюме
- **До:** Класична форма з вузькими полями та плоскою нижньою панеллю.
- **Після:** Сегментований індикатор прогресу заповнення (`6/6`) із кнопкою переходу до наступного розділу, оновлені акордеони з іконками статусу та плаваюча нижня панель перемикання «Форма / Перегляд» + «Завантажити PDF».

![Порівняння: Редактор резюме](compare/compare-05-editor.png)  
Пряме посилання: https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/compare/compare-05-editor.png

### 2.6. Налаштування
- **До:** Перемикач 2 мов та базові налаштування.
- **Після:** Карткова структура з іконками розділів, підтримка 7 мов інтерфейсу (Polski, English, Español, Italiano, Deutsch, Русский, Українська), вибір теми (Системна / Світла / Темна) та резервне копіювання.

![Порівняння: Налаштування](compare/compare-09-settings.png)  
Пряме посилання: https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/compare/compare-09-settings.png

### 2.7. Навігаційне меню
- **До:** Стандартна суцільна нижня панель із круглою FAB-кнопкою посередині.
- **Після:** Плаваюча напівпрозора капсула з м'якою тінню та виділеною кнопкою «Нове CV» у брендовому зеленому кольорі.

![Порівняння: Навігаційне меню](compare/compare-10-navigation.png)  
Пряме посилання: https://raw.githubusercontent.com/SaVoJ13/cv-maker/docs/screenshots-v1.2.1/docs/screenshots/v1.2.1/compare/compare-10-navigation.png

---

## 3. Нові екрани (відсутні у базовій версії v1.0)

- **Попередній перегляд PDF** (`06-pdf-preview.png`) — додано повноцінний вбудований переглядач PDF із масштабуванням та кнопками експорту/шерингу.
- **AI-помічник** (`07-ai-assist.png`) — інтегровано покращення тексту резюме та генерацію супровідних листів на базі Gemini API з попередньою згодою користувача.
- **Преміальна картка Pass** (`08-pass-card.png`) — додано можливість розблокувати необмежений експорт PDF без реклами на 30 днів.
