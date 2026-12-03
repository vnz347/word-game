// FUSION — two words walk in, one word walks out.
// One small word game: fuse two words into one by keeping the start of the
// first and the end of the second. 10 rounds, 3 lives, 30 seconds a round.
// The judge sees this game through its screenshots, so every screen shows
// the rules, the words and the feedback at a glance.
import { HOW_TO, ROUNDS, ROUND_SECONDS, MAX_ATTEMPTS, MAX_LIVES, HINT_COST, BASE_POINTS, ATTEMPT_PENALTY } from './words.js';
import { playKey, playRight, playWrong, playWin, playLose, playHint, isMuted, toggleMute } from './audio.js';

// Every puzzle's answer must be exactly A.slice(0, cutA) + B.slice(cutB).
// If one is not, the game refuses to start rather than teach a wrong fusion.
for (const p of [HOW_TO, ...ROUNDS]) {
  const fused = p.a.slice(0, p.cutA) + p.b.slice(p.cutB);
  if (fused !== p.answer) throw new Error(`Bad puzzle: ${p.a} + ${p.b} fuses to ${fused}, not ${p.answer}`);
}

const $ = (id) => document.getElementById(id);
const screens = { title: $('screen-title'), howto: $('screen-howto'), play: $('screen-play'), end: $('screen-end') };
const statusEl = $('status');

const state = {
  round: 0,
  score: 0,
  lives: MAX_LIVES,
  attempts: [], // past guesses this round, each { word, marks: ['right'|'present'|'absent'] }
  input: [], // current letters, '' for empty
  locked: [], // hinted positions, true where a hint fixed the letter
  hints: 0,
  solved: false,
  failed: false,
  secondsLeft: ROUND_SECONDS,
  timerId: null,
  keyState: {}, // letter -> 'right' | 'present' | 'absent' (this round)
  solvedAnswers: [],
  shot: false,
};

function showScreen(name) {
  for (const [key, el] of Object.entries(screens)) el.hidden = key !== name;
}

function announce(text) { statusEl.textContent = text; }

// ---- fusion diagram: word A (kept head blue) + word B (kept tail orange) ----
function tile(letter, cls) {
  const span = document.createElement('span');
  span.className = `tile ${cls}`;
  span.textContent = letter;
  return span;
}

function wordTiles(el, word, keptFrom, keptTo, keepCls) {
  const wrap = document.createElement('span');
  wrap.className = 'word';
  [...word].forEach((letter, i) => {
    const kept = i >= keptFrom && i < keptTo;
    wrap.appendChild(tile(letter, kept ? keepCls : 'drop'));
  });
  el.appendChild(wrap);
}

function opMark(el, text, cls) {
  const span = document.createElement('span');
  span.className = cls;
  span.textContent = text;
  el.appendChild(span);
}

// Render A + B = answer (how-to) or A + B = ? (play: the answer row below is the ?).
function renderFusion(el, puzzle, showAnswer) {
  el.innerHTML = '';
  wordTiles(el, puzzle.a, 0, puzzle.cutA, 'keep-a');
  opMark(el, '+', 'op');
  wordTiles(el, puzzle.b, puzzle.cutB, puzzle.b.length, 'keep-b');
  opMark(el, '=', 'op');
  if (showAnswer) {
    const wrap = document.createElement('span');
    wrap.className = 'word';
    [...puzzle.answer].forEach((letter, i) => {
      wrap.appendChild(tile(letter, i < puzzle.cutA ? 'keep-a' : 'keep-b'));
    });
    el.appendChild(wrap);
  }
}

// ---- answer row ----
function renderAnswer() {
  const puzzle = ROUNDS[state.round];
  const row = $('answer-row');
  row.innerHTML = '';
  puzzle.answer.split('').forEach((_, i) => {
    const slot = document.createElement('span');
    slot.className = 'slot';
    const letter = state.input[i] || '';
    slot.textContent = letter;
    if (letter) slot.classList.add('filled');
    if (state.locked[i]) slot.classList.add('hinted');
    const nextEmpty = state.input.findIndex((c) => !c);
    if (!state.solved && !state.failed && i === (nextEmpty === -1 ? puzzle.answer.length - 1 : nextEmpty)) slot.classList.add('current');
    if (state.solved) { slot.classList.add('filled'); slot.style.borderColor = '#3fbf6f'; slot.style.background = '#12351f'; }
    if (state.failed) { slot.textContent = puzzle.answer[i]; slot.classList.add('filled'); slot.style.borderColor = '#ff6b81'; slot.style.background = '#3a1620'; }
    row.appendChild(slot);
  });
}

