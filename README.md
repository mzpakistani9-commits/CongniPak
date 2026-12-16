# CogniPak Games (Brain Skills PWA)

Professional brain-skills practice games (CogniPak). Safe framing: **practice/screening support, not diagnosis**.

## Games
- `games/quick-tap/` — Speed/Reaction (Game 1) ✅
- `games/focus-finder/` — Attention/Focus Go-NoGo (Game 2) ✅
- `games/remember-it/` — Working memory (Game 3)

## Install on Android or iPhone
Open the [CogniPak web app](https://mzpakistani9-commits.github.io/CongniPak/) in a current browser over HTTPS, then choose **Install CogniPak**. If the browser does not show an install prompt, use its menu and choose **Install app** or **Add to Home screen**. On iPhone/iPad, use Safari's **Share → Add to Home Screen**.

This installs the web app without downloading an APK or enabling Android's “install unknown apps” permission. Android/browser support varies by device; the games also remain available in the browser. The service worker caches the hub and game files as they are visited.

## Run locally
```bash
npm --prefix games/quick-tap run dev
# or
npm --prefix games/focus-finder run dev
# or
npm --prefix games/remember-it run dev
```

## Build
```bash
npm --prefix games/quick-tap run build
npm --prefix games/focus-finder run build
npm --prefix games/remember-it run build
```

The GitHub Pages workflow builds and deploys the hub and three games whenever `main` is updated.

## Tech
- Quick Tap and Focus Finder: Babylon.js 3D games, Vite, TypeScript
- Remember It: touch-friendly sequence memory game
- Installable PWA (web app manifest + service worker)
- CC0 assets: Kenney Blocky Characters (GLB), Kenney UI/SFX
