# CogniPak — Quick Tap (Game 1)

**Skill:** Speed / Reaction Time (supports quick processing)  
**Stack:** Babylon.js + Vite + TypeScript  
**Status:** Playable MVP (improved)

## Run

```bash
cd /home/zubair/cognipak-games/games/quick-tap
npm install
npm run dev
```
Open the local URL on desktop or phone (same Wi-Fi).

## Build
```bash
npm run build
npm run preview
```

## Current features
- 3D arena (Babylon.js): raised stage, neon rings, pillars with glow orbs, starfield, sky dome + fog, 3-point lighting, shadows, glow layer, particles
- **Real 3D targets:** Kenney Blocky Characters (CC0 GLB) loaded as targets (random character each spawn) with animated pop/bob; procedural bot fallback
- Tap/click targets as fast as possible
- **3-2-1-GO countdown** + practice round (3 targets) before real round
- **Age bands** (5-7 / 8-10 / 11-13 / 14+) adjust speed, target size, round length
- **Game feel:** combo popups, camera shake, hit/miss bursts, SFX (Kenney CC0)
- **Graphics quality toggle:** High graphics (bloom/FXAA/vignette/contrast) on/off
- Metrics: score, hits, misses, false taps, median RT, best RT, avg RT, accuracy
- Session fields: anonymous player ID, "understood instructions" flag, session quality flag
- End screen: stars + safe "practice/support" message (no diagnosis)
- CSV export (includes reaction times) + local history (`localStorage`)
- **PWA:** manifest + icons + service worker (offline after first load)

## Quality/perf notes
- Bundle reduced by using specific Babylon imports: ~451 KB gzip (was ~1.6 MB). Can be reduced further by removing PBR/unused modules and code-splitting.
- Works as static build (`dist/`), ready for GitHub Pages/Netlify.

## Next improvements
- [ ] Replace primitive targets with Quaternius GLB animated characters/models
- [ ] Add PWA manifest + offline (vite-plugin-pwa)
- [ ] Add Urdu/English toggle
- [ ] Add teacher/parent dashboard view + session history screen
- [ ] Add sound on/off + quality toggle (low/med/high)
- [ ] Mobile touch latency calibration note
- [ ] More "juice" (camera shake on miss, combo popups)
- [ ] Export PDF/printable report

## Safety
"Cognitive skills screening/practice tool, not a diagnosis." No clinical claims.