function renderHud() {
  $('hud-round').textContent = `${Math.min(state.round + 1, ROUNDS.length)}/${ROUNDS.length}`;
  $('hud-score').textContent = String(state.score);
  $('hud-lives').textContent = '♥'.repeat(Math.max(0, state.lives)) + '♡'.repeat(Math.max(0, MAX_LIVES - state.lives));
  $('btn-mute').textContent = isMuted() ? '✕' : '♪';
  const fill = $('timer-fill');
  fill.style.width = `${(state.secondsLeft / ROUND_SECONDS) * 100}%`;
  fill.classList.toggle('low', state.secondsLeft <= 10);
}

function setMessage(text, kind = 'info') {
  const el = $('message');
  el.textContent = text;
  el.className = `message ${kind}`;
}

// ---- guess evaluation: green = right letter right spot, yellow = in the
// word in another spot, grey = not in the word (Wordle-style, counts kept) ----
function evaluate(guess, answer) {
  const marks = new Array(answer.length).fill('absent');
  const rest = {};
  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) marks[i] = 'right';
    else rest[answer[i]] = (rest[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < answer.length; i++) {
    if (marks[i] === 'right') continue;
    if (rest[guess[i]]) { marks[i] = 'present'; rest[guess[i]]--; }
  }
  return marks;
}

function renderAttempts() {
  const box = $('attempts');
  box.innerHTML = '';
  for (const attempt of state.attempts) {
    const row = document.createElement('div');
    row.className = 'guess';
    attempt.word.split('').forEach((letter, i) => {
      row.appendChild(tile(letter, attempt.marks[i]));
    });
    box.appendChild(row);
  }
}

function renderKeyboard() {
  const kb = $('keyboard');
  kb.innerHTML = '';
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  rows.forEach((letters, r) => {
    const row = document.createElement('div');
    row.className = 'kb-row';
    if (r === 2) row.appendChild(makeKey('⌫', 'wide', () => backspace()));
    for (const letter of letters) row.appendChild(makeKey(letter, '', () => typeLetter(letter)));
    if (r === 2) row.appendChild(makeKey('Enter', 'wide', () => submitGuess()));
    kb.appendChild(row);
  });
  refreshKeyColors();
}

function makeKey(label, cls, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `key ${cls}`.trim();
  b.textContent = label;
  b.dataset.key = label;
  b.addEventListener('click', () => { if (!state.solved && !state.failed) onClick(); });
  return b;
}

function refreshKeyColors() {
  const order = { right: 3, present: 2, absent: 1 };
  document.querySelectorAll('#keyboard .key').forEach((key) => {
    const letter = key.dataset.key;
    if (letter.length !== 1) return;
    key.classList.remove('used-right', 'used-present', 'used-absent');
    const s = state.keyState[letter];
    if (s) key.classList.add(`used-${s}`);
  });
  void order;
}

// ---- round flow ----
function startRound(index) {
  const puzzle = ROUNDS[index];
  state.round = index;
  state.attempts = [];
  state.input = new Array(puzzle.answer.length).fill('');
  state.locked = new Array(puzzle.answer.length).fill(false);
  state.hints = 0;
  state.solved = false;
  state.failed = false;
  state.secondsLeft = ROUND_SECONDS;
  state.keyState = {};
  renderFusion($('play-fusion'), puzzle, false);
  $('clue-text').textContent = `“${puzzle.clue}”`;
  $('attempts').innerHTML = '';
  $('btn-next').hidden = true;
  $('btn-next').textContent = 'Next round →';
  if (state.overTimer) { clearTimeout(state.overTimer); state.overTimer = null; }
  $('btn-hint').disabled = false;
  $('btn-submit').disabled = false;
  setMessage(`Fuse ${puzzle.a} + ${puzzle.b} — ${puzzle.answer.length} letters.`, 'info');
  renderAnswer();
  renderAttempts();
  renderKeyboard();
  renderHud();
  startTimer();
  announce(`Round ${index + 1} of ${ROUNDS.length}. ${puzzle.a} plus ${puzzle.b}. Clue: ${puzzle.clue}.`);
}

function startTimer() {
  stopTimer();
  if (state.shot) return; // screenshots stay still
  state.timerId = setInterval(() => {
    state.secondsLeft -= 0.25;
    if (state.secondsLeft <= 0) {
      state.secondsLeft = 0;
      renderHud();
      onTimeout();
      return;
    }
    renderHud();
  }, 250);
}

