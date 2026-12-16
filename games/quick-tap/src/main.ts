import './style.css';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Node } from '@babylonjs/core/node';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import { Animation } from '@babylonjs/core/Animations/animation';
import { QuadraticEase, EasingFunction, BackEase } from '@babylonjs/core/Animations/easing';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Animations/animatable';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';

// ---------- DOM ----------
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const overlay = document.getElementById('overlay') as HTMLDivElement;
const resultsEl = document.getElementById('results') as HTMLDivElement;
const hud = document.getElementById('hud') as HTMLDivElement;
const scoreEl = document.getElementById('score')!;
const streakEl = document.getElementById('streak')!;
const timeEl = document.getElementById('time')!;
const rtEl = document.getElementById('rt')!;
const modeBadge = document.getElementById('mode-badge')!;
const startBtn = document.getElementById('start-btn') as HTMLButtonElement;
const againBtn = document.getElementById('again-btn') as HTMLButtonElement;
const exportBtn = document.getElementById('export-btn') as HTMLButtonElement;
const playerIdInput = document.getElementById('player-id') as HTMLInputElement;
const understoodInput = document.getElementById('understood') as HTMLInputElement;
const countdownEl = document.getElementById('countdown') as HTMLDivElement;
const countdownText = document.getElementById('countdown-text') as HTMLElement;
const floatLayer = document.getElementById('float-layer') as HTMLDivElement;

// ---------- Age config ----------
type AgeBand = '5-7' | '8-10' | '11-13' | '14+';
type AgeConfig = { roundSeconds: number; spawnMin: number; spawnMax: number; lifetime: number; targetScale: number; label: string };
const AGE_CONFIG: Record<AgeBand, AgeConfig> = {
  '5-7':   { roundSeconds: 25, spawnMin: 800,  spawnMax: 1400, lifetime: 2600, targetScale: 1.25, label: 'Ages 5-7 (Easy)' },
  '8-10':  { roundSeconds: 30, spawnMin: 600,  spawnMax: 1150, lifetime: 1900, targetScale: 1.0,  label: 'Ages 8-10' },
  '11-13': { roundSeconds: 30, spawnMin: 450,  spawnMax: 900,  lifetime: 1500, targetScale: 0.92, label: 'Ages 11-13' },
  '14+':   { roundSeconds: 35, spawnMin: 350,  spawnMax: 750,  lifetime: 1200, targetScale: 0.85, label: 'Ages 14+' },
};
let selectedAge: AgeBand = '8-10';
const getConfig = () => AGE_CONFIG[selectedAge];

type ThemeName = 'space' | 'jungle' | 'sunset';
const THEMES: Record<ThemeName, { fog: Color3; clear: Color4; ground: Color3; platform: Color3; ring: Color3; accent: Color3; hemi: Color3; dir: Color3; glow: number }> = {
  space:  { fog: new Color3(0.07,0.04,0.18), clear: new Color4(0.04,0.02,0.12,1), ground: new Color3(0.14,0.10,0.34), platform: new Color3(0.22,0.16,0.48), ring: new Color3(0.45,0.25,1.0), accent: new Color3(0.2,1.0,0.8), hemi: new Color3(0.9,0.9,1.0), dir: new Color3(1,0.95,0.88), glow: 0.85 },
  jungle: { fog: new Color3(0.05,0.14,0.08), clear: new Color4(0.03,0.10,0.06,1), ground: new Color3(0.10,0.22,0.12), platform: new Color3(0.16,0.32,0.18), ring: new Color3(0.3,0.9,0.4), accent: new Color3(1.0,0.9,0.3), hemi: new Color3(0.85,1.0,0.85), dir: new Color3(1,0.98,0.85), glow: 0.7 },
  sunset: { fog: new Color3(0.20,0.08,0.10), clear: new Color4(0.14,0.05,0.10,1), ground: new Color3(0.28,0.12,0.18), platform: new Color3(0.42,0.20,0.26), ring: new Color3(1.0,0.55,0.25), accent: new Color3(1.0,0.85,0.4), hemi: new Color3(1.0,0.85,0.8), dir: new Color3(1,0.8,0.6), glow: 0.8 },
};
let selectedTheme: ThemeName = 'space';
let soundOn = true;
let hq = true; // high-quality toggle (bloom/FXAA)
let musicOn = true; // background music toggle
let audioContext: any = null;

// Phase 2: Game Feel
let combo = 0; // current combo streak
let maxCombo = 0; // best combo ever
let scoreMultiplier = 1; // current score multiplier
let perfectRound = false; // perfect round bonus flag
let perfectBonus = 0; // perfect round bonus amount
let deferredInstallPrompt: any = null;
let cameraShake = 0;
const floatParticles: any[] = [];
let hitParticleSystem: ParticleSystem | null = null;

type GameMode = 'classic' | 'challenge';
let selectedMode: GameMode = 'classic';
let currentRule: 'green' | 'red' = 'green'; // which color to tap
let adaptive = 1.0; // <1 faster, >1 slower
let recentResults: boolean[] = [];

document.querySelectorAll<HTMLButtonElement>('.age-btn[data-age]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.age-btn[data-age]').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedAge = (btn.dataset.age as AgeBand) || '8-10';
    saveSettings();
  });
});

document.querySelectorAll<HTMLButtonElement>('.theme-btn[data-theme]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.theme-btn[data-theme]').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedTheme = (btn.dataset.theme as ThemeName) || 'space';
    applyTheme();
    saveSettings();
  });
});

document.querySelectorAll<HTMLButtonElement>('.mode-btn[data-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn[data-mode]').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedMode = (btn.dataset.mode as GameMode) || 'classic';
    saveSettings();
  });
});

function saveSettings() {
  try { localStorage.setItem('cognipak_focusfinder_settings', JSON.stringify({
    age: selectedAge, theme: selectedTheme, sound: soundOn, mode: selectedMode,
    hq: (document.getElementById('high-quality') as HTMLInputElement | null)?.checked ?? true,
    playerId: (document.getElementById('player-id') as HTMLInputElement | null)?.value ?? '',
  })); } catch {}
}
function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem('cognipak_focusfinder_settings') || 'null');
    if (!s) return;
    if (s.age) { selectedAge = s.age; document.querySelectorAll('.age-btn[data-age]').forEach(b => b.classList.toggle('selected', (b as HTMLElement).dataset.age === s.age)); }
    if (s.theme) { selectedTheme = s.theme; document.querySelectorAll('.theme-btn[data-theme]').forEach(b => b.classList.toggle('selected', (b as HTMLElement).dataset.theme === s.theme)); }
    if (s.mode) { selectedMode = s.mode; document.querySelectorAll('.mode-btn[data-mode]').forEach(b => b.classList.toggle('selected', (b as HTMLElement).dataset.mode === s.mode)); }
    if (typeof s.sound === 'boolean') { soundOn = s.sound; const el = document.getElementById('sound-on') as HTMLInputElement | null; if (el) el.checked = s.sound; }
    if (typeof s.hq === 'boolean') { const el = document.getElementById('high-quality') as HTMLInputElement | null; if (el) el.checked = s.hq; }
    if (s.playerId) { const el = document.getElementById('player-id') as HTMLInputElement | null; if (el) el.value = s.playerId; }
  } catch {}
}

