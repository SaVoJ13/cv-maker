"""
Допоміжний скрипт аудиту PDF-10: як заголовок розділу й ім'я копіюються з PDF трьома різними програмами.
  pdf.js     — з tmp/audit-out/pdf10/pdfjs.json (його пише tests/audit/pdf10-dump.ts)
  pdftotext  — Xpdf 4.06 з Git для Windows (або PDFTOTEXT=шлях)
  pdfminer   — pdfminer.six (pip install pdfminer.six)
Запуск: python tests/audit/pdf10-extract.py  →  таблиця в tmp/audit-out/pdf10/result.md
"""
import json
import os
import re
import subprocess
import sys

from pdfminer.high_level import extract_text

DIR = 'tmp/audit-out/pdf10'
PDFTOTEXT = os.environ.get('PDFTOTEXT', r'C:\Program Files\Git\ucrt64\bin\pdftotext.exe')
HEAD = {'pl': 'PODSUMOWANIE ZAWODOWE', 'ru': 'ПРОФЕССИОНАЛЬНЫЙ ПРОФИЛЬ'}
NAME = {'pl': 'Anna Kowalska', 'ru': 'Анна Смирнова'}


def find(text, want):
    """Рядок тексту, що без пробілів збігається з want (без урахування регістру)."""
    key = re.sub(r'\s+', '', want).upper()
    for line in text.splitlines():
        if re.sub(r'\s+', '', line).upper() == key:
            return line.strip()
    # заголовок може стояти в одному рядку з іншим текстом
    for line in text.splitlines():
        if key in re.sub(r'\s+', '', line).upper():
            return line.strip()[:60] + ' (у рядку з іншим текстом)'
    return '(не знайдено)'


def verdict(s, want):
    if s == '(не знайдено)':
        return 'НЕ ЗНАЙДЕНО'
    if re.search(r'(\S )(\S )(\S )', s) and want.upper() not in s.upper():
        return 'Р О З Р Я Д К А'
    return 'нормально' if want.upper() in s.upper() else 'інакше'


pdfjs = json.load(open(os.path.join(DIR, 'pdfjs.json'), encoding='utf-8'))
rows = []
for f in sorted(os.listdir(DIR)):
    if not f.endswith('.pdf'):
        continue
    key = f[:-4]
    lang = key.rsplit('-', 1)[1]
    path = os.path.join(DIR, f)
    xp = subprocess.run([PDFTOTEXT, '-enc', 'UTF-8', path, '-'], capture_output=True).stdout.decode('utf-8')
    pm = extract_text(path)
    for what, want in (('заголовок', HEAD[lang]), ("ім'я", NAME[lang])):
        js = pdfjs[key]['heading' if what == 'заголовок' else 'name']
        a, b, c = js, find(xp, want), find(pm, want)
        rows.append((key, what, a, verdict(a, want), b, verdict(b, want), c, verdict(c, want)))

out = ['| шаблон-мова | що | pdf.js | | pdftotext (Xpdf 4.06) | | pdfminer.six | |', '|---|---|---|---|---|---|---|---|']
for r in rows:
    out.append('| ' + ' | '.join(x.replace('|', '/') for x in r) + ' |')
open(os.path.join(DIR, 'result.md'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
summary = {}
for r in rows:
    for tool, v in (('pdf.js', r[3]), ('pdftotext', r[5]), ('pdfminer', r[7])):
        summary.setdefault((tool, r[1]), {}).setdefault(v, 0)
        summary[(tool, r[1])][v] += 1
for k, v in summary.items():
    print(k, v)
sys.stdout.reconfigure(encoding='utf-8')
