import { trailFeedback, wordTrailAnswers } from "./word-games.js";

export function wireCrossword(area, puzzle, { element: el, load, save }) {
  const entries = load("crossword", {});
  const inputs = new Map();
  const cluesByCell = new Map();
  const clueButtons = new Map();
  let active = puzzle.clues[0];
  const label = clue => clue.number + " " + clue.direction;
  const clueText = clue => clue.clue + " (" + clue.cells.length + ")";
  const activeText = el("p", { class: "crossword-active", "aria-live": "polite" });
  const result = el("p", { class: "status", role: "status" });
  const grid = el("div", { class: "crossword-grid", role: "group", "aria-label": "Crossword squares" });
  grid.style.setProperty("--columns", puzzle.columns);

  for (const clue of puzzle.clues) {
    for (const i of clue.cells) {
      if (!cluesByCell.has(i)) cluesByCell.set(i, []);
      cluesByCell.get(i).push(clue);
    }
  }

  function select(clue) {
    active = clue;
    for (const [i, input] of inputs) input.toggleAttribute("data-active", clue.cells.includes(i));
    for (const [entry, button] of clueButtons) button.setAttribute("aria-pressed", String(entry === clue));
    activeText.textContent = label(clue) + " · " + clueText(clue);
  }

  function focusCell(i, direction = active.direction) {
    const clues = cluesByCell.get(i);
    if (!clues) return;
    select(clues.find(clue => clue.direction === direction) ?? clues[0]);
    inputs.get(i).focus();
  }

  puzzle.cells.forEach((cell, i) => {
    const square = el("div", { class: cell ? "crossword-square" : "crossword-block" });
    grid.append(square);
    if (!cell) return;
    if (cell.number) square.append(el("span", { class: "crossword-number", "aria-hidden": "true" }, String(cell.number)));
    const input = el("input", {
      type: "text", maxlength: "1", autocomplete: "off", autocapitalize: "characters", spellcheck: "false",
      "aria-label": "Row " + (Math.floor(i / puzzle.columns) + 1) + ", column " + (i % puzzle.columns + 1) +
        ", " + cluesByCell.get(i).map(label).join(" and "),
    });
    input.value = entries[i] ?? "";
    inputs.set(i, input);
    square.append(input);
    input.onfocus = () => {
      if (!active.cells.includes(i)) select(cluesByCell.get(i).find(clue => clue.direction === active.direction) ?? cluesByCell.get(i)[0]);
      input.select();
    };
    input.oninput = () => {
      input.value = input.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 1);
      if (input.value) entries[i] = input.value;
      else delete entries[i];
      input.removeAttribute("aria-invalid");
      result.textContent = "";
      save("crossword", entries);
      const next = active.cells[active.cells.indexOf(i) + 1];
      if (input.value && next !== undefined) focusCell(next);
    };
    input.onkeydown = event => {
      const directions = {
        ArrowLeft: ["Across", -1], ArrowRight: ["Across", 1],
        ArrowUp: ["Down", -1], ArrowDown: ["Down", 1],
      };
      if (event.key === " ") {
        event.preventDefault();
        const other = cluesByCell.get(i).find(clue => clue !== active);
        if (other) select(other);
      } else if (event.key === "Backspace" && !input.value) {
        const previous = active.cells[active.cells.indexOf(i) - 1];
        if (previous !== undefined) focusCell(previous);
      } else if (directions[event.key]) {
        event.preventDefault();
        const [direction, offset] = directions[event.key];
        const clue = cluesByCell.get(i).find(clue => clue.direction === direction);
        if (!clue) return;
        select(clue);
        const next = clue.cells[clue.cells.indexOf(i) + offset];
        if (next !== undefined) focusCell(next, direction);
      }
    };
  });

  const clueColumns = ["Across", "Down"].map(direction => el("div", {},
    el("h4", {}, direction),
    el("ol", {}, ...puzzle.clues.filter(clue => clue.direction === direction).map(clue => {
      const button = el("button", { type: "button", class: "crossword-clue", "aria-pressed": "false" },
        el("b", {}, String(clue.number)), clueText(clue));
      button.onclick = () => {
        focusCell(clue.cells.find(i => !inputs.get(i).value) ?? clue.cells[0], direction);
      };
      clueButtons.set(clue, button);
      return el("li", {}, button);
    })),
  ));
  const check = el("button", { type: "button", class: "button button-green" }, "Check crossword");
  check.onclick = () => {
    let incorrect = 0;
    let empty = 0;
    for (const [i, input] of inputs) {
      const wrong = input.value && input.value !== puzzle.cells[i].letter;
      if (wrong) incorrect++;
      if (!input.value) empty++;
      if (wrong) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    }
    if (incorrect) result.textContent = incorrect + (incorrect === 1 ? " letter needs" : " letters need") + " another look.";
    else if (empty) result.textContent = empty + " blank squares left.";
    else result.textContent = "Crossword solved!";
  };
  const hint = el("button", { type: "button", class: "button", "aria-label": "Hint for the selected answer" }, "Hint");
  hint.onclick = () => {
    const index = active.cells.find(i => !inputs.get(i).value) ??
      active.cells.find(i => inputs.get(i).value !== puzzle.cells[i].letter);
    if (index === undefined) {
      result.textContent = label(active) + " is already correct.";
      return;
    }
    const input = inputs.get(index);
    const letter = puzzle.cells[index].letter;
    input.value = entries[index] = letter;
    input.removeAttribute("aria-invalid");
    save("crossword", entries);
    result.textContent = "Letter " + (active.cells.indexOf(index) + 1) + " in " + label(active) + " is " + letter + ".";
  };
  const clear = el("button", { type: "button", class: "button" }, "Clear entries");
  clear.onclick = () => {
    for (const [i, input] of inputs) {
      input.value = "";
      input.removeAttribute("aria-invalid");
      delete entries[i];
    }
    save("crossword", entries);
    result.textContent = "Entries cleared.";
  };
  area.replaceChildren(activeText, grid, el("div", { class: "crossword-clues" }, ...clueColumns),
    el("div", { class: "controls" }, check, hint, clear), result);
  select(active);
}