function updateRuleBanner() {
  const el = document.getElementById('rule-banner');
  if (!el) return;
  if (selectedMode === 'classic') {
    el.textContent = 'TAP GREEN • AVOID RED';
    el.className = 'rule-banner go-green';
  } else {
    if (currentRule === 'green') { el.textContent = 'RULE: TAP GREEN • AVOID RED'; el.className = 'rule-banner go-green'; }
    else { el.textContent = 'RULE SWITCH: TAP RED • AVOID GREEN'; el.className = 'rule-banner go-red'; }
  }
}

function maybeSwitchRule() {
  if (selectedMode !== 'challenge') { currentRule = 'green'; updateRuleBanner(); return; }
  // 25% chance to switch rule on each spawn, or force switch every so often
  if (Math.random() < 0.28) {
    currentRule = currentRule === 'green' ? 'red' : 'green';
    playSfx('switch', 0.25);
    popupAtTarget(new Vector3(0,1,0), currentRule === 'green' ? 'RULE: TAP GREEN' : 'RULE: TAP RED', currentRule === 'green' ? '' : 'miss');
  }
  updateRuleBanner();
}

function recordAdaptive(correct: boolean) {
  recentResults.push(correct);
  if (recentResults.length > 8) recentResults.shift();
  if (recentResults.length < 4) return;
  const acc = recentResults.filter(Boolean).length / recentResults.length;
  // if doing well, speed up; if struggling, slow down
  if (acc >= 0.85) adaptive = Math.max(0.72, adaptive - 0.04);
  else if (acc <= 0.55) adaptive = Math.min(1.25, adaptive + 0.05);
}

// ---------- Audio (Kenney CC0) ----------
const assetUrl = (path: string) => new URL(path, document.baseURI).href;
const sfx = {
  hit: new Audio(assetUrl('sfx/confirmation_002.ogg')),
  miss: new Audio(assetUrl('sfx/error_005.ogg')),
  pop: new Audio(assetUrl('sfx/select_002.ogg')),
  start: new Audio(assetUrl('sfx/switch_003.ogg')),
  switch: new Audio(assetUrl('sfx/switch_003.ogg')),
  done: new Audio(assetUrl('sfx/glass_004.ogg')),
  click: new Audio(assetUrl('sfx/click_003.ogg')),
};
function playSfx(name: keyof typeof sfx, volume = 0.5) {
  if (!soundOn) return;
  try { const a = sfx[name].cloneNode() as HTMLAudioElement; a.volume = volume; void a.play(); } catch {}
}

// ---------- Constants ----------
const LANES = [-2.4, 0, 2.4];
const Z_ROWS = [1.6, 0, -1.6];

// ---------- State ----------
type RoundResult = {
  date: string; playerId: string; ageBand: AgeBand; mode: GameMode; understoodInstructions: boolean; practiceDone: boolean;
  score: number; hits: number; misses: number; falseTaps: number; correctRejections: number;
  medianRtMs: number | null; bestRtMs: number | null; avgRtMs: number | null; accuracyPct: number;
  reactionTimesMs: number[]; sessionQuality: string; perfectRound?: boolean;
};
let engine!: Engine; let scene!: Scene; let shadowGen!: ShadowGenerator; let glow!: GlowLayer;
let ground!: Mesh; let cam!: ArcRotateCamera;
let targetBodyMat!: StandardMaterial; let targetAccentMat!: StandardMaterial; let eyeMat!: StandardMaterial;

let running = false; let practiceMode = false; let practiceHits = 0; const practiceTarget = 3;
let score = 0; let streak = 0; let hits = 0; let misses = 0; let falseTaps = 0; let correctRejections = 0;
let reactionTimes: number[] = []; let roundEndsAt = 0;
let spawnTimer: number | null = null; let countdownTimer: number | null = null;
let activeTarget: { root: TransformNode; spawnedAt: number; timeout: number; alive: boolean; isTrap: boolean } | null = null;
let commissionErrors = 0; // tapped trap
let omissionErrors = 0;   // missed correct target
let lastResult: RoundResult | null = null;
let shake = 0;
let pipelineRef: any = null;

// GLB models (Kenney Blocky Characters, CC0)
const MODEL_FILES = ['character-a.glb','character-b.glb','character-c.glb','character-e.glb','character-g.glb','character-i.glb'];
let modelContainers: any[] = [];
let modelsReady = false;

async function preloadModels() {
  try {
    modelContainers = await Promise.all(
      MODEL_FILES.map(f => SceneLoader.LoadAssetContainerAsync(assetUrl('models/'), f, scene))
    );
    // hide originals
    modelContainers.forEach(c => c.removeAllFromScene());
    modelsReady = modelContainers.length > 0;
  } catch (e) {
    console.warn('Model preload failed, using procedural targets', e);
    modelsReady = false;
  }
}

// ---------- Utils ----------
function median(values: number[]): number | null { if (!values.length) return null; const s=[...values].sort((a,b)=>a-b); const m=Math.floor(s.length/2); return s.length%2?s[m]:Math.round((s[m-1]+s[m])/2); }
function avg(values: number[]): number | null { if (!values.length) return null; return Math.round(values.reduce((a,b)=>a+b,0)/values.length); }
function randPick<T>(arr: T[]): T { return arr[Math.floor(Math.random()*arr.length)]; }
function randRange(min: number, max: number) { return min + Math.random()*(max-min); }

function showFloat(text: string, x: number, y: number, cls = '') {
  const el = document.createElement('div');
  el.className = `float-pop ${cls}`.trim();
  el.textContent = text;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  floatLayer.appendChild(el);
  window.setTimeout(() => el.remove(), 950);
}
function popupAtTarget(_worldPos: Vector3, text: string, cls = '') {
  const x = window.innerWidth / 2 + (Math.random() * 120 - 60);
  const y = window.innerHeight * 0.42 + (Math.random() * 40 - 20);
  showFloat(text, x, y, cls);
}


// ---------- Scene ----------
function makeMat(name: string, diffuse: Color3, emissive: Color3, alpha = 1) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = diffuse; m.emissiveColor = emissive; m.specularColor = new Color3(0.2,0.2,0.2); m.alpha = alpha;
  return m;
}