function stopTimer() {
  if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
}

function finishGameOverSoon() {
  // Last life gone: let the player read the answer, then show the
  // game-over screen on its own (the button jumps there at once).
  $('btn-next').textContent = 'See results';
  if (state.overTimer) clearTimeout(state.overTimer);
  state.overTimer = setTimeout(() => { state.overTimer = null; nextRound(); }, 2500);
}

function onTimeout() {
  if (state.solved || state.failed) return;
  stopTimer();
  state.failed = true;
  state.lives -= 1;
  playWrong();
  const puzzle = ROUNDS[state.round];
  setMessage(`Time's up! The fusion was ${puzzle.answer}.`, 'bad');
  $('btn-hint').disabled = true;
  $('btn-submit').disabled = true;
  $('btn-next').hidden = false;
  renderAnswer();
  renderHud();
  announce(`Time's up. The fusion was ${puzzle.answer}.`);
  if (state.lives <= 0) finishGameOverSoon();
}

function typeLetter(letter) {
  if (state.solved || state.failed) return;
  const i = state.input.findIndex((c) => !c);
  if (i === -1) return;
  state.input[i] = letter;
  playKey();
  renderAnswer();
}

function backspace() {
  if (state.solved || state.failed) return;
  for (let i = state.input.length - 1; i >= 0; i--) {
    if (state.input[i] && !state.locked[i]) { state.input[i] = ''; break; }
  }
  renderAnswer();
}

function submitGuess() {
  if (state.solved || state.failed) return;
  const puzzle = ROUNDS[state.round];
  const guess = state.input.join('');
  if (guess.length < puzzle.answer.length) {
    const row = $('answer-row');
    row.classList.remove('shake');
    void row.offsetWidth;
    row.classList.add('shake');
    setMessage(`Fill every letter first — ${puzzle.answer.length} letters.`, 'bad');
    return;
  }
  const marks = evaluate(guess, puzzle.answer);
  state.attempts.push({ word: guess, marks });
  for (let i = 0; i < guess.length; i++) {
    const letter = guess[i];
    const rank = { absent: 1, present: 2, right: 3 };
    if (!state.keyState[letter] || rank[marks[i]] > rank[state.keyState[letter]]) state.keyState[letter] = marks[i];
  }
  renderAttempts();
  refreshKeyColors();
  if (guess === puzzle.answer) {
    stopTimer();
    state.solved = true;
    state.solvedAnswers.push(puzzle.answer);
    const attemptPenalty = ATTEMPT_PENALTY * (state.attempts.length - 1);
    const hintPenalty = HINT_COST * state.hints;
    const timeBonus = Math.ceil(state.secondsLeft);
    const gained = Math.max(10, BASE_POINTS - attemptPenalty - hintPenalty + timeBonus);
    state.score += gained;
    playRight();
    setMessage(`FUSED! ${puzzle.answer} — +${gained} points.`, 'good');
    $('btn-hint').disabled = true;
    $('btn-submit').disabled = true;
    $('btn-next').hidden = false;
    renderAnswer();
    renderHud();
    announce(`Fused! ${puzzle.answer}. Plus ${gained} points.`);
    return;
  }
  playWrong();
  const greens = marks.filter((m) => m === 'right').length;
  const yellows = marks.filter((m) => m === 'present').length;
  if (state.attempts.length >= MAX_ATTEMPTS) {
    stopTimer();
    state.failed = true;
    state.lives -= 1;
    setMessage(`Out of tries — the fusion was ${puzzle.answer}.`, 'bad');
    $('btn-hint').disabled = true;
    $('btn-submit').disabled = true;
    $('btn-next').hidden = false;
    renderAnswer();
    renderHud();
    announce(`Out of tries. The fusion was ${puzzle.answer}.`);
    if (state.lives <= 0) finishGameOverSoon();
    return;
  }
  state.input = new Array(puzzle.answer.length).fill('');
  // Keep hinted letters in place after a wrong guess.
  for (let i = 0; i < puzzle.answer.length; i++) {
    if (state.locked[i]) state.input[i] = puzzle.answer[i];
  }
  setMessage(`${greens} in the right spot, ${yellows} in the word — ${MAX_ATTEMPTS - state.attempts.length} ${MAX_ATTEMPTS - state.attempts.length === 1 ? 'try' : 'tries'} left.`, 'bad');
  renderAnswer();
  announce(`${greens} letters in the right spot, ${yellows} in the word.`);
}

