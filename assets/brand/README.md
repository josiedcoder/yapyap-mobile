# YapLive logo

A lowercase **y** with a red live dot on its tip: near-black `#121212` on yellow `#FFD21F`,
dot `#FF3B4E`. The y is Bricolage Grotesque ExtraBold (the app's heading font, open
licence), turned into an outline so it needs no font. The name next to it is "YapLive"
in the same font.

These SVGs are the sources for the PNGs in `../images`:

- `icon.svg` → `icon.png` (1024, square; iOS and Android round the corners)
- `tile.svg` → `splash-icon.png` (228) and `favicon.png` (48)
- `fg.svg` → `android-icon-foreground.png` (512; scaled to sit inside Android's safe
  circle); the background is plain yellow
- `mono.svg` → `android-icon-monochrome.png` (432) and `notif.svg` → `notification-icon.png`
  (96): white on transparent, as Android requires, with a small gap around the dot so it
  doesn't merge into the y

The in-app mark is the same drawing, in `src/components/logo.tsx`.
