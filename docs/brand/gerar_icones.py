# Gera os ícones PWA a partir da imagem aprovada (brand/EverMetical-app-icon-reference.png copiada como ref.png).
# Mantém o símbolo intacto: só prolonga o fundo e muda o enquadramento. Requer Python 3, numpy, opencv-python, scipy, Pillow.
# Não faz parte da aplicação; serve para reproduzir os ícones (D45).
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi

src = np.array(Image.open('ref.png').convert('RGB')).astype(np.float32)
H, W, _ = src.shape
lum = src.sum(axis=2)

# 1) Máscara do cartão (tudo o que não é o preto exterior), com bordo suave
card = lum > 6
card = ndi.binary_fill_holes(card)
lab, n = ndi.label(card); sizes = ndi.sum(card, lab, range(1, n + 1))
card = lab == (np.argmax(sizes) + 1)
alpha = cv2.GaussianBlur(card.astype(np.float32), (0, 0), 0.8)
alpha[card & (cv2.erode(card.astype(np.uint8), np.ones((5, 5))) > 0)] = 1.0

# 2) Estender o fundo para fora do cartão (cantos e margens) sem tocar no símbolo.
#    Fundo liso estimado por convolução normalizada (a partir do próprio fundo do cartão).
inner = cv2.erode(card.astype(np.uint8), np.ones((25, 25))).astype(bool)
F2 = 4
hs, ws = H // F2, W // F2
src_s = cv2.resize(src, (ws, hs), interpolation=cv2.INTER_AREA)
m_s = cv2.resize(inner.astype(np.float32), (ws, hs), interpolation=cv2.INTER_AREA)
m_s = (m_s > 0.99).astype(np.float32)
# excluir o símbolo (zona central) para o fundo não "herdar" o verde do símbolo
yy, xx = np.mgrid[0:hs, 0:ws]
m_bg = m_s * ((np.abs(xx * F2 - 644) > 360) | (np.abs(yy * F2 - 608) > 370)).astype(np.float32)
smooth = np.zeros_like(src_s)
filled = np.zeros((hs, ws), bool)
for sigma in (6, 12, 24, 48):
    num = cv2.GaussianBlur(src_s * m_bg[..., None], (0, 0), sigma)
    den = cv2.GaussianBlur(m_bg, (0, 0), sigma)[..., None]
    est = num / np.maximum(den, 1e-6)
    ok = (den[..., 0] > 0.05) & ~filled
    smooth[ok] = est[ok]; filled |= ok
smooth = cv2.GaussianBlur(smooth, (0, 0), 3)
smooth = cv2.resize(smooth, (W, H), interpolation=cv2.INTER_CUBIC)
# transição suave no bordo interior do cartão
dist_in = ndi.distance_transform_edt(inner)
w_in = np.clip(dist_in / 20.0, 0, 1)[..., None]
full = src * w_in + smooth * (1 - w_in)
# 3) Localizar o símbolo (em escala 1/4 para ser rápido)
F = 4
small = cv2.resize(full, (W // F, H // F), interpolation=cv2.INTER_AREA)
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61))
bg = np.stack([cv2.morphologyEx(small[..., c], cv2.MORPH_OPEN, k) for c in range(3)], -1)
diff = (small - bg).max(axis=2)
inner_s = cv2.resize(inner.astype(np.uint8), (W // F, H // F), interpolation=cv2.INTER_NEAREST).astype(bool)
sym = (diff > 45) & inner_s
sym = cv2.morphologyEx(sym.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))).astype(bool)
lab, n = ndi.label(sym); sizes = ndi.sum(sym, lab, range(1, n + 1))
keep = [i + 1 for i, s_ in enumerate(sizes) if s_ > 200]
sym = np.isin(lab, keep)
ys, xs = np.where(sym); ys = ys * F + F / 2; xs = xs * F + F / 2
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
rmax = np.sqrt((xs - cx) ** 2 + (ys - cy) ** 2).max() + F
cardbox = np.where(card)
print('cartão', cardbox[1].min(), cardbox[1].max(), cardbox[0].min(), cardbox[0].max())
print('símbolo bbox', x0, y0, x1, y1, 'centro', round(cx), round(cy), 'raio máx', round(rmax))
np.save('meta.npy', np.array([x0, y0, x1, y1, cx, cy, rmax]))
Image.fromarray((sym * 255).astype(np.uint8)).save('dbg_symbol_mask.png')