function createScene(): Scene {
  engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, antialias: true });
  scene = new Scene(engine);
  scene.clearColor = new Color4(0.04, 0.02, 0.12, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.010;
  scene.fogColor = new Color3(0.07, 0.04, 0.18);

  cam = new ArcRotateCamera('cam', -Math.PI / 2, Math.PI / 3.3, 12.5, new Vector3(0, 0.6, 0), scene);
  cam.lowerRadiusLimit = 10; cam.upperRadiusLimit = 16;
  cam.lowerBetaLimit = Math.PI / 6; cam.upperBetaLimit = Math.PI / 2.2;
  cam.inputs.clear(); cam.attachControl(canvas, false);

  const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.65; hemi.diffuse = new Color3(0.9, 0.9, 1.0); hemi.groundColor = new Color3(0.25, 0.15, 0.5);

  const dir = new DirectionalLight('dir', new Vector3(-0.5, -1, 0.5), scene);
  dir.position = new Vector3(6, 12, -6); dir.intensity = 1.2; dir.diffuse = new Color3(1, 0.95, 0.88);
  shadowGen = new ShadowGenerator(1024, dir);
  shadowGen.useBlurExponentialShadowMap = true; shadowGen.blurKernel = 16; shadowGen.darkness = 0.32;

  // accent lights for "studio" look
  const fill = new PointLight('fill', new Vector3(-6, 3, 4), scene);
  fill.intensity = 0.35; fill.diffuse = new Color3(0.4, 0.7, 1);
  const rim = new PointLight('rim', new Vector3(6, 4, -4), scene);
  rim.intensity = 0.35; rim.diffuse = new Color3(1, 0.5, 0.8);

  glow = new GlowLayer('glow', scene, { mainTextureSamples: 2 });
  glow.intensity = 0.85;

  // Hit particle system
  hitParticleSystem = new ParticleSystem('hitParticles', 50, scene);
  const hitTex = new DynamicTexture('hitTex', 64, scene, false);
  const hitCtx = hitTex.getContext();
  const hitGrd = hitCtx.createRadialGradient(32,32,0,32,32,32);
  hitGrd.addColorStop(0, 'rgba(255,255,255,1)');
  hitGrd.addColorStop(1, 'rgba(255,255,255,0)');
  hitCtx.fillStyle = hitGrd; hitTex.update();
  hitParticleSystem.particleTexture = hitTex;
  hitParticleSystem.minEmitBox = new Vector3(-0.5, 0, -0.5);
  hitParticleSystem.maxEmitBox = new Vector3(0.5, 0.5, 0.5);
  hitParticleSystem.color1 = new Color4(1, 0.9, 0.3, 1);
  hitParticleSystem.color2 = new Color4(1, 0.6, 0.1, 1);
  hitParticleSystem.colorDead = new Color4(0, 0, 0, 0);
  hitParticleSystem.minSize = 0.1;
  hitParticleSystem.maxSize = 0.5;
  hitParticleSystem.minLifeTime = 0.2;
  hitParticleSystem.maxLifeTime = 1.0;
  hitParticleSystem.emitRate = 0;
  hitParticleSystem.gravity = new Vector3(0, -0.5, 0);

  // Post-processing (polish)
  try {
    const pipeline = new DefaultRenderingPipeline('pipeline', true, scene, [cam]);
    pipeline.samples = 2;
    pipeline.fxaaEnabled = hq;
    pipeline.bloomEnabled = hq;
    pipeline.bloomThreshold = hq ? 0.75 : 1.0;
    pipeline.bloomWeight = hq ? 0.25 : 0.1;
    pipeline.bloomKernel = hq ? 32 : 16;
    pipeline.bloomScale = hq ? 0.5 : 0.3;
    pipeline.imageProcessingEnabled = true;
    if (pipeline.imageProcessing) {
      pipeline.imageProcessing.contrast = hq ? 1.15 : 1.0;
      pipeline.imageProcessing.exposure = hq ? 1.05 : 1.2;
      pipeline.imageProcessing.vignetteEnabled = hq;
      pipeline.imageProcessing.vignetteWeight = hq ? 1.5 : 0.5;
      pipeline.imageProcessing.vignetteColor = hq ? new Color4(0, 0, 0, 1) : new Color4(0, 0, 0, 0);
    }
    pipelineRef = pipeline;
  } catch (e) { console.warn('Pipeline not available', e); }

  // Sky dome
  const sky = MeshBuilder.CreateSphere('sky', { diameter: 90, segments: 16, sideOrientation: Mesh.BACKSIDE }, scene);
  const skyMat = new StandardMaterial('skyMat', scene);
  skyMat.backFaceCulling = false; skyMat.disableLighting = true;
  skyMat.emissiveColor = new Color3(0.10, 0.05, 0.28); skyMat.diffuseColor = new Color3(0,0,0);
  sky.material = skyMat;

  // Stars
  const starMat = makeMat('starMat', new Color3(1,1,1), new Color3(1,1,0.9));
  for (let i=0;i<80;i++) {
    const s = MeshBuilder.CreateSphere(`star${i}`, { diameter: randRange(0.03,0.09), segments: 4 }, scene);
    const a = Math.random()*Math.PI*2; const r = randRange(12,35); const y = randRange(4,18);
    s.position = new Vector3(Math.cos(a)*r, y, Math.sin(a)*r - 5);
    s.material = starMat;
  }

  // Ground
  ground = MeshBuilder.CreateGround('ground', { width: 30, height: 20 }, scene);
  const groundMat = new PBRMaterial('groundMat', scene);
  groundMat.albedoColor = new Color3(0.14, 0.10, 0.34);
  groundMat.metallic = 0.05; groundMat.roughness = 0.85;
  ground.material = groundMat; ground.receiveShadows = true;

  // Main platform (raised stage)
  const platform = MeshBuilder.CreateCylinder('platform', { diameter: 10.5, height: 0.25, tessellation: 64 }, scene);
  platform.position.y = 0.12;
  const platMat = new PBRMaterial('platMat', scene);
  platMat.albedoColor = new Color3(0.22, 0.16, 0.48); platMat.metallic = 0.1; platMat.roughness = 0.6;
  platform.material = platMat; platform.receiveShadows = true;

  const platformEdge = MeshBuilder.CreateTorus('platformEdge', { diameter: 10.5, thickness: 0.12, tessellation: 64 }, scene);
  platformEdge.position.y = 0.24;
  platformEdge.material = makeMat('edgeMat', new Color3(0.3,0.2,0.6), new Color3(0.35,0.25,0.9));

  // Rings
  const ring = MeshBuilder.CreateTorus('ring', { diameter: 7.2, thickness: 0.07, tessellation: 72 }, scene);
  ring.position.y = 0.28; ring.material = makeMat('ringMat', new Color3(0.4,0.2,0.8), new Color3(0.45,0.25,1.0), 0.8);
  const ring2 = MeshBuilder.CreateTorus('ring2', { diameter: 4.2, thickness: 0.05, tessellation: 72 }, scene);
  ring2.position.y = 0.28; ring2.material = makeMat('ring2Mat', new Color3(0.2,0.8,0.7), new Color3(0.2,0.9,0.7), 0.7);

  // Lane pads
  for (const x of LANES) {
    for (const z of Z_ROWS) {
      const pad = MeshBuilder.CreateCylinder(`pad-${x}-${z}`, { diameter: 1.35, height: 0.08, tessellation: 32 }, scene);
      pad.position = new Vector3(x, 0.29, z);
      const padMat = new StandardMaterial(`padMat-${x}-${z}`, scene);
      padMat.diffuseColor = new Color3(0.28, 0.22, 0.58);
      padMat.emissiveColor = new Color3(0.10, 0.07, 0.22);
      padMat.specularColor = new Color3(0.4,0.4,0.6);
      padMat.alpha = 0.95;
      pad.material = padMat; pad.receiveShadows = true;

      const padRing = MeshBuilder.CreateTorus(`padR-${x}-${z}`, { diameter: 1.35, thickness: 0.03, tessellation: 32 }, scene);
      padRing.position = new Vector3(x, 0.34, z);
      padRing.material = makeMat(`padRM-${x}-${z}`, new Color3(0.3,0.5,0.9), new Color3(0.2,0.35,0.8), 0.5);
    }
  }

  // Decorative pillars + orbs
  const pillarMat = new PBRMaterial('pillarMat', scene);
  pillarMat.albedoColor = new Color3(0.25, 0.18, 0.55); pillarMat.metallic = 0.2; pillarMat.roughness = 0.5;
  [[-6, -3], [6,-3], [-6,3], [6,3]].forEach((p, i) => {
    const pillar = MeshBuilder.CreateCylinder(`pillar${i}`, { diameter: 0.35, height: 2.2, tessellation: 16 }, scene);
    pillar.position = new Vector3(p[0], 1.1, p[1]); pillar.material = pillarMat;
    shadowGen.addShadowCaster(pillar);
    const orb = MeshBuilder.CreateSphere(`orb${i}`, { diameter: 0.35, segments: 16 }, scene);
    orb.position = new Vector3(p[0], 2.35, p[1]);
    orb.material = makeMat(`orbM${i}`, new Color3(0.2,0.9,0.8), new Color3(0.2,1.0,0.8));
    orb.metadata = { floatPhase: i * 1.2, baseY: 2.35 };
  });

  // Floating crystals
  const crystalMat = makeMat('crystalMat', new Color3(0.5,0.3,1), new Color3(0.35,0.2,0.8), 0.55);
  [[-5.5,1.6,-2.5],[5.5,1.9,-2],[-4.5,1.2,3.8],[4.8,1.4,3.5],[0,2.8,-5.5],[-2,1.0,-4.5],[2.5,1.3,5]].forEach((p,i)=>{
    const c = MeshBuilder.CreatePolyhedron(`crystal-${i}`, { type: 1, size: 0.22 + (i%3)*0.08 }, scene);
    c.position = new Vector3(p[0],p[1],p[2]); c.material = crystalMat; c.rotation = new Vector3(i*0.4,i*0.7,0);
    c.metadata = { floatPhase: i*0.9, baseY: p[1] };
  });

  // Target materials (cute bot)
  targetBodyMat = new StandardMaterial('targetBodyMat', scene);
  targetBodyMat.diffuseColor = new Color3(0.25, 0.95, 0.72);
  targetBodyMat.emissiveColor = new Color3(0.18, 0.75, 0.55);
  targetBodyMat.specularColor = new Color3(1,1,1); targetBodyMat.specularPower = 64;

  targetAccentMat = new StandardMaterial('targetAccentMat', scene);
  targetAccentMat.diffuseColor = new Color3(1, 0.85, 0.35);
  targetAccentMat.emissiveColor = new Color3(0.9, 0.7, 0.2);

  eyeMat = new StandardMaterial('eyeMat', scene);
  eyeMat.diffuseColor = new Color3(0.05,0.05,0.1);
  eyeMat.emissiveColor = new Color3(0.1,0.1,0.2);

  createAmbientParticles();
  window.addEventListener('resize', () => engine.resize());

  scene.onPointerDown = (_evt, pickResult) => {
    if (!running) return;
    if (pickResult.hit && pickResult.pickedMesh) {
      let node: Node | null = pickResult.pickedMesh;
      let isTarget = false;
      while (node) {
        if (node.metadata?.isTarget) {
          isTarget = true;
          break;
        }
        node = node.parent;
      }
      if (isTarget) { handleHit(); return; }
    }
    if (activeTarget && activeTarget.alive) {
      showFloat('Tap a target', window.innerWidth/2, window.innerHeight*0.45);
    }
  };

  return scene;
}

