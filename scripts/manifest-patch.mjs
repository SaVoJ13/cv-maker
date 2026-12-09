// Чисті функції для правки AndroidManifest.xml (тестуються без Android).
// Використовує scripts/install-native.mjs: налаштування не губляться після `npx cap add android`.

/** Атрибути <application>, які вимикають Auto Backup і перенесення даних між пристроями. */
export const NO_BACKUP_ATTRS = [
  // Android 6–11: хмарна копія й adb backup вимкнені
  ['android:allowBackup', 'false'],
  // Android 6–11: про всяк випадок і правила «нічого не копіювати» (діють, якщо allowBackup колись увімкнуть)
  ['android:fullBackupContent', '@xml/backup_rules'],
  // Android 12+: allowBackup=false не забороняє перенесення між пристроями, тому потрібні ці правила
  ['android:dataExtractionRules', '@xml/data_extraction_rules'],
];

/**
 * Вимикає резервне копіювання даних застосунку в Google-акаунт і перенесення на інший пристрій.
 * Ставить або замінює атрибути з NO_BACKUP_ATTRS у тезі <application>. Повертає { text, changed }. Ідемпотентна.
 */
export function disableBackup(manifest) {
  const m = /<application\b[^>]*>/.exec(manifest);
  if (!m) throw new Error('У AndroidManifest.xml не знайдено тег <application>.');
  let tag = m[0];
  const indent = /\n(\s+)android:/.exec(tag)?.[1] ?? '        ';
  for (const [name, value] of NO_BACKUP_ATTRS) {
    const re = new RegExp(`${name}="[^"]*"`);
    if (re.test(tag)) tag = tag.replace(re, `${name}="${value}"`);
    else tag = tag.replace(/<application\b/, `<application\n${indent}${name}="${value}"`);
  }
  if (tag === m[0]) return { text: manifest, changed: false };
  return { text: manifest.slice(0, m.index) + tag + manifest.slice(m.index + m[0].length), changed: true };
}
