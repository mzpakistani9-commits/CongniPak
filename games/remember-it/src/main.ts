type SessionResult = {
  date: string;
  game: string;
  playerId: string;
  ageBand: string;
  score: number;
  accuracyPct: number;
  medianRtMs: number | null;
  sessionQuality: string;
  rounds: number;
};

const startButton = document.getElementById('start-btn') as HTMLButtonElement;
const exportButton = document.getElementById('export-btn') as HTMLButtonElement;
const scoreElement = document.getElementById('score') as HTMLElement;
const streakElement = document.getElementById('streak') as HTMLElement;
const sequenceDisplay = document.getElementById('seq-display') as HTMLElement;
const statusElement = document.getElementById('game-status') as HTMLElement;
const pads = Array.from(document.querySelectorAll<HTMLButtonElement>('.memory-pad'));
const storageKey = 'cognipak_rememberit_results';

let active = false;
let showingSequence = false;
let sequence: number[] = [];
let inputIndex = 0;
let score = 0;
let rounds = 0;
let correctInputs = 0;
let totalInputs = 0;
let inputStartedAt = 0;
let reactionTimes: number[] = [];
let lastResult: SessionResult | null = null;
let roundToken = 0;

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

function renderProgress() {
  sequenceDisplay.replaceChildren();
  for (let index = 0; index < sequence.length; index++) {
    const item = document.createElement('span');
    item.className = 'seq-item';
    item.textContent = showingSequence ? '' : index < inputIndex ? '✓' : '?';
    if (!showingSequence && index < inputIndex) item.classList.add('correct');
    sequenceDisplay.append(item);
  }
}

function setPadsEnabled(enabled: boolean) {
  pads.forEach(pad => { pad.disabled = !enabled; });
}

async function flashPad(padIndex: number, token: number) {
  const pad = pads[padIndex];
  if (!pad) return;
  pad.classList.add('active');
  await wait(440);
  pad.classList.remove('active');
  await wait(180);
  if (token !== roundToken) return;
}

async function showSequence() {
  showingSequence = true;
  setPadsEnabled(false);
  sequenceDisplay.textContent = 'Watch the sequence...';
  statusElement.textContent = `Round ${rounds + 1}: watch carefully.`;
  const token = roundToken;
  await wait(450);
  for (const padIndex of sequence) {
    if (!active || token !== roundToken) return;
    await flashPad(padIndex, token);
  }
  if (!active || token !== roundToken) return;
  showingSequence = false;
  inputIndex = 0;
  inputStartedAt = performance.now();
  renderProgress();
  statusElement.textContent = 'Your turn: repeat the pattern.';
  setPadsEnabled(true);
}

function beginRound() {
  sequence.push(Math.floor(Math.random() * pads.length));
  renderProgress();
  void showSequence();
}

function saveResult() {
  const accuracyPct = totalInputs
    ? Math.round((correctInputs / totalInputs) * 100)
    : 0;
  lastResult = {
    date: new Date().toISOString(),
    game: 'Remember It',
    playerId: 'anonymous',
    ageBand: 'not collected',
    score,
    accuracyPct,
    medianRtMs: median(reactionTimes),
    sessionQuality: rounds ? 'ok' : 'low attempts / incomplete',
    rounds,
  };

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(saved)) throw new TypeError('Saved results are not a list.');
    saved.push(lastResult);
    localStorage.setItem(storageKey, JSON.stringify(saved.slice(-200)));
  } catch (error) {
    console.error('Could not save Remember It results.', error);
    statusElement.textContent = 'Game finished, but this session could not be saved on this device.';
  }
  exportButton.disabled = false;
  document.getElementById('refresh-report')?.dispatchEvent(new Event('click'));
}

function finishGame(message: string) {
  active = false;
  showingSequence = false;
  roundToken++;
  setPadsEnabled(false);
  pads.forEach(pad => pad.classList.remove('active'));
  startButton.disabled = false;
  startButton.textContent = 'Play Again';
  statusElement.textContent = message;
  saveResult();
}

function handlePadTap(padIndex: number) {
  if (!active || showingSequence) return;
  totalInputs++;
  if (sequence[ inputIndex ] !== padIndex) {
    pads[padIndex]?.classList.add('active');
    window.setTimeout(() => pads[padIndex]?.classList.remove('active'), 180);
    finishGame(`Not quite. Your score: ${score}. Tap Play Again to try another sequence.`);
    return;
  }

  correctInputs++;
  reactionTimes.push(Math.round(performance.now() - inputStartedAt));
  inputStartedAt = performance.now();
  score += 10;
  inputIndex++;
  scoreElement.textContent = String(score);
  renderProgress();

  if (inputIndex === sequence.length) {
    rounds++;
    score += 10;
    scoreElement.textContent = String(score);
    streakElement.textContent = String(rounds);
    statusElement.textContent = `Round complete! +10 bonus. Next round has ${sequence.length + 1} steps.`;
    setPadsEnabled(false);
    const token = roundToken;
    window.setTimeout(() => {
      if (active && token === roundToken) beginRound();
    }, 700);
    return;
  }
  statusElement.textContent = `Good! ${sequence.length - inputIndex} step(s) left.`;
}

function startGame() {
  roundToken++;
  active = true;
  showingSequence = false;
  sequence = [];
  inputIndex = 0;
  score = 0;
  rounds = 0;
  correctInputs = 0;
  totalInputs = 0;
  reactionTimes = [];
  lastResult = null;
  scoreElement.textContent = '0';
  streakElement.textContent = '0';
  exportButton.disabled = true;
  startButton.disabled = true;
  setPadsEnabled(false);
  beginRound();
}

function exportCsv() {
  if (!lastResult) return;
  const columns = ['date', 'game', 'player_id', 'age_band', 'score', 'accuracy_pct', 'median_rt_ms', 'rounds', 'session_quality'];
  const values = [
    lastResult.date, lastResult.game, lastResult.playerId, lastResult.ageBand,
    lastResult.score, lastResult.accuracyPct, lastResult.medianRtMs ?? '',
    lastResult.rounds, lastResult.sessionQuality,
  ];
  const csv = `${columns.join(',')}\n${values.join(',')}\n`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `cognipak-remember-it-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

startButton.addEventListener('click', startGame);
exportButton.addEventListener('click', exportCsv);
pads.forEach((pad, index) => {
  pad.addEventListener('click', () => handlePadTap(index));
});
document.addEventListener('keydown', event => {
  if (event.key >= '1' && event.key <= String(pads.length)) {
    handlePadTap(Number(event.key) - 1);
  }
});