// ---------- FX ----------
function createAmbientParticles() {
  const ps = new ParticleSystem('ambient', 220, scene);
  const tex = new DynamicTexture('pTex', 64, scene, false);
  const ctx = tex.getContext();
  const grd = ctx.createRadialGradient(32,32,2,32,32,30);
  grd.addColorStop(0,'rgba(255,255,255,1)'); grd.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle = grd; ctx.fillRect(0,0,64,64); tex.update();
  ps.particleTexture = tex; ps.emitter = new Vector3(0,3,0);
  ps.minEmitBox = new Vector3(-8,0,-6); ps.maxEmitBox = new Vector3(8,5,6);
  ps.color1 = new Color4(0.8,0.7,1,0.28); ps.color2 = new Color4(0.4,1,0.8,0.18); ps.colorDead = new Color4(0,0,0,0);
  ps.minSize=0.02; ps.maxSize=0.13; ps.minLifeTime=2; ps.maxLifeTime=5; ps.emitRate=26;
  ps.gravity = new Vector3(0,0.015,0);
  ps.direction1 = new Vector3(-0.1,0.2,-0.1); ps.direction2 = new Vector3(0.1,0.4,0.1);
  ps.start();
}

function burstAt(position: Vector3, good: boolean) {
  const ps = new ParticleSystem('burst', 90, scene);
  const tex = new DynamicTexture('bTex', 64, scene, false);
  const ctx = tex.getContext();
  const grd = ctx.createRadialGradient(32,32,2,32,32,30);
  grd.addColorStop(0,'rgba(255,255,255,1)'); grd.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle = grd; ctx.fillRect(0,0,64,64); tex.update();
  ps.particleTexture = tex; ps.emitter = position.clone();
  ps.minEmitBox = new Vector3(-0.1,-0.1,-0.1); ps.maxEmitBox = new Vector3(0.1,0.1,0.1);
  if (good) { ps.color1 = new Color4(0.35,1,0.7,1); ps.color2 = new Color4(1,0.9,0.35,1); }
  else { ps.color1 = new Color4(1,0.35,0.35,1); ps.color2 = new Color4(1,0.6,0.2,1); }
  ps.colorDead = new Color4(0,0,0,0);
  ps.minSize=0.05; ps.maxSize=0.28; ps.minLifeTime=0.25; ps.maxLifeTime=0.7;
  ps.emitRate=220; ps.gravity = new Vector3(0,-2.5,0);
  ps.direction1 = new Vector3(-1.8,1.5,-1.8); ps.direction2 = new Vector3(1.8,2.8,1.8);
  ps.targetStopDuration = 0.12; ps.disposeOnStop = true; ps.start();
}