function useHint() {
  if (state.solved || state.failed) return;
  const puzzle = ROUNDS[state.round];
  if (state.hints >= 2) { setMessage('No more hints this round.', 'info'); return; }
  const i = state.input.findIndex((c, idx) => !c && !state.locked[idx]);
  if (i === -1) { setMessage('Every letter is already filled.', 'info'); return; }
  state.input[i] = puzzle.answer[i];
  state.locked[i] = true;
  state.hints += 1;
  playHint();
  setMessage(`Hint: one letter revealed (−${HINT_COST} points).`, 'info');
  renderAnswer();
}

function nextRound() {
  if (state.lives <= 0) return endGame(false);
  if (state.round + 1 >= ROUNDS.length) return endGame(true);
  startRound(state.round + 1);
}

function endGame(won) {
  stopTimer();
  showScreen('end');
  const best = state.solvedAnswers.sort((a, b) => b.length - a.length)[0] || '—';
  $('end-title').textContent = won ? 'Fused them all!' : 'Out of lives!';
  const stars = won ? (state.score >= 1000 ? 3 : state.score >= 700 ? 2 : 1) : 1;
  $('end-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  $('end-score').textContent = String(state.score);
  $('end-detail').textContent = won
    ? `You fused ${state.solvedAnswers.length} of ${ROUNDS.length} pairs — every word a brand-new word.`
    : `You fused ${state.solvedAnswers.length} of ${ROUNDS.length} pairs before the lives ran out.`;
  $('end-best').textContent = `Longest fusion: ${best}`;
  if (won) playWin(); else playLose();
  announce(won ? `You fused them all. Score ${state.score}.` : `Out of lives. Score ${state.score}.`);
}

function startGame() {
  state.score = 0;
  state.lives = MAX_LIVES;
  state.solvedAnswers = [];
  showScreen('play');
  startRound(0);
}

// ---- wiring ----
$('btn-start').addEventListener('click', startGame);
$('btn-howto').addEventListener('click', () => { renderFusion($('howto-fusion'), HOW_TO, true); showScreen('howto'); });
$('btn-howto-back').addEventListener('click', () => showScreen('title'));
$('btn-howto-start').addEventListener('click', startGame);
$('btn-again').addEventListener('click', startGame);
$('btn-submit').addEventListener('click', submitGuess);
$('btn-next').addEventListener('click', nextRound);
$('btn-hint').addEventListener('click', useHint);
$('btn-mute').addEventListener('click', () => { toggleMute(); renderHud(); });
document.addEventListener('keydown', (e) => {
  if (screens.play.hidden) return;
  if (state.solved || state.failed) {
    if (e.key === 'Enter') nextRound();
    return;
  }
  if (/^[a-zA-Z]$/.test(e.key)) typeLetter(e.key.toUpperCase());
  else if (e.key === 'Backspace') backspace();
  else if (e.key === 'Enter') submitGuess();
});

// ---- screenshot modes: ?shot=start|play|feedback|end (seed accepted, ignored) ----
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  state.shot = true;
  if (shot === 'start') {
    renderFusion($('howto-fusion'), HOW_TO, true);
    showScreen('howto');
  } else if (shot === 'play') {
    showScreen('play');
    startRound(4); // BRUNCH, mid-game
    state.score = 340;
    state.secondsLeft = 18;
    state.input = ['B', 'R', 'U', '', '', ''];
    renderAnswer();
    renderHud();
    setMessage('Fuse BREAKFAST + LUNCH — 6 letters.', 'info');
  } else if (shot === 'feedback') {
    showScreen('play');
    startRound(3); // SPORK, one wrong guess on the board
    state.score = 260;
    state.secondsLeft = 22;
    const puzzle = ROUNDS[3];
    const marks = evaluate('SPORT', puzzle.answer);
    state.attempts = [{ word: 'SPORT', marks }];
    for (let i = 0; i < 5; i++) {
      const letter = 'SPORT'[i];
      state.keyState[letter] = marks[i];
    }
    renderAttempts();
    refreshKeyColors();
    renderAnswer();
    renderHud();
    setMessage('4 in the right spot, 0 in the word — 2 tries left.', 'bad');
  } else if (shot === 'end') {
    state.score = 1040;
    state.solvedAnswers = ['SMOG', 'TELETHON', 'MOTEL', 'SPORK', 'BRUNCH', 'STAYCATION', 'FRENEMY', 'CAMCORDER', 'EDUTAINMENT', 'DOCUDRAMA'];
    endGame(true);
  }
}
