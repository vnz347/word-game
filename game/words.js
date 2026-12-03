// FUSION's puzzles: two words collide into one. Each puzzle names word A and
// word B, a clue (the fused word's meaning), and the cut: the answer is
// A.slice(0, cutA) + B.slice(cutB). The kept letters are the fusion's bones;
// the dropped letters are the dust. Every answer below was checked by hand
// against its cuts, and main.js re-checks them when the game starts.
export const HOW_TO = {
  a: 'CHILL',
  b: 'RELAX',
  answer: 'CHILLAX',
  cutA: 5,
  cutB: 3,
  clue: 'To unwind, completely',
};

export const ROUNDS = [
  { a: 'SMOKE', b: 'FOG', answer: 'SMOG', cutA: 3, cutB: 2, clue: 'Hazy air hanging over a city' },
  { a: 'TELEVISION', b: 'MARATHON', answer: 'TELETHON', cutA: 4, cutB: 4, clue: 'A long charity broadcast' },
  { a: 'MOTOR', b: 'HOTEL', answer: 'MOTEL', cutA: 3, cutB: 3, clue: 'A roadside place to sleep' },
  { a: 'SPOON', b: 'FORK', answer: 'SPORK', cutA: 2, cutB: 1, clue: 'Picnic cutlery in a single piece' },
  { a: 'BREAKFAST', b: 'LUNCH', answer: 'BRUNCH', cutA: 2, cutB: 1, clue: 'A late-morning meal' },
  { a: 'STAY', b: 'VACATION', answer: 'STAYCATION', cutA: 4, cutB: 2, clue: 'A holiday spent at home' },
  { a: 'FRIEND', b: 'ENEMY', answer: 'FRENEMY', cutA: 2, cutB: 0, clue: 'A friend you cannot quite trust' },
  { a: 'CAMERA', b: 'RECORDER', answer: 'CAMCORDER', cutA: 3, cutB: 2, clue: 'A camera that shoots video' },
  { a: 'EDUCATION', b: 'ENTERTAINMENT', answer: 'EDUTAINMENT', cutA: 3, cutB: 5, clue: 'Learning disguised as fun' },
  { a: 'DOCUMENTARY', b: 'DRAMA', answer: 'DOCUDRAMA', cutA: 4, cutB: 0, clue: 'A true story told like a film' },
];

export const ROUND_SECONDS = 30;
export const MAX_ATTEMPTS = 3;
export const MAX_LIVES = 3;
export const HINT_COST = 15;
export const BASE_POINTS = 100;
export const ATTEMPT_PENALTY = 20;