export function wireWordTrail(area, answer, { element: el, load, save }) {
  const maxGuesses = 7;
  const guesses = load("word-trail", []);
  const counter = el("p", { class: "trail-count" });
  const log = el("ol", { class: "trail-log", "aria-label": "Your guesses and clues" });
  const field = el("input", {
    type: "text", maxlength: "5", autocomplete: "off", autocapitalize: "characters", spellcheck: "false",
    "aria-label": "Five-letter guess", placeholder: "Your guess",
  });
  const submit = el("button", { type: "submit", class: "button button-green" }, "Guess");
  const form = el("form", { class: "trail-form" }, field, submit);
  const result = el("p", { class: "status", role: "status" });
  let dictionary;
  let pending = false;
  let finished;

  function render() {
    const solved = guesses.includes(answer);
    finished = solved || guesses.length === maxGuesses;
    counter.textContent = Math.max(0, maxGuesses - guesses.length) + " of " + maxGuesses + " guesses left";
    log.replaceChildren(...guesses.map(guess => {
      const { exact, elsewhere, absent } = trailFeedback(guess, answer);
      const letters = [...guess].map((letter, i) => el("span", {
        class: exact[i] ? "trail-exact" : "", "aria-label": exact[i] ? letter + ", in place" : letter,
      }, letter));
      const location = el("span", { class: "trail-clues" },
        "Elsewhere: " + (elsewhere.length ? elsewhere.join(", ") : "none") +
        " · Absent: " + (absent.length ? absent.join(", ") : "none"));
      return el("li", {}, el("span", { class: "trail-letters" }, ...letters), location);
    }));
    form.hidden = finished;
    if (finished) result.textContent = solved
      ? "Solved in " + guesses.length + (guesses.length === 1 ? " guess!" : " guesses!")
      : "Today’s word was " + answer + ".";
  }

  field.oninput = () => {
    field.value = field.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
    result.textContent = "";
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (finished || pending) return;
    const guess = field.value;
    if (!/^[A-Z]{5}$/.test(guess)) {
      result.textContent = "Enter five letters.";
      return;
    }
    if (guesses.includes(guess)) {
      result.textContent = "You already tried that word.";
      return;
    }
    pending = true;
    submit.disabled = true;
    dictionary ??= fetch("vendor/english/five-letter.txt")
      .then(response => response.ok ? response.text() : null)
      .then(text => text ? new Set([...text.trim().split(/\s+/), ...wordTrailAnswers]) : null)
      .catch(() => null);
    const words = await dictionary;
    pending = false;
    submit.disabled = false;
    if (words && !words.has(guess)) {
      result.textContent = "That word is outside this puzzle’s dictionary.";
      return;
    }
    guesses.push(guess);
    save("word-trail", guesses);
    field.value = "";
    result.textContent = "";
    render();
    if (!finished) field.focus();
  };
  area.replaceChildren(counter, form, result, log);
  render();
}
