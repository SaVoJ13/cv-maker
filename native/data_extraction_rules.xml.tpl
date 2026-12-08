<?xml version="1.0" encoding="utf-8"?>
<!--
  Android 12+ (android:dataExtractionRules). Файл генерує scripts/install-native.mjs із native/data_extraction_rules.xml.tpl.
  На Android 12+ allowBackup="false" вимикає лише хмарну копію, а перенесення на новий телефон — ні.
  Тому тут обидва розділи виключають усе: ні хмарна копія, ні перенесення між пристроями не беруть даних застосунку.
-->
<data-extraction-rules>
    <cloud-backup>
        <exclude domain="root" path="." />
        <exclude domain="file" path="." />
        <exclude domain="database" path="." />
        <exclude domain="sharedpref" path="." />
        <exclude domain="external" path="." />
    </cloud-backup>
    <device-transfer>
        <exclude domain="root" path="." />
        <exclude domain="file" path="." />
        <exclude domain="database" path="." />
        <exclude domain="sharedpref" path="." />
        <exclude domain="external" path="." />
    </device-transfer>
</data-extraction-rules>
