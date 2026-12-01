import { activities, goodNews, history, logic, quizBank, rushBoards, science, wordBank } from "./edition-data.js";
import { philosophy, shelfArticle } from "./reading.js";
import { makeCrossword, wordTrailAnswer } from "./word-games.js";

export const editionZone = "Europe/Madrid";
const launchDay = "2026-12-01";
const dayMs = 86400000;
const mask = 0x3fe;
const size = 9;
const dateKeyFormat = new Intl.DateTimeFormat("en", {
  timeZone: editionZone, year: "numeric", month: "2-digit", day: "2-digit",
});
const editionDateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
});

export function todayKey(now = new Date()) {
  const parts = Object.fromEntries(dateKeyFormat.formatToParts(now).map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join("-");
}

export function validDay(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key ?? "")) return false;
  const date = new Date(key + "T00:00:00Z");
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === key;
}

export function shiftDay(key, offset) {
  return new Date(Date.parse(key) + offset * dayMs).toISOString().slice(0, 10);
}

export function formatDay(key) {
  return editionDateFormat.format(new Date(key + "T00:00:00Z"));
}

function randomFor(seed) {
  let state = seed | 0;
  return () => {
    state = Math.imul(1664525, state) + 1013904223 | 0;
    return (state >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  const result = Array.from(items);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const boxOf = (row, column) => 3 * Math.floor(row / 3) + Math.floor(column / 3);
const cells = Array.from({ length: 81 }, (_, i) => {
  const row = Math.floor(i / size);
  const col = i % size;
  return [row, col, boxOf(row, col)];
});
const bitCount = Array.from({ length: mask + 1 }, (_, value) => value.toString(2).replaceAll("0", "").length);
const digits = Array.from({ length: size }, (_, i) => i + 1);
const units = [0, 1, 2].flatMap(axis => digits.map(n => cells.flatMap((cell, i) => cell[axis] === n - 1 ? [i] : [])));

function sudokuMasks(grid) {
  const used = [new Array(9).fill(0), new Array(9).fill(0), new Array(9).fill(0)];
  for (let i = 0; i < 81; i++) {
    const digit = grid[i];
    if (!digit) continue;
    const [row, col, box] = cells[i];
    const bit = 1 << digit;
    if ((used[0][row] | used[1][col] | used[2][box]) & bit) return null;
    used[0][row] |= bit;
    used[1][col] |= bit;
    used[2][box] |= bit;
  }
  return used;
}

export function solutionCount(clues, limit = 2) {
  const grid = Array.from(clues);
  const used = sudokuMasks(grid);
  if (!used) return 0;
  let count = 0;

  function search() {
    let best = -1;
    let candidates = 0;
    let fewest = 10;
    for (let i = 0; i < 81; i++) {
      if (grid[i]) continue;
      const [row, col, box] = cells[i];
      const allowed = mask & ~(used[0][row] | used[1][col] | used[2][box]);
      if (!allowed) return;
      if (bitCount[allowed] < fewest) {
        best = i;
        candidates = allowed;
        fewest = bitCount[allowed];
        if (fewest === 1) break;
      }
    }
    if (best === -1) {
      count++;
      return;
    }
    const [row, col, box] = cells[best];
    for (let remaining = candidates; remaining && count < limit;) {
      const bit = remaining & -remaining;
      remaining ^= bit;
      grid[best] = 31 - Math.clz32(bit);
      used[0][row] ^= bit;
      used[1][col] ^= bit;
      used[2][box] ^= bit;
      search();
      used[0][row] ^= bit;
      used[1][col] ^= bit;
      used[2][box] ^= bit;
    }
    grid[best] = 0;
  }

  search();
  return count;
}

export function difficultyOf(clues) {
  const grid = [...clues];
  let hidden = 0;
  while (grid.includes(0)) {
    const used = sudokuMasks(grid);
    const candidates = grid.map((digit, i) => {
      const [r, c, b] = cells[i];
      return digit ? 0 : mask & ~(used[0][r] | used[1][c] | used[2][b]);
    });
    const single = candidates.findIndex(allowed => bitCount[allowed] === 1);
    if (single !== -1) {
      grid[single] = 31 - Math.clz32(candidates[single]);
      continue;
    }
    let found = false;
    for (const unit of units) {
      for (const digit of digits) {
        const matching = unit.filter(i => candidates[i] & (1 << digit));
        if (matching.length !== 1) continue;
        grid[matching[0]] = digit;
        hidden++;
        found = true;
        break;
      }
      if (found) break;
    }
    if (!found) return "Hard";
  }
  return hidden ? "Medium" : "Easy";
}

export const sudokuLevels = ["Easy", "Medium", "Hard"];
const sudokuClueCounts = { Easy: 37, Medium: 29, Hard: 25 };

function sudokuFor(number, level) {
  const seedOffset = level ? (sudokuLevels.indexOf(level) + 1) * 7919 : 0;
  const random = randomFor(number * 104729 + 7027 + seedOffset);
  const target = level ? sudokuClueCounts[level] : 26;
  const indices = Array.from(cells.keys());
  const groupOrder = () => shuffle([0, 1, 2], random)
    .flatMap(group => shuffle([0, 1, 2], random).map(i => group * 3 + i));

  // Keep the original issue grid reproducible so saved entries still fit their puzzle.
  for (;;) {
    const order = shuffle(digits, random);
    const rows = groupOrder();
    const cols = groupOrder();
    const solution = rows.flatMap(r => cols.map(c => order[(r * 3 + Math.floor(r / 3) + c) % 9]));
    const puzzle = [...solution];
    let givens = 81;
    for (const i of shuffle(indices, random)) {
      puzzle[i] = 0;
      if (solutionCount(puzzle) !== 1) puzzle[i] = solution[i];
      else if (--givens === target) break;
    }
    const difficulty = difficultyOf(puzzle);
    if (level ? difficulty === level : difficulty !== "Easy") return { puzzle, solution, difficulty };
  }
}

const around = (angle, distance) => [
  150 + Math.cos(angle) * distance, 150 + Math.sin(angle) * distance,
];

function petal(angle, inside, outside, spread) {
  const middle = (inside + outside) / 2;
  return [
    ["M", ...around(angle, inside)],
    ["C", ...around(angle - spread, middle), ...around(angle - spread, outside * 0.96), ...around(angle, outside)],
    ["C", ...around(angle + spread, outside * 0.96), ...around(angle + spread, middle), ...around(angle, inside)],
    ["Z"],
  ];
}

export function mandalaFor(number) {
  const count = [8, 10, 12, 9, 11][Math.abs(number) % 5];
  const phase = ((number % 53) / 53) * Math.PI * 2;
  const shapes = [
    { circle: [150, 150, 134] },
    { circle: [150, 150, 128] },
  ];
  for (let i = 0; i < count; i++) {
    const angle = i * Math.PI * 2 / count + phase;
    const between = angle + Math.PI / count;
    shapes.push({
      path: petal(angle, 74, 124, 2.45 / count),
    }, {
      path: petal(between, 72, 110, 1.48 / count),
    }, {
      path: petal(between, 30, 70, 2.95 / count),
    }, {
      path: petal(angle, 20, 52, 1.55 / count),
    }, {
      circle: [...around(between, 118), 3.4],
    });
  }
  shapes.push({ circle: [150, 150, 16] }, { circle: [150, 150, 8] });
  return shapes;
}

export function makeEdition(key) {
  if (!validDay(key)) throw new TypeError("Invalid edition date");
  const number = Math.round((Date.parse(key) - Date.parse(launchDay)) / dayMs);
  const at = (items, offset = 0) => items[((number + offset) % items.length + items.length) % items.length];
  const random = randomFor(number * 65537 + 9371);
  const words = [at(wordBank), at(wordBank, 9), at(wordBank, 20)].map(([answer, clue]) => {
    let scrambled = shuffle(answer, random).join("");
    while (scrambled === answer) scrambled = shuffle(answer, random).join("");
    return { answer, clue, scrambled };
  });
  const originalSudoku = sudokuFor(number);
  const sudokus = Object.fromEntries(sudokuLevels.map(level => [
    level, level === originalSudoku.difficulty ? originalSudoku : sudokuFor(number, level),
  ]));
  return {
    key, label: formatDay(key),
    quiz: quizBank.map((bank, i) => {
      const [question, answer, ...wrong] = at(bank, i === 0 ? 0 : i * 3).split("|");
      return { question, answer, choices: shuffle([answer, ...wrong], random) };
    }),
    sudokus,
    defaultSudoku: originalSudoku.difficulty,
    words,
    crossword: makeCrossword(number, randomFor(number * 32719 + 2107)),
    wordTrail: wordTrailAnswer(number),
    mandala: mandalaFor(number),
    rush: at(rushBoards),
    activity: at(activities),
    philosophy: at(philosophy),
    knowledge: shelfArticle(number),
    science: at(science),
    history: at(history),
    goodNews: at(goodNews, 1),
    logic: at(logic),
  };
}

export const rushURL = board => "https://www.michaelfogleman.com/static/rush/#" + board;
export const activitySource = "https://www.nhs.uk/live-well/exercise/flexibility-exercises/";
