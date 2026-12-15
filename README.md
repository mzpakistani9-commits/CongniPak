# CogniPak Games (3D Brain Skills PWA)

Professional 3D brain-skills practice games (CogniPak). Safe framing: **practice/screening support, not diagnosis**.

## Games
- `games/quick-tap/` — Speed/Reaction (Game 1) ✅
- `games/focus-finder/` — Attention/Focus Go-NoGo (Game 2) ✅
- Game 3 Remember It — planned

## Run (dev)
```bash
cd games/quick-tap && npm run dev
# or
cd games/focus-finder && npm run dev
```

## Build
```bash
cd games/quick-tap && npm run build
cd games/focus-finder && npm run build
```

## Hub (menu + combined progress report)
Serve the whole folder so games share the same origin/localStorage:
```bash
cd /home/zubair/cognipak-games
python3 -m http.server 8080
# open http://localhost:8080
```

## Tech
- Babylon.js + Vite + TypeScript + PWA (manifest + service worker)
- CC0 assets: Kenney Blocky Characters (GLB), Kenney UI/SFX
