"""Draws the YapLive mark (a red dot over a smile) into the app's icon PNGs.

The same shapes live in assets/brand/*.svg and src/components/logo.tsx, on a 100-unit
square: dot at (50, 30) radius 11, smile from (22, 50) curving through (50, 86) to (78, 50),
13 wide with round ends. Run from mobile/: python3 scripts/make_brand_icons.py
"""
import math

from PIL import Image, ImageDraw

YELLOW = (255, 210, 31)
INK = (18, 18, 18)
RED = (255, 59, 78)
WHITE = (255, 255, 255)
SS = 4  # draw big, then shrink, for smooth edges


def smile_points(n=240):
    pts = []
    for i in range(n + 1):
        t = i / n
        x = (1 - t) ** 2 * 22 + 2 * (1 - t) * t * 50 + t * t * 78
        y = (1 - t) ** 2 * 50 + 2 * (1 - t) * t * 86 + t * t * 50
        pts.append((x, y))
    return pts


def render(size, *, tile=None, radius=0.0, scale=1.0, ink=INK, red=RED, face=True):
    S = size * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if tile:
        d.rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * radius), fill=tile + (255,))
    if face:
        u = S / 100 * scale
        off = S / 2 - 50 * u
        P = lambda x, y: (off + x * u, off + y * u)
        pts = [P(x, y) for x, y in smile_points()]
        w = 13 * u
        # The stroke as one filled outline: the curve pushed out each side along its normal.
        left, right = [], []
        for i, (x, y) in enumerate(pts):
            ax, ay = pts[max(i - 1, 0)]
            bx, by = pts[min(i + 1, len(pts) - 1)]
            tx, ty = bx - ax, by - ay
            n = (tx * tx + ty * ty) ** 0.5
            nx, ny = -ty / n * w / 2, tx / n * w / 2
            left.append((x + nx, y + ny))
            right.append((x - nx, y - ny))
        d.polygon(left + right[::-1], fill=ink + (255,))
        # Round caps: only the half of each end disc that sticks out past the end, as SVG draws them.
        for (x, y), (px, py) in ((pts[0], pts[1]), (pts[-1], pts[-2])):
            out = math.degrees(math.atan2(y - py, x - px))
            d.pieslice((x - w / 2, y - w / 2, x + w / 2, y + w / 2), out - 90, out + 90, fill=ink + (255,))
        cx, cy = P(50, 30)
        r = 11 * u
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=red + (255,))
    return im.resize((size, size), Image.LANCZOS)


out = 'assets/images/'
render(1024, tile=YELLOW).convert('RGB').save(out + 'icon.png')
# The launch screen shows the whole logo, so the wait while the app loads isn't an empty tile;
# the app then takes over in the same spot and animates it (src/components/launch-intro.tsx).
render(228, tile=YELLOW, radius=230 / 1024).save(out + 'splash-icon.png')
render(48, tile=YELLOW, radius=230 / 1024).save(out + 'favicon.png')
render(512, scale=0.8).save(out + 'android-icon-foreground.png')
Image.new('RGB', (512, 512), YELLOW).save(out + 'android-icon-background.png')
render(432, scale=0.8, ink=WHITE, red=WHITE).save(out + 'android-icon-monochrome.png')
render(96, scale=1.15, ink=WHITE, red=WHITE).save(out + 'notification-icon.png')
print('done')
