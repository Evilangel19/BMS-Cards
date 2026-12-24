"""Pictures side by side, to look at them together: python3 tools/real/sheet.py OUT.jpg WIDTH a.jpg b.jpg '|' c.jpg ...   (| starts a new row)"""
import sys
from PIL import Image

out, w, *fs = sys.argv[1:]; w = int(w); rows = [[]]
for f in fs:
    if f == '|': rows.append([]); continue
    i = Image.open(f).convert('RGB'); rows[-1].append(i.resize((w, round(i.height * w / i.width)), Image.LANCZOS))
S = Image.new('RGB', (max(len(r) for r in rows) * (w + 8), sum(max(i.height for i in r) + 8 for r in rows)), (255, 0, 90)); y = 0
for r in rows:
    for k, i in enumerate(r): S.paste(i, (k * (w + 8), y))
    y += max(i.height for i in r) + 8
S.save(out, quality=88); print(out, S.size)
