<?xml version="1.0" encoding="utf-8"?>
<!--
  Android 6–11 (android:fullBackupContent). Файл генерує scripts/install-native.mjs із native/backup_rules.xml.tpl.
  Нічого з даних застосунку (CV, фото, стан Pass у WebView) не потрапляє в резервну копію Google.
  Основний вимикач — android:allowBackup="false"; ці правила діють, якщо його колись увімкнуть.
-->
<full-backup-content>
    <exclude domain="root" path="." />
    <exclude domain="file" path="." />
    <exclude domain="database" path="." />
    <exclude domain="sharedpref" path="." />
    <exclude domain="external" path="." />
</full-backup-content>
