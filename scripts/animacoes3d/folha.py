# folha.py saida.png colunas slug... : confere início e fim lado a lado
import sys
from PIL import Image, ImageDraw
out, c, slugs = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
w, h = 640, 480; it = [(s, t) for s in slugs for t in ((0.5,) if 'meio' in out else (0, 0.5, 1) if 'tres' in out else (0, 1))]
W = Image.new('RGB', (w * c, h * -(-len(it) // c)))
for i, (s, t) in enumerate(it):
    im = Image.open(f'teste/{s}-{t}.png').convert('RGB').resize((w, h), Image.LANCZOS); ImageDraw.Draw(im).text((8, 8), f'{s} {t}', 'red'); W.paste(im, (i % c * w, i // c * h))
W.save(out)