function pulseGround(good: boolean) {
  const mat = ground.material as PBRMaterial;
  const base = new Color3(0.14, 0.10, 0.34);
  mat.albedoColor = good ? new Color3(0.10, 0.32, 0.24) : new Color3(0.34, 0.10, 0.12);
  window.setTimeout(() => { mat.albedoColor = base; }, 120);
}

function animateY(mesh: TransformNode, fromY: number, toY: number, duration = 160) {
  const ease = new BackEase(0.6); ease.setEasingMode(EasingFunction.EASINGMODE_EASEOUT);
  const a = new Animation('popY','position.y',60,Animation.ANIMATIONTYPE_FLOAT,Animation.ANIMATIONLOOPMODE_CONSTANT);
  a.setKeys([{frame:0,value:fromY},{frame:100,value:toY}]); a.setEasingFunction(ease);
  scene.beginDirectAnimation(mesh,[a],0,100,false, 100/(duration/16.67));
}
function animateScale(mesh: TransformNode, from: number, to: number, duration = 140) {
  const ease = new QuadraticEase(); ease.setEasingMode(EasingFunction.EASINGMODE_EASEOUT);
  const keys = [{frame:0,value:from},{frame:100,value:to}];
  const anims = ['scaling.x','scaling.y','scaling.z'].map(prop => {
    const a = new Animation(prop,prop,60,Animation.ANIMATIONTYPE_FLOAT,Animation.ANIMATIONLOOPMODE_CONSTANT);
    a.setKeys(keys); a.setEasingFunction(ease); return a;
  });
  scene.beginDirectAnimation(mesh, anims, 0, 100, false, 100/(duration/16.67));
}

// ---------- Targets (GLB models + fallback) ----------
function disposeActiveTarget() {
  if (!activeTarget) return;
  window.clearTimeout(activeTarget.timeout);
  const root = activeTarget.root; activeTarget = null;
  animateScale(root, root.scaling.x || 1, 0.01, 100);
  window.setTimeout(() => { root.getChildMeshes().forEach(m=>m.dispose()); root.dispose(); }, 120);
}

function spawnTarget() {
  if (!running || (activeTarget && activeTarget.alive)) return;
  const cfg = getConfig();
  const x = randPick(LANES); const z = randPick(Z_ROWS);
  maybeSwitchRule();
  const isRed = Math.random() < 0.40; // 40% red, 60% green
  const isTrap = (currentRule === 'green') ? isRed : !isRed; // trap = don't tap

  const root = new TransformNode('targetRoot', scene);
  root.position = new Vector3(x, -0.8, z);
  root.metadata = { isTarget: true, isTrap };

  let usedModel = false;
  if (modelsReady && modelContainers.length > 0) {
    try {
      const container = randPick(modelContainers);
      const inst = container.instantiateModelsToScene((name: string) => name + '_' + Math.random().toString(36).slice(2,6), false);
      const nodes = inst.rootNodes || [];
      if (nodes.length > 0) {
        nodes.forEach((n: any) => {
          n.parent = root;
          // tag all meshes
          (n.getChildMeshes ? n.getChildMeshes() : []).forEach((m: any) => { m.metadata = { isTarget: true }; m.isPickable = true; shadowGen.addShadowCaster(m); });
          if (n.metadata !== undefined) n.metadata.isTarget = true;
        });
        // Also tag any direct meshes
        root.getChildMeshes().forEach(m => { m.metadata = { isTarget: true }; m.isPickable = true; });
        // Kenney blocky characters are small; scale up nicely
        const s = 0.85 * cfg.targetScale;
        root.scaling = new Vector3(s, s, s);
        // face camera direction a bit
        root.rotation = new Vector3(0, Math.PI + randRange(-0.35, 0.35), 0);
        usedModel = true;
      }
    } catch (e) {
      console.warn('model spawn failed, fallback', e);
      usedModel = false;
    }
  }

  if (!usedModel) {
    // fallback cute bot
    const s = cfg.targetScale;
    root.scaling = new Vector3(s, s, s);
    const body = MeshBuilder.CreateSphere('body', { diameter: 0.95, segments: 20 }, scene);
    body.parent = root; body.position.y = 0.75; body.material = targetBodyMat; body.metadata = { isTarget: true };
    shadowGen.addShadowCaster(body);
    const belly = MeshBuilder.CreateSphere('belly', { diameter: 0.55, segments: 16 }, scene);
    belly.parent = root; belly.position = new Vector3(0, 0.72, 0.25); belly.material = targetAccentMat; belly.metadata = { isTarget: true };
    [-0.16, 0.16].forEach((ex, i) => {
      const eyeWhite = MeshBuilder.CreateSphere(`ew${i}`, { diameter: 0.18, segments: 10 }, scene);
      eyeWhite.parent = root; eyeWhite.position = new Vector3(ex, 0.86, 0.42);
      const ewMat = new StandardMaterial(`ewm${i}`, scene); ewMat.diffuseColor = new Color3(1,1,1); ewMat.emissiveColor = new Color3(0.6,0.6,0.6);
      eyeWhite.material = ewMat; eyeWhite.metadata = { isTarget: true };
      const pupil = MeshBuilder.CreateSphere(`pupil${i}`, { diameter: 0.09, segments: 8 }, scene);
      pupil.parent = root; pupil.position = new Vector3(ex, 0.84, 0.50); pupil.material = eyeMat; pupil.metadata = { isTarget: true };
    });
    const stem = MeshBuilder.CreateCylinder('stem', { diameter: 0.04, height: 0.35, tessellation: 8 }, scene);
    stem.parent = root; stem.position = new Vector3(0, 1.32, 0);
    stem.material = makeMat('stemMat', new Color3(0.8,0.8,0.9), new Color3(0.3,0.3,0.4));
    const antennaBall = MeshBuilder.CreateSphere('antennaBall', { diameter: 0.16, segments: 10 }, scene);
    antennaBall.parent = root; antennaBall.position = new Vector3(0, 1.52, 0);
    antennaBall.material = makeMat('abMat', new Color3(1,0.8,0.3), new Color3(1,0.75,0.25)); antennaBall.metadata = { isTarget: true };
  }

  // Base ring color shows actual color (green/red). Rule decides if it's a trap.
  const base = MeshBuilder.CreateTorus('base', { diameter: 1.0, thickness: 0.07, tessellation: 32 }, scene);
  base.parent = root; base.position.y = 0.33;
  base.material = isRed
    ? makeMat('baseTrap', new Color3(1.0,0.35,0.35), new Color3(1.0,0.25,0.25), 0.95)
    : makeMat('baseMat2', new Color3(0.2,0.9,0.7), new Color3(0.2,1.0,0.7), 0.9);

  // warning ring for "trap" relative to rule (helps clarity)
  if (isTrap) {
    const warn = MeshBuilder.CreateTorus('warn', { diameter: 1.25, thickness: 0.04, tessellation: 32 }, scene);
    warn.parent = root; warn.position.y = 0.33;
    warn.material = makeMat('warnMat', new Color3(1,0.4,0.2), new Color3(0.8,0.2,0.1), 0.35);
  }
  const shadowBlob = MeshBuilder.CreateDisc('shadowBlob', { radius: 0.55, tessellation: 24 }, scene);
  shadowBlob.parent = root; shadowBlob.rotation.x = Math.PI/2; shadowBlob.position.y = 0.34;
  shadowBlob.material = makeMat('sblob', new Color3(0,0,0), new Color3(0,0,0), 0.18);

  animateY(root, -0.8, 0.0, 170);
  const targetScale = root.scaling.x;
  animateScale(root, 0.15 * targetScale, targetScale, 170);
  playSfx('pop', 0.25);

  const timeout = window.setTimeout(() => {
    if (!activeTarget || activeTarget.root !== root || !activeTarget.alive) return;
    activeTarget.alive = false;
    if (!practiceMode) {
      if (isTrap) {
        // Correct rejection: ignored trap = good
        score += 5;
        correctRejections++;
        recordAdaptive(true);
        popupAtTarget(root.position, 'Good ignore!', '');
      } else {
        // Omission error: missed a correct target
        misses++; omissionErrors++; endCombo();
        streak = 0;
        recordAdaptive(false);
        burstAt(root.position.clone().add(new Vector3(0,0.8,0)), false);
        pulseGround(false); playSfx('miss', 0.22);
        shake = 0.10;
        popupAtTarget(root.position, 'Missed', 'miss');
      }
      updateHud();
    } else {
      popupAtTarget(root.position, isTrap ? 'Ignore trap' : 'Missed', isTrap ? '' : 'miss');
    }
    disposeActiveTarget();
  }, Math.round(cfg.lifetime * adaptive));

  activeTarget = { root, spawnedAt: performance.now(), timeout, alive: true, isTrap };
}

