"""Genera la textura de pasto (sin costuras) para el suelo del bosque.
Uso (raiz del proyecto): python3 tools/generar_texturas.py   (requiere numpy y Pillow)"""
import numpy as np
from PIL import Image
S = 512
def fbm(beta, seed):
    r = np.random.default_rng(seed); f = np.fft.fftfreq(S)
    k = np.sqrt(f[:, None] ** 2 + f[None, :] ** 2); k[0, 0] = 1
    spec = (r.normal(size=(S, S)) + 1j * r.normal(size=(S, S))) / k ** (beta / 2 + 0.5); spec[0, 0] = 0
    n = np.real(np.fft.ifft2(spec)); return (n - n.min()) / (n.max() - n.min())
g = 0.45 * fbm(2.4, 1) + 0.35 * fbm(1.3, 2) + 0.2 * fbm(0.3, 3)       # manchas + hojas finas
patch = fbm(3.0, 4)                                                    # zonas mas claras/oscuras
rgb = np.stack([55 + g * 70 + patch * 25, 110 + g * 95 + patch * 30, 40 + g * 45], -1)
Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save("assets/textures/pasto.jpg", quality=90)
print("Textura generada: assets/textures/pasto.jpg")
