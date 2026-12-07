# Як увімкнути рекламу наступним оновленням

Версія 1.0.6 (versionCode 8) вийшла **без реклами і без замка**: PDF завантажується одразу, Pass ніде не показується.
Цей список потрібен для оновлення, у якому рекламу й Pass буде ввімкнено знову.

## 0. Передумови (до будь-яких змін у коді)
- [ ] Застосунок опубліковано в Google Play (production).
- [ ] В AdMob застосунок **прив'язано до Google Play** (Apps → застосунок → App settings → Link to app store). Пакет `com.savoj13.freecv`.
- [ ] Статус застосунку в AdMob «Ready» (не «Requires review»). Інакше реклами не буде, і, поки її немає, PDF можна буде відкрити лише покупкою Pass.
- [ ] AdMob → Privacy & messaging: опубліковано повідомлення про згоду GDPR (EEA, UK, Швейцарія).
- [ ] Вирішено питання з `app-ads.txt` (див. `docs/play-console.md`, п. 8).
- [ ] У Play Console є активний продукт `pass_30d` (Monetize with Play → In-app products), якщо Pass теж повертається.

## 1. Зміни в коді
Файл `src/monetization/config.ts`:
- [ ] `gatingEnabled: true`
- [ ] `adsEnabled: true`
- [ ] `testAds: false` (для збірки в магазин; для closed-тесту можна `true`)
- [ ] `admobAppId` і `rewardedAdUnitId` — **справжні** ID з AdMob (не `ca-app-pub-3940256099942544…`). Наявні ID не змінюйте без потреби.

Важливо: `gatingEnabled` і `adsEnabled` вмикаються **тільки разом**. Замок без реклами означає, що PDF можна отримати лише за гроші. `check:prod` і тест `tests/profile.test.ts` таку комбінацію не пропустять.

Файл `android/app/build.gradle`:
- [ ] `versionCode` +1 (більший за останній завантажений у Play)
- [ ] `versionName`, наприклад `1.1.0`

Файл `docs/closed-test-release.md`: оновити рядок про versionCode / versionName.

## 2. Перевірки (усі мають пройти)
```powershell
npm run test:all
npm run build
npm run check:prod
```
Код 1 у `check:prod` означає, що збірка не готова. Прочитайте рядки з «✗» і нічого не обходьте.

Бажано спершу зробити closed-збірку (`npm run android:sync:closed`, `npm run check:closed`) з `testAds: true` і пройти на телефоні:
- [ ] Вікно перед експортом: «2 reklamy albo Pass».
- [ ] Форма згоди UMP (у ЄС).
- [ ] Дві реклами, потім PDF.
- [ ] «Kup Pass» з ціною від Google (збірка має бути встановлена з Play).
- [ ] Налаштування → «Reklamy i zgody» відкриває форму згоди.

Потім фінальна збірка: `testAds: false`, `npm run android:sync`, `npm run check:prod`, Generate Signed App Bundle (як для 1.0.6).

## 3. Зміни в Play Console (до відправки на перевірку)
- [ ] **App content → Ads:** «Застосунок містить рекламу?» = **Так**.
- [ ] **App content → Advertising ID:** **Так**, призначення «Advertising or marketing». Дозвіл `AD_ID` уже є в маніфесті (його додає бібліотека AdMob).
- [ ] **Data safety:** додати дані, які збирає Google Mobile Ads SDK (Device or other IDs, App activity, App info and performance, Approximate location). Звіряти з офіційною сторінкою «Data disclosure for Google Mobile Ads SDK». Таблиця-орієнтир: `docs/play-console.md`, п. 3. Якщо повертається Pass, додати «Purchase history» (Financial info).
- [ ] **In-app purchases** в анкеті: **Так** (якщо Pass повертається).
- [ ] **Store listing** у всіх мовах: повернути рядок про «2 reklamy albo Pass 30 dni» (див. `docs/store-listing-es-it-de-ru.md`, а також PL/EN у Console). Позначка «Contains ads» з'явиться автоматично після кроку «Ads».
- [ ] **Політика приватності** (`docs/privacy-policy/index.html`, PL/UA/EN): розділи 4 «Reklamy» і 5 «Pass 30 dni» мають відповідати збірці.

## 4. Після випуску
- [ ] Зберегти mapping у `C:\Users\cocro\keystores\mappings\mapping-<версія>-vc<код>.txt`.
- [ ] В AdMob перевірити, що є запити й покази (через 1–2 дні).
- [ ] **Ніколи не клацайте справжню рекламу у власному застосунку.**
