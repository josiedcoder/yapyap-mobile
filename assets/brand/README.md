# YapLive logo

A smile with a red live dot centred above it: near-black `#121212` on yellow `#FFD21F`,
dot `#FF3B4E`. Picked by the user on 2026-12-17 ("Dot on top"). On a 100-unit square the
dot sits at (50, 30) with radius 11, and the smile runs from (22, 50) curving through
(50, 86) to (78, 50), 13 wide with round ends.

These SVGs are the drawings; `scripts/make_brand_icons.py` draws the same shapes into the
PNGs in `../images` (run it from `mobile/` after any change):

- `icon.svg` → `icon.png` (1024, square; iOS and Android round the corners)
- `tile.svg` → `favicon.png` (48)
- `splash.svg` → `splash-icon.png` (228): the empty yellow tile. The launch screen shows it,
  then the app draws the face onto it (`src/components/launch-intro.tsx`)
- `fg.svg` → `android-icon-foreground.png` (512; scaled to sit inside Android's safe
  circle); the background is plain yellow
- `mono.svg` → `android-icon-monochrome.png` (432) and `notif.svg` → `notification-icon.png`
  (96): white on transparent, as Android requires

The in-app mark is the same drawing, in `src/components/logo.tsx`.
