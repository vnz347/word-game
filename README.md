# FUSION — two words walk in, one word walks out

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/vnz347/word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/vnz347/word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A small, complete word game for the make.fun bounty
[u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01):
**FUSION** — two words collide into one brand-new word.

## The twist

Keep the start of the first word and the end of the second; the middle melts
away. SMOKE + FOG = **SMOG**. BREAKFAST + LUNCH = **BRUNCH**. SPOON + FORK =
**SPORK**. Ten hand-picked fusions, each with a clue that defines the new word.

## How to play

1. Two words are given — the kept letters are coloured (blue = from the first
   word, orange = from the second), the dropped letters are struck through.
2. Read the clue, then type the fused word with your keyboard or the
   on-screen keys and press Enter.
3. Every guess gets Wordle-style feedback: green = right letter, right spot;
   yellow = in the word, wrong spot; grey = not in the word. Three tries a
   round, 30 seconds a round, 3 lives.
4. A hint reveals one letter (−15 points). Solve fast for a time bonus.
   Finish all 10 rounds to win; the longer the fusion, the better the story.

## Play it

Open `game/index.html` in a desktop browser — no install, no network, no
build step. `main.ts` (Node 22, standard library only) hands the game in:
it copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored `vendor/makefun-game.ts` library.

## Files

- `game/index.html` — the page and its screens
- `game/style.css` — all of the look
- `game/words.js` — the 10 fusion puzzles (and the how-to example)
- `game/main.js` — the game: rounds, timer, feedback, scoring
- `game/audio.js` — tiny WebAudio blips, no audio files
- `main.ts` — the hand-in program
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged
