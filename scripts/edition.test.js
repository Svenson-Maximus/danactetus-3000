import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { makeEdition, rushURL, shiftDay, solutionCount, todayKey, validDay } from "../site/edition.js";
import { makeLatex } from "../site/print.js";
import { trailFeedback } from "../site/word-games.js";

const opening = "2026-12-01";

test("the issue rolls over at Madrid midnight in winter and summer", () => {
  assert.equal(todayKey(new Date("2026-11-30T22:59:59Z")), "2026-11-30");
  assert.equal(todayKey(new Date("2026-11-30T23:00:00Z")), opening);
  assert.equal(todayKey(new Date("2027-07-01T22:00:00Z")), "2027-07-02");
  assert.equal(shiftDay("2028-03-01", -1), "2028-02-29");
  assert.equal(validDay("2027-02-29"), false);
});

test("a year of daily editions is reproducible and has unique, valid Sudoku solutions", () => {
  const seen = new Set();
  for (let offset = 0; offset < 365; offset++) {
    const key = shiftDay(opening, offset);
    const edition = makeEdition(key);
    const { puzzle, solution, difficulty } = edition.sudoku;
    assert.ok(["Medium", "Hard"].includes(difficulty));
    assert.equal(solutionCount(puzzle), 1);
    assert.equal(solutionCount(solution), 1);
    assert.ok(puzzle.every((clue, i) => !clue || clue === solution[i]));
    assert.equal(seen.has(puzzle.join("")), false);
    seen.add(puzzle.join(""));
    assert.equal(edition.quiz.length, 5);
    assert.ok(edition.quiz.every(item => new Set(item.choices).size === 4 && item.choices.includes(item.answer)));
    assert.equal(new Set(edition.words.map(word => word.answer)).size, 3);
    for (const word of edition.words) {
      assert.notEqual(word.scrambled, word.answer);
      assert.deepEqual([...word.scrambled].sort(), [...word.answer].sort());
    }
    assert.match(edition.rush, /^[A-Zox]{36}\/\d+$/);
  }
  assert.deepEqual(makeEdition(opening), makeEdition(opening));
  assert.equal(new URL(rushURL(makeEdition(opening).rush)).hash, "#ooxCCLDDJEELAAJKooIoJKooIFFooxoHHooo/18");
});

test("successive dates produce playable, connected crosswords and different five-letter answers", () => {
  let previous;
  for (let offset = -20; offset < 365; offset++) {
    const edition = makeEdition(shiftDay(opening, offset));
    const { crossword, wordTrail } = edition;
    assert.match(wordTrail, /^[A-Z]{5}$/);
    if (previous) {
      assert.notEqual(wordTrail, previous.wordTrail);
      assert.notDeepEqual(crossword, previous.crossword);
      assert.notEqual(edition.philosophy.person, previous.philosophy.person);
      assert.notEqual(edition.knowledge.url, previous.knowledge.url);
    }
    previous = edition;
    assert.ok(crossword.clues.length >= 5);
    const connections = new Set([crossword.clues[0]]);
    for (const clue of crossword.clues) {
      assert.equal(clue.cells.map(i => crossword.cells[i].letter).join(""), clue.answer);
      assert.equal(clue.number, crossword.cells[clue.cells[0]].number);
    }
    for (const connected of connections) {
      crossword.clues.filter(clue => clue.cells.some(i => connected.cells.includes(i))).forEach(clue => connections.add(clue));
    }
    assert.equal(connections.size, crossword.clues.length);
    crossword.cells.forEach((cell, i) => {
      if (!cell) return;
      const dirs = crossword.clues.filter(clue => clue.cells.includes(i)).map(clue => clue.direction);
      assert.ok(dirs.length > 0 && dirs.length === new Set(dirs).size);
      if (i % crossword.columns !== crossword.columns - 1 && crossword.cells[i + 1]) {
        assert.ok(crossword.clues.some(clue => clue.direction === "Across" && clue.cells.includes(i) && clue.cells.includes(i + 1)));
      }
      if (crossword.cells[i + crossword.columns]) {
        assert.ok(crossword.clues.some(clue => clue.direction === "Down" && clue.cells.includes(i) && clue.cells.includes(i + crossword.columns)));
      }
    });
  }
});

test("Word Trail uses each target letter only once for repeated guesses", () => {
  assert.deepEqual(trailFeedback("EERIE", "CEDAR"), {
    exact: [false, true, false, false, false],
    elsewhere: ["R"],
    absent: ["E", "I", "E"],
  });
  assert.deepEqual(trailFeedback("EERIE", "SHEEP"), {
    exact: [false, false, false, false, false],
    elsewhere: ["E", "E"],
    absent: ["R", "I", "E"],
  });
});

test("LaTeX includes both news sections, new puzzles, sources and a separate answer page", () => {
  const news = JSON.parse(readFileSync(new URL("../site/news.json", import.meta.url), "utf8"));
  const edition = makeEdition(opening);
  const latex = makeLatex(edition, news);
  assert.match(latex, /\\documentclass/);
  assert.match(latex, /Spain .*RTVE/);
  assert.match(latex, /Sarkozy/);
  assert.match(latex, /\\section\*\{Mini crossword\}/);
  assert.match(latex, /\\section\*\{Word Trail\}/);
  assert.match(latex, /\\section\*\{Daily general knowledge\}/);
  assert.match(latex, /Philippa Foot/);
  assert.match(latex, /\\begin\{tikzpicture\}/);
  assert.match(latex, /\\#ooxCCLDDJEELAAJKooIoJKooIFFooxoHHooo\/18/);
  assert.equal(latex.match(/\\newpage/g).length, 3);
  assert.match(latex, /\\newpage[\s\S]*\\section\*\{Answer key\}/);
  assert.match(latex, /\\end\{document\}/);
});