# Pad generoso para poder recortar fora do cartão (fundo liso prolongado)
PAD = 300
sm_p = np.pad(smooth, ((PAD, PAD), (PAD, PAD), (0, 0)), mode='edge')
sm_p = cv2.GaussianBlur(sm_p, (0, 0), 40)
fullp = sm_p.copy()
wpad = np.zeros(fullp.shape[:2], np.float32); wpad[PAD:PAD+H, PAD:PAD+W] = 1
wpad = cv2.GaussianBlur(wpad, (0, 0), 20)
wpad[PAD+30:PAD+H-30, PAD+30:PAD+W-30] = 1
fp = fullp.copy(); fp[PAD:PAD+H, PAD:PAD+W] = full
fullp = fp * wpad[..., None] + sm_p * (1 - wpad[..., None])
def crop_square(center_x, center_y, side):
    x = int(round(center_x - side / 2)) + PAD; y = int(round(center_y - side / 2)) + PAD
    s = int(round(side))
    return fullp[y:y + s, x:x + s]

def save(arr, size, name, a=None):
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB')
    if a is not None:
        img.putalpha(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)))
    img.resize((size, size), Image.LANCZOS).save(name, optimize=True)

# A) "any": o ícone tal como aprovado (cartão arredondado), cantos transparentes
cb = cardbox; ax0, ax1, ay0, ay1 = cb[1].min(), cb[1].max(), cb[0].min(), cb[0].max()
side = max(ax1 - ax0, ay1 - ay0) + 1
ccx, ccy = (ax0 + ax1) / 2, (ay0 + ay1) / 2
X = int(round(ccx - side / 2)); Y = int(round(ccy - side / 2))
any_rgb = fullp[Y+PAD:Y+PAD+side, X+PAD:X+PAD+side]
any_a = np.pad(alpha, PAD)[Y+PAD:Y+PAD+side, X+PAD:X+PAD+side]
for s in (512, 192):
    save(any_rgb, s, f'icon-{s}.png', any_a)
for s in (48, 32, 16):
    save(any_rgb, s, f'favicon-{s}.png', any_a)

# B) "maskable": quadrado cheio, símbolo dentro do círculo de segurança (raio 40%) com folga: 38%
side_m = rmax / 0.38
m = crop_square(cx, cy, side_m)
for s in (512, 192):
    save(m, s, f'icon-maskable-{s}.png')

# C) apple-touch-icon (iOS arredonda sozinho): quadrado cheio, enquadramento do cartão original
a_side = side * 0.96
save(crop_square(ccx, ccy, a_side), 180, 'apple-touch-icon.png')
print('lado maskable (px origem)', round(side_m), '| lado cartão', side)

# D) favicons: mesmo ícone, enquadramento mais apertado para ler bem em 16–48 px
def rounded_alpha(n, radius_ratio=0.22):
    from PIL import ImageDraw
    big = Image.new('L', (n * 4, n * 4), 0)
    ImageDraw.Draw(big).rounded_rectangle((0, 0, n * 4 - 1, n * 4 - 1), radius=int(n * 4 * radius_ratio), fill=255)
    return np.array(big.resize((n, n), Image.LANCZOS)).astype(np.float32) / 255
fside = int(round(max(x1 - x0, y1 - y0) * 1.14))
fav = crop_square(cx, cy, fside)
for s in (48, 32, 16):
    save(fav, s, f'favicon-{s}.png', rounded_alpha(fside))
