import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { makeEdition, rushURL, shiftDay, solutionCount, todayKey, validDay } from "../site/edition.js";
import { makeLatex } from "../site/print.js";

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

test("LaTeX includes both news sections, puzzles, citations and a separate answer page", () => {
  const news = JSON.parse(readFileSync(new URL("../site/news.json", import.meta.url), "utf8"));
  const edition = makeEdition(opening);
  const latex = makeLatex(edition, news);
  assert.match(latex, /\\documentclass/);
  assert.match(latex, /Brussels approves Spain/);
  assert.match(latex, /Sarkozy/);
  assert.match(latex, /\\begin\{tikzpicture\}/);
  assert.match(latex, /\\#ooxCCLDDJEELAAJKooIoJKooIFFooxoHHooo\/18/);
  assert.equal(latex.match(/\\newpage/g).length, 2);
  assert.match(latex, /\\newpage[\s\S]*\\section\*\{Answer key\}/);
  assert.match(latex, /\\end\{document\}/);
});
