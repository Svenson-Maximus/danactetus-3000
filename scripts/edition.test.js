import assert from "node:assert/strict";
import test from "node:test";
import { difficultyOf, makeEdition, rushURL, shiftDay, solutionCount, sudokuLevels, todayKey, validDay } from "../site/edition.js";
import { trailFeedback } from "../site/word-games.js";
import { makeWordSearch, wordSearchLine } from "../site/word-search.js";
import { legacyMandalaFor, makeMandala } from "../site/mandala.js";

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
    assert.deepEqual(Object.keys(edition.sudokus), sudokuLevels);
    for (const level of sudokuLevels) {
      const { puzzle, solution, difficulty } = edition.sudokus[level];
      assert.equal(difficulty, level);
      assert.equal(difficultyOf(puzzle), level);
      assert.equal(solutionCount(puzzle), 1);
      assert.equal(solutionCount(solution), 1);
      assert.ok(puzzle.every((clue, i) => !clue || clue === solution[i]));
      assert.equal(seen.has(puzzle.join("")), false);
      seen.add(puzzle.join(""));
    }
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

test("daily word searches contain every word across all eight directions", () => {
  const steps = [-1, 0, 1].flatMap(row => [-1, 0, 1].flatMap(col => row || col ? [[row, col]] : []));
  const seen = new Set();
  for (let day = -20; day < 365; day++) {
    const { size, words, letters } = makeWordSearch(day);
    assert.equal(letters.length, size ** 2);
    assert.match(letters.join(""), /^[A-Z]+$/);
    assert.equal(words.length, 8);
    assert.equal(new Set(words).size, words.length);
    assert.equal(seen.has(letters.join("")), false);
    seen.add(letters.join(""));
    const used = new Set();
    for (const word of words) {
      let found = false;
      for (let start = 0; start < letters.length; start++) {
        if (letters[start] !== word[0]) continue;
        const row = Math.floor(start / size);
        const col = start % size;
        for (const [dr, dc] of steps) {
          const endRow = row + dr * (word.length - 1);
          const endCol = col + dc * (word.length - 1);
          if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) continue;
          const path = wordSearchLine(size, start, endRow * size + endCol);
          if (path.map(i => letters[i]).join("") !== word) continue;
          used.add([dr, dc].join(","));
          found = true;
        }
      }
      assert.equal(found, true, word + " on day " + day);
    }
    assert.equal(used.size, 8);
  }
  assert.deepEqual(makeWordSearch(0), makeWordSearch(0));
  assert.deepEqual(wordSearchLine(12, 39, 0), [39, 26, 13, 0]);
  assert.deepEqual(wordSearchLine(12, 0, 25), []);
});

test("daily mandalas have varied, reproducible closed shapes", () => {
  const signatures = new Set();
  for (let day = -20; day < 365; day++) {
    const shapes = makeMandala(day);
    const signature = JSON.stringify(shapes);
    assert.ok(!signatures.has(signature));
    signatures.add(signature);
    assert.ok(shapes.length > 20);
    for (const shape of shapes) {
      if (shape.circle) {
        const [x, y, radius] = shape.circle;
        assert.ok(radius > 0 && x - radius >= 0 && y - radius >= 0 && x + radius <= 300 && y + radius <= 300);
      } else {
        assert.equal(shape.path[0][0], "M");
        assert.equal(shape.path.at(-1)[0], "Z");
        for (const [, ...coords] of shape.path) assert.ok(coords.every(value => Number.isFinite(value) && value >= 0 && value <= 300));
      }
    }
  }
  assert.deepEqual(makeMandala(0), makeMandala(0));
  assert.notDeepEqual(makeMandala(0), legacyMandalaFor(0));
  assert.notEqual(makeMandala(0).filter(shape => shape.circle).length, makeMandala(1).filter(shape => shape.circle).length);
});