function handleHit() {
  if (!activeTarget || !activeTarget.alive) return;
  activeTarget.alive = false;
  const cfg = getConfig();
  const rt = Math.round(performance.now() - activeTarget.spawnedAt);
  const pos = activeTarget.root.position.clone().add(new Vector3(0,0.85,0));
  const isTrap = activeTarget.isTrap;
  disposeActiveTarget();

  if (practiceMode) {
    practiceHits++;
    if (isTrap) {
      burstAt(pos, false); pulseGround(false); playSfx('miss', 0.35); shake = 0.15;
      popupAtTarget(pos, 'Trap! Don\'t tap', 'miss');
    } else {
      burstAt(pos, true); pulseGround(true); playSfx('hit', 0.55);
      popupAtTarget(pos, 'Good!', '');
    }
    if (practiceHits >= practiceTarget) { endPracticeAndStartReal(); }
    else { modeBadge.textContent = `PRACTICE ${practiceHits}/${practiceTarget}`; scheduleNextSpawn(600, 900); }
    return;
  }

  if (isTrap) {
    // Commission error
    commissionErrors++; falseTaps++; streak = 0; endCombo(); score = Math.max(0, score - 10);
    recordAdaptive(false);
    burstAt(pos, false); pulseGround(false); playSfx('miss', 0.4); shake = 0.18;
    popupAtTarget(pos, 'TRAP! -10', 'miss');
    updateHud();
    scheduleNextSpawn(350, 700);
    return;
  }

  // Correct hit on green target
  reactionTimes.push(rt); hits++; streak++; startCombo();
  recordAdaptive(true);
  const speedBonus = Math.max(0, Math.round((cfg.lifetime * adaptive - rt) / 20));
  const streakBonus = Math.min(streak, 10) * 2;
  const pts = (10 + speedBonus + streakBonus) * scoreMultiplier;
  score += pts;
  burstAt(pos, true); pulseGround(true); playSfx('hit', 0.55);
  // Emit hit particles
  if (hitParticleSystem) { hitParticleSystem.emitter = pos.clone(); hitParticleSystem.manualEmitCount = 14; hitParticleSystem.start(); }
  updateHud();
  const msg = streak >= 3 ? `COMBO x${streak}! +${pts}` : `+${pts}`;
  popupAtTarget(pos, msg, streak >= 3 ? 'combo' : '');
  scheduleNextSpawn(250, 600);
}

function scheduleNextSpawn(min?: number, max?: number) {
  if (spawnTimer) window.clearTimeout(spawnTimer);
  if (!running) return;
  const cfg = getConfig();
  const lo = (min ?? cfg.spawnMin) * adaptive;
  const hi = (max ?? cfg.spawnMax) * adaptive;
  spawnTimer = window.setTimeout(() => { spawnTarget(); if (running) scheduleNextSpawn(); }, randRange(lo, hi));
}

