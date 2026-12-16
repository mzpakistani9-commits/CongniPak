const questionCount = 10;
const patterns = [
  { name: 'counting by threes', values: [4, 7, 10, 13, 16], answer: 19, rule: 'Add 3 each time.' },
  { name: 'even numbers', values: [2, 4, 6, 8, 10], answer: 12, rule: 'Add 2 each time.' },
  { name: 'counting backwards', values: [30, 25, 20, 15, 10], answer: 5, rule: 'Subtract 5 each time.' },
  { name: 'doubling', values: [2, 4, 8, 16, 32], answer: 64, rule: 'Each number is twice the one before it.' },
  { name: 'square numbers', values: [1, 4, 9, 16, 25], answer: 36, rule: 'These are 1², 2², 3², 4², 5², then 6².' },
  { name: 'growing steps', values: [2, 5, 9, 14, 20], answer: 27, rule: 'Add 3, then 4, then 5, then 6; next add 7.' },
  { name: 'alternating steps', values: [3, 5, 10, 12, 24], answer: 26, rule: 'Add 2, multiply by 2, and repeat.' },
  { name: 'Fibonacci pattern', values: [1, 1, 2, 3, 5], answer: 8, rule: 'Add the previous two numbers to get the next.' },
  { name: 'descending odd numbers', values: [21, 18, 15, 12, 9], answer: 6, rule: 'Subtract 3 each time.' },
  { name: 'alternating additions', values: [2, 6, 8, 12, 14], answer: 18, rule: 'Add 4, then 2, and repeat.' },
  { name: 'multiples of four', values: [4, 8, 12, 16, 20], answer: 24, rule: 'Add 4 each time.' },
  { name: 'tripling', values: [1, 3, 9, 27, 81], answer: 243, rule: 'Multiply by 3 each time.' },
];

const roundLabel = document.querySelector('#round-label');
const scoreLabel = document.querySelector('#score');
const progress = document.querySelector('#progress');
const sequenceLabel = document.querySelector('#sequence');
const choices = document.querySelector('#choices');
const feedback = document.querySelector('#feedback');
const startButton = document.querySelector('#start');
const nextButton = document.querySelector('#next');
const againButton = document.querySelector('#again');
const resultsPanel = document.querySelector('#results');
const summary = document.querySelector('#summary');

let questions = [];
let current = 0;
let score = 0;
let answered = false;
let roundStartedAt = 0;
let lastResult = null;

function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function makeChoices(answer) {
  const distractors = [answer + 1, answer - 1, answer + 2, answer - 2, answer + 5, answer - 5]
    .filter(value => value > 0 && value !== answer);
  return shuffle([answer, ...new Set(distractors)].slice(0, 4));
}

function startRound() {
  questions = shuffle(patterns).slice(0, questionCount);
  current = 0;
  score = 0;
  answered = false;
  roundStartedAt = performance.now();
  lastResult = null;
  scoreLabel.textContent = '0';
  resultsPanel.hidden = true;
  startButton.hidden = true;
  renderQuestion();
}

function renderQuestion() {
  const question = questions[current];
  answered = false;
  roundLabel.textContent = `Puzzle ${current + 1} of ${questionCount}`;
  progress.style.width = `${(current / questionCount) * 100}%`;
  sequenceLabel.textContent = `${question.values.join('   ·   ')}   ·   ?`;
  feedback.textContent = 'Choose the next number.';
  feedback.className = 'feedback';
  nextButton.hidden = true;
  choices.replaceChildren();

  for (const value of makeChoices(question.answer)) {
    const button = document.createElement('button');
    button.className = 'choice';
    button.type = 'button';
    button.textContent = String(value);
    button.addEventListener('click', () => selectAnswer(value, button));
    choices.append(button);
  }
}

function selectAnswer(value, selectedButton) {
  if (answered) return;
  answered = true;
  const question = questions[current];
  const isCorrect = value === question.answer;
  const buttons = [...choices.querySelectorAll('button')];
  buttons.forEach(button => {
    button.disabled = true;
    if (Number(button.textContent) === question.answer) button.classList.add('correct');
  });

  if (isCorrect) {
    score += 10;
    scoreLabel.textContent = String(score);
    feedback.textContent = `Correct. ${question.rule}`;
    feedback.className = 'feedback good';
  } else {
    selectedButton.classList.add('incorrect');
    feedback.textContent = `Not this time. ${question.rule}`;
    feedback.className = 'feedback bad';
  }

  nextButton.textContent = current === questionCount - 1 ? 'See results' : 'Next puzzle';
  nextButton.hidden = false;
  if (current === questionCount - 1) progress.style.width = '100%';
}

function finishRound() {
  const accuracyPct = Math.round((score / (questionCount * 10)) * 100);
  const elapsedMs = Math.round(performance.now() - roundStartedAt);
  lastResult = {
    date: new Date().toISOString(),
    game: 'Logic Master',
    playerId: 'anonymous',
    score,
    accuracyPct,
    rounds: questionCount,
    elapsedMs,
    sessionQuality: 'ok',
  };

  try {
    const saved = JSON.parse(localStorage.getItem('cognipak_logicmaster_results') || '[]');
    if (!Array.isArray(saved)) throw new TypeError('Saved results are not a list.');
    saved.push(lastResult);
    localStorage.setItem('cognipak_logicmaster_results', JSON.stringify(saved.slice(-200)));
  } catch (error) {
    console.error('Could not save Logic Master results.', error);
    feedback.textContent = 'Round completed, but the result could not be saved in this browser.';
    feedback.className = 'feedback bad';
  }

  summary.textContent = `You scored ${score} out of ${questionCount * 10} (${accuracyPct}%). Time: ${(elapsedMs / 1000).toFixed(1)} seconds.`;
  resultsPanel.hidden = false;
  roundLabel.textContent = 'Round complete';
  choices.replaceChildren();
  sequenceLabel.textContent = 'Nice work practicing problem solving.';
  feedback.textContent = '';
  nextButton.hidden = true;
  startButton.hidden = false;
  startButton.textContent = 'Start another round';
  document.querySelector('#refresh-report')?.dispatchEvent(new Event('click'));
}

nextButton.addEventListener('click', () => {
  if (current === questionCount - 1) {
    finishRound();
  } else {
    current++;
    renderQuestion();
  }
});
startButton.addEventListener('click', startRound);
againButton.addEventListener('click', startRound);
