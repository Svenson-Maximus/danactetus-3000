import { wordSearchLine } from "./word-search.js";

export function wireWordSearch(area, puzzle, { element: el, load, save }) {
  const { size, words, letters } = puzzle;
  const wordsToFind = new Set(words);
  const found = new Map();
  const grid = el("div", {
    class: "word-search-grid", role: "group", "aria-label": "Word search letters",
    "aria-describedby": "word-search-help",
  });
  grid.style.setProperty("--columns", size);
  const count = el("p", { class: "word-search-count" });
  const feedback = el("p", { class: "status", role: "status" });
  let anchor = null;
  let focusIndex = 0;
  let pressed = null;
  const cells = letters.map((letter, i) => el("button", {
    type: "button", class: "word-search-cell", tabindex: i === 0 ? "0" : "-1", "data-search-cell": String(i),
    "aria-label": letter + ", row " + (Math.floor(i / size) + 1) + ", column " + (i % size + 1),
  }, letter));
  const tags = words.map(word => el("li", {}, word));

  function match(path) {
    const text = path.map(i => letters[i]).join("");
    if (wordsToFind.has(text)) return text;
    const backwards = [...text].reverse().join("");
    return wordsToFind.has(backwards) ? backwards : null;
  }

  for (const [word, endpoints] of Object.entries(load("word-search", {}))) {
    if (!Array.isArray(endpoints) || endpoints.length !== 2 ||
        !endpoints.every(i => Number.isInteger(i) && i >= 0 && i < letters.length)) continue;
    if (match(wordSearchLine(size, ...endpoints)) === word) found.set(word, endpoints);
  }

  function paint(preview = anchor === null ? [] : [anchor]) {
    const selected = new Set(preview);
    const confirmed = new Set([...found.values()].flatMap(endpoints => wordSearchLine(size, ...endpoints)));
    cells.forEach((cell, i) => {
      cell.toggleAttribute("data-selected", selected.has(i));
      cell.toggleAttribute("data-found", confirmed.has(i));
    });
    tags.forEach((tag, i) => {
      const solved = found.has(words[i]);
      tag.toggleAttribute("data-found", solved);
      tag.setAttribute("aria-label", words[i] + (solved ? ", found" : ""));
    });
    const total = found.size + " of " + words.length + " found";
    if (count.textContent !== total) count.textContent = total;
  }

  function finish(start, end) {
    anchor = null;
    const path = wordSearchLine(size, start, end);
    const word = match(path);
    if (!word) {
      feedback.textContent = path.length ? "No hidden word on that line." : "Choose letters on a straight line.";
    } else if (found.has(word)) {
      feedback.textContent = word + " is already found.";
    } else {
      found.set(word, [start, end]);
      save("word-search", Object.fromEntries(found));
      feedback.textContent = found.size === words.length ? "All " + words.length + " words found!" : "Found " + word + ".";
    }
    paint();
  }

  function select(index) {
    if (anchor !== null && anchor !== index) {
      finish(anchor, index);
      return;
    }
    anchor = anchor === index ? null : index;
    feedback.textContent = anchor === null ? "" : "First letter selected. Choose the last letter.";
    paint();
  }

  function activateCell(index, focus = true) {
    cells[focusIndex].tabIndex = -1;
    focusIndex = index;
    cells[index].tabIndex = 0;
    if (focus) cells[index].focus({ preventScroll: true });
  }

  function cellIndex(node) {
    const cell = node?.closest("[data-search-cell]");
    return cell && grid.contains(cell) ? Number(cell.dataset.searchCell) : null;
  }

  grid.addEventListener("pointerdown", event => {
    const index = cellIndex(event.target);
    if (!event.isPrimary || event.button !== 0 || index === null) return;
    event.preventDefault();
    pressed = { id: event.pointerId, index, dragged: false };
    grid.setPointerCapture(event.pointerId);
    activateCell(index, event.pointerType !== "touch");
    paint([index]);
  });

  grid.addEventListener("pointermove", event => {
    if (event.pointerId !== pressed?.id) return;
    const index = cellIndex(document.elementFromPoint(event.clientX, event.clientY));
    if (index === null) return;
    pressed.dragged ||= index !== pressed.index;
    if (pressed.dragged) paint(wordSearchLine(size, pressed.index, index));
  });

  grid.addEventListener("pointerup", event => {
    if (event.pointerId !== pressed?.id) return;
    const { index, dragged } = pressed;
    pressed = null;
    const end = cellIndex(document.elementFromPoint(event.clientX, event.clientY));
    if (end === null) paint();
    else if (end !== index) finish(index, end);
    else if (!dragged) select(index);
    else paint();
  });

  grid.addEventListener("lostpointercapture", event => {
    if (event.pointerId !== pressed?.id) return;
    pressed = null;
    paint();
  });

  grid.addEventListener("click", event => {
    const index = cellIndex(event.target);
    if (event.detail === 0 && index !== null) select(index);
  });

  grid.addEventListener("keydown", event => {
    const index = cellIndex(event.target);
    if (index === null) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!event.repeat) select(index);
      return;
    }
    if (event.key === "Escape") {
      anchor = null;
      feedback.textContent = "";
      paint();
      return;
    }
    const offset = {
      ArrowLeft: index % size > 0 ? -1 : 0,
      ArrowRight: index % size < size - 1 ? 1 : 0,
      ArrowUp: -size,
      ArrowDown: size,
    }[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    if (cells[index + offset]) activateCell(index + offset);
  });

  grid.append(...cells);
  area.replaceChildren(grid, el("div", { class: "word-search-words" }, count,
    el("ul", { class: "word-search-list", "aria-label": "Words to find" }, ...tags), feedback));
  paint();
}
