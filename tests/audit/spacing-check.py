"""
Допоміжний скрипт аудиту PDF-10: перевіряє PDF із tmp/audit-out/spacing/exp/ трьома програмами
(pdf.js — з pdfjs.json, pdftotext Xpdf, pdfminer.six) і для кожного значення розрядки рахує,
скільки рядків (заголовок × розмір) скопійовано без зайвих пробілів між літерами.
Запуск (після tests/audit/spacing-experiment.ts): python tests/audit/spacing-check.py
"""
import json
import os
import re
import subprocess
import sys

from pdfminer.high_level import extract_text

sys.stdout.reconfigure(encoding='utf-8')
DIR = 'tmp/audit-out/spacing/exp'
PDFTOTEXT = os.environ.get('PDFTOTEXT', r'C:\Program Files\Git\ucrt64\bin\pdftotext.exe')
data = json.load(open(os.path.join(DIR, 'pdfjs.json'), encoding='utf-8'))
lines, styles = data['lines'], data['styles']


def norm(t):
    # переноси рядків і кілька пробілів — як один пробіл (pdftotext склеює сусідні рядки в абзац)
    return ' ' + re.sub(r'\s+', ' ', t) + ' '


def bad(text):
    """Рядки, яких немає в тексті дослівно (з одним пробілом між словами)."""
    t = norm(text)
    return [l for l in lines if ' ' + l + ' ' not in t]


keys = sorted(data['pdfjs'], key=lambda k: tuple(float(x) for x in re.match(r'sp([\d.]+)-s(\d+)', k).groups()))
result = {}
for key in keys:
    path = os.path.join(DIR, key + '.pdf')
    xp = subprocess.run([PDFTOTEXT, '-enc', 'UTF-8', path, '-'], capture_output=True).stdout.decode('utf-8')
    pm = extract_text(path)
    result[key] = {tool: bad(t) for tool, t in (('pdf.js', data['pdfjs'][key]), ('pdftotext', xp), ('pdfminer', pm))}
json.dump(result, open(os.path.join(DIR, 'result.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# таблиця: розрядка × стиль, у клітинці — скільки рядків зламано (pdf.js / pdftotext / pdfminer)
head = 'розрядка | ' + ' | '.join(f"{s['fontSize']}{'b' if s['bold'] else ''}" for s in styles)
print(head)
for sp in sorted({re.match(r'sp([\d.]+)', k).group(1) for k in keys}, key=float):
    cells = []
    for i in range(len(styles)):
        r = result.get(f'sp{sp}-s{i}')
        if r is None:
            cells.append('-')
            continue
        cells.append('/'.join(str(len(r[t])) for t in ('pdf.js', 'pdftotext', 'pdfminer')))
    print(f'{sp:8} | ' + ' | '.join(cells))