// ---------- HUD / Flow ----------
function updateHud() {
  scoreEl.textContent = String(score);
  streakEl.textContent = String(streak);
  // Combo display
  const comboEl = document.getElementById('combo-display');
  if (comboEl) {
    comboEl.textContent = combo > 0 ? 'COMBO x' + combo : '';
    comboEl.style.opacity = combo > 0 ? '1' : '0';
    comboEl.style.transition = 'opacity 0.3s';
  }
  const m = median(reactionTimes);
  rtEl.textContent = m == null ? '-' : `${m}ms`;
}
function updateTime() {
  const remaining = Math.max(0, Math.ceil((roundEndsAt - performance.now()) / 1000));
  timeEl.textContent = String(remaining);
  if (remaining <= 0 && running && !practiceMode) endRound();
}
function resetState() {
  score = 0; streak = 0; hits = 0; misses = 0; falseTaps = 0; correctRejections = 0;
  commissionErrors = 0; omissionErrors = 0; reactionTimes = []; combo = 0; maxCombo = 0;
  scoreMultiplier = 1; perfectRound = false; perfectBonus = 0;
  updateHud(); timeEl.textContent = String(getConfig().roundSeconds);
}

async function showCountdown() {
  countdownEl.classList.remove('hidden');
  for (const t of ['3','2','1','GO!']) {
    countdownText.textContent = t;
    countdownText.style.animation = 'none';
    // restart animation
    void countdownText.offsetHeight;
    countdownText.style.animation = 'popIn .35s ease';
    playSfx('click', 0.25);
    await new Promise(res => window.setTimeout(res, 700));
  }
  countdownEl.classList.add('hidden');
}

async function startPracticeThenRound() {
  if (running) return;
  const hq = (document.getElementById('high-quality') as HTMLInputElement | null)?.checked ?? true;
  if (pipelineRef) { pipelineRef.bloomEnabled = hq; pipelineRef.fxaaEnabled = hq; pipelineRef.imageProcessingEnabled = hq; }
  glow.intensity = hq ? 0.85 : 0.4;
  playSfx('start', 0.5);
  resetState();
  adaptive = 1.0; recentResults = []; currentRule = 'green'; updateRuleBanner();
  overlay.classList.add('hidden'); resultsEl.classList.add('hidden'); hud.classList.remove('hidden');

  await showCountdown();

  practiceMode = true; practiceHits = 0; running = true;
  modeBadge.textContent = `PRACTICE 0/${practiceTarget}`;
  timeEl.textContent = '-';
  scheduleNextSpawn(700, 900);
}

function endPracticeAndStartReal() {
  practiceMode = false;
  if (spawnTimer) { window.clearTimeout(spawnTimer); spawnTimer = null; }
  if (activeTarget) { activeTarget.alive = false; disposeActiveTarget(); }
  resetState();
  currentRule = 'green'; updateRuleBanner();
  modeBadge.textContent = `FOCUS FINDER · ${selectedAge} · ${selectedMode.toUpperCase()}`;
  running = true;
  roundEndsAt = performance.now() + getConfig().roundSeconds * 1000;
  scheduleNextSpawn(700, 1000);
  countdownTimer = window.setInterval(updateTime, 200);
}

function endRound() {
  running = false;
  if (spawnTimer) { window.clearTimeout(spawnTimer); spawnTimer = null; }
  if (countdownTimer) { window.clearInterval(countdownTimer); countdownTimer = null; }
  if (activeTarget) { activeTarget.alive = false; disposeActiveTarget(); }
  playSfx('done', 0.5);

  const totalTargets = hits + omissionErrors + commissionErrors + correctRejections;
  const accuracy = totalTargets > 0 ? Math.round(((hits + correctRejections) / totalTargets) * 100) : 0;
  perfectRound = omissionErrors === 0 && commissionErrors === 0 && hits >= 5;
  perfectBonus = perfectRound ? 50 : 0;
  score += perfectBonus;
  updateHud();
  const med = median(reactionTimes);
  const best = reactionTimes.length ? Math.min(...reactionTimes) : null;
  const average = avg(reactionTimes);
  const playerId = (playerIdInput.value || '').trim() || 'anonymous';
  const understood = understoodInput.checked;
  const qualityFlags: string[] = [];
  if (!understood) qualityFlags.push('instructions not confirmed');
  if (totalTargets < 5) qualityFlags.push('low attempts / incomplete');
  if (accuracy < 30 && totalTargets >= 5) qualityFlags.push('very low accuracy - check effort/device');
  const sessionQuality = qualityFlags.length ? qualityFlags.join('; ') : 'ok';

  lastResult = {
    date: new Date().toISOString(), playerId, ageBand: selectedAge, mode: selectedMode, understoodInstructions: understood, practiceDone: true,
    score, hits, misses: omissionErrors, falseTaps: commissionErrors, correctRejections, medianRtMs: med, bestRtMs: best, avgRtMs: average, accuracyPct: accuracy,
    reactionTimesMs: [...reactionTimes], sessionQuality,
    perfectRound,
  };
  saveResult(lastResult); showResults(lastResult);
}

function showResults(r: RoundResult) {
  (document.getElementById('r-score') as HTMLElement).textContent = String(r.score);
  (document.getElementById('r-hits') as HTMLElement).textContent = String(r.hits);
  (document.getElementById('r-misses') as HTMLElement).textContent = String(r.misses);
  (document.getElementById('r-median') as HTMLElement).textContent = r.medianRtMs == null ? '-' : `${r.medianRtMs} ms`;
  (document.getElementById('r-best') as HTMLElement).textContent = r.bestRtMs == null ? '-' : `${r.bestRtMs} ms`;
  (document.getElementById('r-acc') as HTMLElement).textContent = `${r.accuracyPct}%`;
  let stars = 1;
  if (r.accuracyPct >= 70 && (r.medianRtMs ?? 9999) < 850) stars = 2;
  if (r.accuracyPct >= 85 && (r.medianRtMs ?? 9999) < 650) stars = 3;
  (document.getElementById('stars') as HTMLElement).textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
  let msg = 'Good effort! Try again to improve your focus.';
  if (stars === 2) msg = 'Nice work! Your attention control is getting stronger. Keep practicing.';
  if (stars === 3) msg = 'Excellent focus! You hit targets and avoided traps well.';
  if (r.accuracyPct < 50) msg = 'Focus on accuracy first. Tap green targets and ignore red traps.';
  if (commissionErrors > hits) msg = 'Lots of trap taps. Slow down a little and watch for green before tapping.';
  (document.getElementById('r-message') as HTMLElement).textContent = msg;
  (document.getElementById('r-quality') as HTMLElement).textContent = `Session: ${r.sessionQuality} · ID: ${r.playerId} · Age: ${r.ageBand} ${r.perfectRound ? '· Perfect Round (+50)!' : ''} · Commission errors: ${r.falseTaps} · Correct rejections: ${r.correctRejections}`;
  hud.classList.add('hidden'); resultsEl.classList.remove('hidden');
}

