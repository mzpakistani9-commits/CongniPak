// Remember It — Working Memory Game
import './style.css';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import { EasingFunction } from '@babylonjs/core/Animations/easing';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Animations/animatable';

// ---------- Globals ----------
let soundOn = true;
let selectedAge: '5-7' | '8-10' | '11-13' | '14+' = '8-10';
let selectedMode: 'practice' | 'real' = 'practice';
let hq = true; // high-quality toggle (bloom/FXAA)
let musicOn = true; // background music toggle
let audioContext: any = null;
let perfectRound = false; // perfect round bonus flag
let perfectBonus = 0; // perfect round bonus amount

// ---------- Age config ----------
type AgeBand = '5-7' | '8-10' | '11-13' | '14+';
type AgeConfig = { roundSeconds: number; spawnMin: number; spawnMax: number; lifetime: number; targetScale: number; label: string };
const AGE_CONFIG: Record<AgeBand, AgeConfig> = {
  '5-7':   { roundSeconds: 25, spawnMin: 800, spawnMax: 1400, lifetime: 2600, targetScale: 1.4, label: 'Ages 5-7 (Easy)' },
  '8-10':  { roundSeconds: 30, spawnMin: 600, spawnMax: 1150, lifetime: 1900, targetScale: 1.2, label: 'Ages 8-10' },
  '11-13': { roundSeconds: 35, spawnMin: 450, spawnMax: 900, lifetime: 1500, targetScale: 1.0, label: 'Ages 11-13' },
  '14+':   { roundSeconds: 40, spawnMin: 350, spawnMax: 750, lifetime: 1200, targetScale: 0.85, label: 'Ages 14+' },
};
const getConfig = () => AGE_CONFIG[selectedAge];

// ---------- DOM Elements ----------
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
const seqDisplay = document.getElementById('seq-display')!;

// Load settings from localStorage
function loadSettings() {
  try { const S = localStorage.getItem('cognipak_rememberit_settings'); if (!S) return; const s = JSON.parse(S);
    if (s.age) selectedAge = s.age;
    if (s.sound !== undefined) soundOn = s.sound;
  } catch {}
}


function scheduleNextSequence() {
  const count = practiceMode ? 1 : 1 + Math.floor(streak / 2);
  for (let i = 0; i < count; i++) { sequence.push(randPick(LANES)); }
  renderSequence();
  playSequence();
}
// ---------- DOM listeners