function saveResult(r: RoundResult) {
  try { const key='cognipak_quicktap_results'; const arr=JSON.parse(localStorage.getItem(key)||'[]'); arr.push(r); localStorage.setItem(key, JSON.stringify(arr.slice(-200))); }
  catch (error) { console.error('Could not save Quick Tap results.', error); }
}
function endCombo() {
  combo = 0;
  scoreMultiplier = 1;
  // Reset combo display
  const comboEl = document.getElementById('combo-display');
  if (comboEl) {
    comboEl.textContent = '';
    comboEl.style.opacity = '0';
    comboEl.style.background = '';
  }
}

function startCombo() {
  combo++;
  if (combo > maxCombo) { maxCombo = combo; }
  scoreMultiplier = Math.min(10, Math.floor(combo / 3) + 1);
  // Visual feedback
  const comboEl = document.getElementById('combo-display');
  if (comboEl) {
    comboEl.textContent = 'COMBO x' + combo;
    comboEl.style.opacity = '1';
    comboEl.style.background = 'rgba(255,165,0,0.5)';
  }
  // Camera shake for big combos
  if (combo >= 5) {
    cameraShake = 0.15;
  } else if (combo >= 3) {
    cameraShake = 0.08;
  }
}

function exportCsv() {
  if (!lastResult) return; const r = lastResult;
  const header = ['date','player_id','age_band','understood_instructions','practice_done','score','hits','misses','false_taps','correct_rejections','median_rt_ms','best_rt_ms','avg_rt_ms','accuracy_pct','session_quality','reaction_times_ms'].join(',');
  const row = [r.date,r.playerId,r.ageBand,r.understoodInstructions,r.practiceDone,r.score,r.hits,r.misses,r.falseTaps,r.correctRejections,r.medianRtMs??'',r.bestRtMs??'',r.avgRtMs??'',r.accuracyPct,r.sessionQuality,`"${r.reactionTimesMs.join(';')}"`].join(',');
  const blob = new Blob([header+'\n'+row+'\n'], {type:'text/csv'}); const url=URL.createObjectURL(blob); const a=document.createElement('a');
  a.href=url; a.download=`cognipak-quicktap-${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.csv`; a.click(); URL.revokeObjectURL(url);
}

startBtn.addEventListener('click', () => { playSfx('click',0.4); void startPracticeThenRound(); });
againBtn.addEventListener('click', () => { playSfx('click',0.4); void startPracticeThenRound(); });
exportBtn.addEventListener('click', () => { playSfx('click',0.4); exportCsv(); });
document.addEventListener('touchmove', (e) => { if (running) e.preventDefault(); }, { passive: false });

function applyTheme() {
  const t = THEMES[selectedTheme];
  if (!scene) return;
  scene.clearColor = t.clear;
  scene.fogColor = t.fog;
  const gm = ground?.material as PBRMaterial | undefined;
  if (gm) gm.albedoColor = t.ground;
  const pm = scene.getMeshByName('platform')?.material as PBRMaterial | undefined;
  if (pm) pm.albedoColor = t.platform;
  const ring = scene.getMeshByName('ring')?.material as StandardMaterial | undefined;
  if (ring) { ring.emissiveColor = t.ring; ring.diffuseColor = t.ring.scale(0.4); }
  const ring2 = scene.getMeshByName('ring2')?.material as StandardMaterial | undefined;
  if (ring2) { ring2.emissiveColor = t.accent; }
  const hemi = scene.lights.find(l => l.name === 'hemi') as any;
  if (hemi) hemi.diffuse = t.hemi;
  const dir = scene.lights.find(l => l.name === 'dir') as any;
  if (dir) dir.diffuse = t.dir;
  if (glow) glow.intensity = (document.getElementById('high-quality') as HTMLInputElement | null)?.checked ? t.glow : 0.4;
}

// Install prompt
window.addEventListener('beforeinstallprompt', (e: any) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = document.getElementById('install-btn');
  if (btn) btn.classList.remove('hidden');
});
document.getElementById('install-btn')?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  try { await deferredInstallPrompt.userChoice; } catch {}
  deferredInstallPrompt = null;
  document.getElementById('install-btn')?.classList.add('hidden');
});

// Settings inputs
document.getElementById('sound-on')?.addEventListener('change', (e) => { soundOn = (e.target as HTMLInputElement).checked; saveSettings(); });
document.getElementById('high-quality')?.addEventListener('change', () => { saveSettings(); });
document.getElementById('player-id')?.addEventListener('input', () => { saveSettings(); });

// ---------- Boot ----------
loadSettings();
createScene();
applyTheme();
let t = 0;
// preload GLB character models (Kenney CC0)
void preloadModels().then(() => { console.log('Models ready:', modelsReady, modelContainers.length); });

scene.onBeforeRenderObservable.add(() => {
  const dt = engine.getDeltaTime() / 1000;
  t += dt;
  // idle camera
  if (cam && !running) {
    cam.alpha = -Math.PI / 2 + Math.sin(t * 0.15) * 0.10;
    cam.beta = Math.PI / 3.3 + Math.sin(t * 0.12) * 0.03;
  }
  // camera shake
  if (shake > 0) {
    cam.alpha += (Math.random() - 0.5) * shake * 0.08;
    cam.beta += (Math.random() - 0.5) * shake * 0.05;
    shake *= 0.88;
    if (shake < 0.01) shake = 0;
  }
  // float decorations
  scene.meshes.forEach(m => {
    if (m.metadata?.floatPhase !== undefined && m.metadata?.baseY !== undefined) {
      m.position.y = m.metadata.baseY + Math.sin(t * 1.2 + m.metadata.floatPhase) * 0.12;
      m.rotation.y += dt * 0.25;
    }
  });
  // animate target
  if (activeTarget && activeTarget.alive) {
    activeTarget.root.rotation.y += dt * 1.8;
    activeTarget.root.position.y = Math.sin(t * 3) * 0.04; // gentle bob
    const ab = activeTarget.root.getChildMeshes().find(m => m.name === 'antennaBall');
    if (ab) ab.position.y = 1.52 + Math.sin(t * 6) * 0.05;
  }

  // Update floating particles
  const now = performance.now() / 1000;
  floatParticles.forEach((pos, i) => {
    if (pos && pos.y !== undefined) {
      pos.y = pos.y + Math.sin(now * 2 + i) * 0.02;
    }
  });
  // Remove stale particles
  while (floatParticles.length > 24) floatParticles.shift();

  // Camera shake decay
  if (cameraShake > 0) {
    cam.alpha += (Math.random() - 0.5) * cameraShake * 0.08;
    cam.beta += (Math.random() - 0.5) * cameraShake * 0.05;
    cameraShake *= 0.88;
    if (cameraShake < 0.01) cameraShake = 0;
  }
});
engine.runRenderLoop(() => { scene.render(); });

// Audio management