import { editionZone, formatDay, makeEdition, rushURL, savedMandalaFor, shiftDay, todayKey, validDay } from "./edition.js";
import { drawVine, mandalaPainter } from "./art.js";
import { featuredArticle, wikipediaIntro, wikipediaLicense } from "./reading.js";
import { wireCrossword, wireWordTrail } from "./games-ui.js";
import { refreshSinc } from "./live-news.js";
import { wireWordSearch } from "./word-search-ui.js";

const $ = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const today = todayKey();
const requested = params.get("date");
const historical = validDay(requested) && requested >= "2000-01-02" && requested < today;
const edition = makeEdition(historical ? requested : today);
let news = null;
const liveNews = {};
const newsRegions = ["spain", "world"];
let knowledge = edition.knowledge;
let region = "spain";
let lastNewsRequest = 0;
let newsTimer;
let newsRequest = 0;
const newsInterval = 30 * 60 * 1000;
const newsClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: editionZone, year: "numeric", month: "short", day: "numeric",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "short",
});

function element(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}
const link = (href, label, cls = "") => element("a", { href, class: cls, target: "_blank", rel: "noopener noreferrer" }, label);
const button = (text, cls = "button") => element("button", { type: "button", class: cls }, text);
const status = () => element("p", { class: "status", role: "status" });

function readProgress(name, fallback) {
  try {
    const key = edition.key + ":" + name;
    const saved = localStorage.getItem("danactetus:" + key) ?? localStorage.getItem("danacletus:" + key);
    return JSON.parse(saved) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveProgress(name, value) {
  try {
    localStorage.setItem("danactetus:" + edition.key + ":" + name, JSON.stringify(value));
  } catch {
    // Games remain playable with in-memory progress when storage is disabled.
  }
}

function storyTimestamp(story) {
  const timestamp = Date.parse(story.timestamp);
  if (!Number.isFinite(timestamp)) return formatDay(story.date);
  const label = story.timestampKind === "updated" ? "Updated " : "Published ";
  return label + newsClock.format(timestamp);
}

function storiesFor(key) {
  const published = (news?.regions?.[key]?.items ?? []).filter(story => story.body?.length && story.license && story.source);
  const urls = new Set(published.map(story => story.url));
  return [...(liveNews[key]?.items ?? []).filter(story => !urls.has(story.url)), ...published];
}

function renderNews(resetScroll = false) {
  const content = $("#news-list");
  const scrollTop = resetScroll ? 0 : content.scrollTop;
  const updated = $("#news-updated");
  const count = $("#news-count");
  const section = news?.regions?.[region];
  const items = storiesFor(region);
  content.setAttribute("aria-label", region === "spain" ? "Spain news" : "World news");
  updated.textContent = "";
  count.textContent = "";
  if (!items.length) {
    content.replaceChildren(element("p", { class: "quiet" },
      "No readable stories are available for this edition."));
    return;
  }
  const stories = items.map(story => {
    const open = element("button", {
      type: "button", class: "story-open", lang: "es", "aria-haspopup": "dialog",
    }, story.title);
    open.onclick = () => showReader({ ...story, language: "es" });
    return element("li", { class: "story" }, open, element("div", { class: "story-meta" },
      element("strong", {}, story.source),
      element("time", { datetime: story.timestamp ?? story.date }, storyTimestamp(story))));
  });
  content.replaceChildren(element("ul", { class: "news-items" }, ...stories));
  content.scrollTop = scrollTop;
  const sources = new Set(items.map(item => item.source)).size;
  count.textContent = items.length + (items.length === 1 ? " story" : " stories") +
    " · " + sources + (sources === 1 ? " source" : " sources");
  const checkedAt = liveNews[region]?.checkedAt;
  if (checkedAt && checkedAt > (Date.parse(section?.fetchedAt) || 0)) {
    updated.textContent = "Live source checked " + newsClock.format(checkedAt);
  } else if (section?.fetchedAt) {
    updated.textContent = "Feed refreshed " + newsClock.format(new Date(section.fetchedAt));
  } else if (section) {
    updated.textContent = "Bulletin · " + formatDay(section.key ?? news.key);
  }
}

const reader = $("#article-reader");
let readingStory;
const bodyTags = { heading: "h3", quote: "blockquote", item: "p", paragraph: "p" };

function renderReaderBody(blocks) {
  $("#reader-body").replaceChildren(...blocks.map(({ kind, text }) =>
    element(bodyTags[kind] ?? "p", {}, kind === "item" ? "• " + text : text)));
}

function showReader(story) {
  readingStory = story;
  $("#reader-source").textContent = story.source;
  $("#reader-title").textContent = story.title;
  $("#reader-article").lang = story.language;
  const author = $("#reader-author");
  author.hidden = !story.author;
  author.textContent = story.author ?? "";
  const time = $("#reader-date");
  time.hidden = !story.date;
  time.dateTime = story.timestamp ?? story.date ?? "";
  time.textContent = story.date ? storyTimestamp(story) : "";
  $("#reader-original").href = story.url;
  const license = $("#reader-license");
  license.href = story.license.url;
  license.textContent = story.license.name;
  $("#reader-format").hidden = story.language !== "es";
  renderReaderBody(story.body);
  reader.showModal();
  reader.querySelector(".reader-scroll").scrollTop = 0;
}

async function loadJson(path, options) {
  try {
    const result = await fetch(path, options);
    if (result.ok) return await result.json();
  } catch {
    return null;
  }
  return null;
}

async function loadNews({ force = false, signal } = {}) {
  const request = ++newsRequest;
  lastNewsRequest = Date.now();
  if (!historical) {
    clearTimeout(newsTimer);
    newsTimer = setTimeout(refreshNews, newsInterval);
  }
  const path = historical ? "news/" + edition.key + ".json" : "news.json";
  const current = await loadJson(force ? path + "?refresh=" + lastNewsRequest : path,
    { cache: force ? "no-store" : "no-cache", signal });
  if (request !== newsRequest) return false;
  if (historical && current?.key !== edition.key) {
    const fallback = await loadJson("news.json");
    news = fallback?.key === edition.key ? fallback : null;
  } else {
    if (!current && news) return false;
    if (news && current?.key === news.key &&
        newsRegions.every(key => current.regions?.[key]?.fetchedAt === news.regions?.[key]?.fetchedAt)) return true;
    news = current;
  }
  renderNews();
  return Boolean(current?.regions);
}

function refreshNews() {
  if (document.hidden || reader.open) return;
  const remaining = newsInterval - (Date.now() - lastNewsRequest);
  if (remaining <= 0) {
    loadNews();
  } else {
    clearTimeout(newsTimer);
    newsTimer = setTimeout(refreshNews, remaining);
  }
}

async function refreshNewsNow() {
  const refresh = $("#news-refresh");
  if (refresh.getAttribute("aria-disabled") === "true") return;
  const message = $("#news-refresh-status");
  refresh.setAttribute("aria-disabled", "true");
  message.textContent = "Checking for new stories…";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const previous = new Map(newsRegions.map(key => [key, new Map(storiesFor(key).map(story => [story.url, story]))]));
    const [published, spain] = await Promise.allSettled([
      loadNews({ force: true, signal: controller.signal }),
      refreshSinc(edition.key, previous.get("spain"), controller.signal),
    ]);
    if (spain.status === "fulfilled") {
      liveNews.spain = { items: spain.value, checkedAt: Date.now() };
      renderNews();
    }
    const found = newsRegions.flatMap(key => storiesFor(key).filter(story => !previous.get(key).has(story.url))).length;
    const checked = spain.status === "fulfilled" ? "Agencia SINC checked." :
      published.value ? "Latest published bulletin checked. The live feed is unavailable." : "Couldn’t refresh news. Try again shortly.";
    const changes = found ? `${found} new ${found === 1 ? "story" : "stories"}. ` :
      published.value || spain.status === "fulfilled" ? "No new stories found. " : "";
    message.textContent = changes + checked;
  } finally {
    clearTimeout(timeout);
    refresh.removeAttribute("aria-disabled");
  }
}

async function loadKnowledge() {
  const archived = await loadJson("knowledge/" + edition.key + ".json");
  if (archived?.url) {
    knowledge = archived;
  } else {
    try {
      knowledge = await featuredArticle(edition.key) ?? knowledge;
    } catch {
      // The edition already has a date-based Wikipedia reading.
    }
  }
  renderKnowledge();
}

function wireQuiz() {
  const area = $("#quiz-play");
  let answers = readProgress("quiz", []);
  let index = answers.length;

  function render(focus = false) {
    if (index >= edition.quiz.length) {
      const score = answers.filter((answer, i) => answer === edition.quiz[i].answer).length;
      const retry = button("Play again");
      retry.onclick = () => {
        answers = [];
        index = 0;
        saveProgress("quiz", answers);
        render(true);
      };
      const result = element("p", { class: "quiz-question", tabindex: "-1" }, "You got " + score + " out of 5.");
      area.replaceChildren(result, element("div", { class: "controls" }, retry));
      if (focus) result.focus();
      return;
    }

    const item = edition.quiz[index];
    const progress = element("div", { class: "quiz-progress" },
      ...edition.quiz.map((_, i) => element("span", { class: i <= index ? "active" : "", "aria-hidden": "true" })),
      element("span", { class: "quiz-count" }, "Question " + (index + 1) + " of " + edition.quiz.length),
    );
    const question = element("p", { class: "quiz-question", tabindex: "-1" }, item.question);
    const result = status();
    const next = button(index === edition.quiz.length - 1 ? "See score" : "Next question", "button button-green");
    next.hidden = true;
    next.onclick = () => {
      index++;
      render(true);
    };
    const choices = item.choices.map((answer, i) => element("button", { type: "button", class: "choice" },
      element("span", { "aria-hidden": "true" }, String.fromCharCode(65 + i)), answer,
    ));
    choices.forEach((choice, i) => {
      choice.onclick = () => {
        const answer = item.choices[i];
        answers[index] = answer;
        saveProgress("quiz", answers);
        choices.forEach((candidate, j) => {
          candidate.disabled = true;
          if (item.choices[j] === item.answer) candidate.classList.add("correct");
        });
        if (answer !== item.answer) choice.classList.add("incorrect");
        result.textContent = answer === item.answer ? "Correct!" : "Answer: " + item.answer;
        next.hidden = false;
        next.focus();
      };
    });
    area.replaceChildren(progress, question, element("div", { class: "quiz-choices" }, ...choices),
      element("div", { class: "quiz-actions" }, result, next));
    if (focus) question.focus();
  }

  render();
}

const sudokuButtons = [...document.querySelectorAll("[data-sudoku-level]")];
const sudokuProgress = new Map();
function wireSudoku(level) {
  const { puzzle, solution } = edition.sudokus[level];
  const progressKey = "sudoku-" + level;
  if (!sudokuProgress.has(level)) {
    const saved = readProgress(progressKey, null);
    sudokuProgress.set(level, saved ?? (level === edition.defaultSudoku ? readProgress("sudoku", {}) : {}));
  }
  const entries = sudokuProgress.get(level);
  const sudokuStatus = $("#sudoku-status");
  sudokuStatus.textContent = "";
  sudokuButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.sudokuLevel === level)));
  $("#sudoku-grid").setAttribute("aria-label", level + " Sudoku grid");
  const inputs = puzzle.map((clue, i) => {
    const input = element("input", {
      type: "text", inputmode: "numeric", maxlength: "1", autocomplete: "off",
      "aria-label": "Row " + (Math.floor(i / 9) + 1) + ", column " + (i % 9 + 1),
    });
    input.value = clue || entries[i] || "";
    input.readOnly = Boolean(clue);
    input.addEventListener("input", () => {
      input.value = input.value.replace(/[^1-9]/g, "").slice(0, 1);
      if (input.value) entries[i] = input.value;
      else delete entries[i];
      input.removeAttribute("data-error");
      sudokuStatus.textContent = "";
      saveProgress(progressKey, entries);
    });
    input.addEventListener("keydown", event => {
      const offset = { ArrowRight: i % 9 < 8 ? 1 : 0, ArrowLeft: i % 9 > 0 ? -1 : 0, ArrowDown: 9, ArrowUp: -9 }[event.key];
      if (!offset || !inputs[i + offset]) return;
      event.preventDefault();
      inputs[i + offset].focus();
    });
    input.addEventListener("focus", () => input.select());
    return input;
  });
  $("#sudoku-grid").replaceChildren(...inputs);
  $("#sudoku-check").onclick = () => {
    let incorrect = 0;
    let empty = 0;
    inputs.forEach((cell, i) => {
      const wrong = cell.value && Number(cell.value) !== solution[i];
      if (wrong) incorrect++;
      if (!cell.value) empty++;
      cell.toggleAttribute("data-error", Boolean(wrong));
    });
    if (incorrect) sudokuStatus.textContent = incorrect + (incorrect === 1 ? " entry needs" : " entries need") + " another look.";
    else if (empty) sudokuStatus.textContent = empty + " blank squares left. Your entries are correct so far.";
    else sudokuStatus.textContent = "Solved!";
  };
  $("#sudoku-reset").onclick = () => {
    inputs.forEach((cell, i) => {
      if (!cell.readOnly) cell.value = "";
      cell.removeAttribute("data-error");
      delete entries[i];
    });
    sudokuStatus.textContent = "Your entries have been cleared.";
    saveProgress(progressKey, entries);
  };
}

function wireMandala() {
  const canvas = $("#mandala");
  const tools = [
    ["Fern", "#aac187"], ["Pink", "#e7a3b8"], ["Gold", "#ecd07c"], ["Lavender", "#c9b8e3"],
    ["Sky", "#a9c8d8"], ["Peach", "#efb997"], ["Erase colour", "#fffefa"],
  ];
  let selected = 0;
  const saved = readProgress("mandala-v2", null);
  const previous = saved === null ? readProgress("mandala", {}) : {};
  const hasLegacyColours = Object.keys(previous).length > 0;
  const progressKey = hasLegacyColours ? "mandala" : "mandala-v2";
  let colours = hasLegacyColours ? previous : saved ?? {};
  const shapes = hasLegacyColours ? savedMandalaFor(edition.key) : edition.mandala;
  const painter = mandalaPainter(canvas, shapes, "#465043");
  const swatches = tools.map(([name, colour], i) => {
    const swatch = element("button", {
      type: "button", class: "swatch", "aria-pressed": String(i === 0),
      "aria-label": name, title: name,
    });
    swatch.style.backgroundColor = colour;
    swatch.onclick = () => {
      swatches[selected].setAttribute("aria-pressed", "false");
      selected = i;
      swatch.setAttribute("aria-pressed", "true");
    };
    return swatch;
  });
  $("#palette").replaceChildren(...swatches);
  canvas.onclick = event => {
    const shape = painter.shapeAt(event.clientX, event.clientY);
    if (shape === -1) return;
    colours[shape] = tools[selected][1];
    painter.paint(colours);
    saveProgress(progressKey, colours);
  };
  $("#mandala-reset").onclick = () => {
    colours = {};
    painter.paint();
    saveProgress(progressKey, colours);
  };
  painter.paint(colours);
}

function wireWords() {
  const solved = readProgress("words", {});
  const forms = edition.words.map(({ answer, clue, scrambled }, i) => {
    const id = "word-" + i;
    const field = element("input", {
      type: "text", name: id, id, autocomplete: "off", placeholder: "Your answer",
      autocapitalize: "characters", spellcheck: "false",
    });
    field.value = solved[i] || "";
    const check = element("button", { type: "submit", class: "button" }, "Check");
    const feedback = status();
    if (solved[i]) feedback.textContent = "Solved!";
    const label = element("label", { for: id }, element("strong", { class: "letters" }, scrambled),
      element("span", { class: "word-clue" }, clue));
    const form = element("form", { class: "word-form" }, label, field, check, feedback);
    form.onsubmit = event => {
      event.preventDefault();
      if (field.value.trim().toUpperCase() === answer) {
        feedback.textContent = "Solved!";
        solved[i] = answer;
        field.value = answer;
        saveProgress("words", solved);
      } else {
        feedback.textContent = "Try another arrangement.";
      }
    };
    return form;
  });
  $("#words").replaceChildren(...forms);
}

function wireTimer() {
  const seconds = 15 * 60;
  let left = seconds;
  let deadline = 0;
  let interval;
  const action = $("#timer-action");
  const output = $("#timer-time");
  const timerStatus = $("#timer-status");
  const render = () => {
    output.value = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
    action.textContent = deadline ? "Pause timer" : (left > 0 && left < seconds ? "Resume timer" : "Start timer");
  };
  function tick() {
    left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (!left) {
      clearInterval(interval);
      deadline = 0;
      timerStatus.textContent = "Movement break complete.";
    }
    render();
  }
  action.onclick = () => {
    if (deadline) {
      tick();
      deadline = 0;
      clearInterval(interval);
    } else {
      if (!left) left = seconds;
      timerStatus.textContent = "";
      deadline = Date.now() + left * 1000;
      interval = setInterval(tick, 200);
    }
    render();
  };
  $("#timer-reset").onclick = () => {
    clearInterval(interval);
    deadline = 0;
    left = seconds;
    timerStatus.textContent = "";
    render();
  };
}

function renderCuriosities() {
  const [logicTitle, question, solution] = edition.logic;
  const philosophy = edition.philosophy;
  const cards = [
    ["Science discovery", edition.science],
    ["Philosophy question", { title: philosophy.title, text: philosophy.question }],
    ["From history", edition.history],
    ["Logic puzzle", { title: logicTitle, text: question }],
    ["Good news revisited", edition.goodNews],
  ];
  $("#curiosity-grid").replaceChildren(...cards.map(([category, story]) => {
    const card = element("article", { class: "card" }, element("p", { class: "kicker" }, category),
      element("h3", {}, story.title), element("p", {}, story.text));
    if (story.url) card.append(link(story.url, story.source, "source"));
    if (category === "Philosophy question") {
      card.classList.add("philosophy-card");
      card.append(
        element("p", { class: "philosopher" }, philosophy.person),
        element("p", {}, philosophy.context),
        link(philosophy.url, "Stanford Encyclopedia of Philosophy", "source"),
      );
    }
    if (category === "Logic puzzle") card.append(element("details", {}, element("summary", {}, "Show answer"), element("p", {}, solution)));
    return card;
  }));
}

function renderKnowledge() {
  const card = $("#daily-reading");
  const open = element("button", {
    type: "button", class: "button button-green", id: "knowledge-open", "aria-haspopup": "dialog",
  }, "Read introduction");
  const article = knowledge;
  open.onclick = () => openKnowledge(article);
  const credit = element("div", { class: "reading-credit" }, open);
  if (knowledge.excerpt) credit.append(link(wikipediaLicense, "Wikipedia contributors · CC BY-SA 4.0", "reading-license"));
  card.replaceChildren(
    element("p", { class: "kicker" }, "Daily general knowledge"),
    element("h3", {}, knowledge.title),
    element("p", {}, knowledge.text),
    credit,
  );
}

async function openKnowledge(article) {
  const paragraphs = strings => strings.map(text => ({ kind: "paragraph", text }));
  const story = {
    title: article.title, source: "Wikipedia · Introduction", author: "Wikipedia contributors",
    url: article.url, language: "en", license: { name: "CC BY-SA 4.0", url: wikipediaLicense },
    body: paragraphs(article.intro ?? ["Loading the introduction…"]),
  };
  showReader(story);
  if (article.intro?.length) return;
  let intro;
  try {
    intro = await wikipediaIntro(article.url);
  } catch {
    intro = [];
  }
  if (reader.open && readingStory === story) {
    renderReaderBody(paragraphs(intro.length ? intro : [article.text, "The complete introduction is temporarily unavailable."]));
  }
}

const date = $("#edition-date");
date.dateTime = edition.key;
date.textContent = edition.label;
$("#previous").href = "?date=" + shiftDay(edition.key, -1);
if (edition.key === "2000-01-02") $("#previous").hidden = true;
if (!historical) $("#today").setAttribute("aria-current", "date");
document.querySelectorAll(".vine").forEach(drawVine);
document.querySelectorAll(".tab").forEach(tab => {
  tab.onclick = () => {
    region = tab.dataset.region;
    document.querySelectorAll(".tab").forEach(t => t.setAttribute("aria-pressed", String(t === tab)));
    renderNews(true);
  };
});
reader.onclick = event => {
  if (event.target === event.currentTarget) event.currentTarget.close();
};

const rushLink = $("#rush-source");
rushLink.href = rushURL(edition.rush);
$("#rush-moves").textContent = edition.rush.split("/")[1] + "+ moves";
$("#rush-play").onclick = () => {
  const frame = element("iframe", {
    title: "Michael Fogleman’s daily Rush Hour puzzle", src: "vendor/rush/index.html#" + edition.rush,
  });
  $("#rush-window").replaceChildren(frame);
  frame.focus();
};

const [activity, ...steps] = edition.activity;
$("#move-title").textContent = activity;
$("#move-steps").replaceChildren(...steps.map(step => element("li", {}, step)));
wireQuiz();
const savedLevel = readProgress("sudoku-level", edition.defaultSudoku);
wireSudoku(Object.hasOwn(edition.sudokus, savedLevel) ? savedLevel : edition.defaultSudoku);
sudokuButtons.forEach(button => {
  button.onclick = () => {
    if (button.getAttribute("aria-pressed") === "true") return;
    const level = button.dataset.sudokuLevel;
    saveProgress("sudoku-level", level);
    wireSudoku(level);
  };
});
wireMandala();
wireWords();
const progress = { element, load: readProgress, save: saveProgress };
wireCrossword($("#crossword-play"), edition.crossword, progress);
wireWordTrail($("#trail-play"), edition.wordTrail, progress);
$("#word-search-theme").textContent = edition.wordSearch.theme;
wireWordSearch($("#word-search-play"), edition.wordSearch, progress);
wireTimer();
renderCuriosities();
renderKnowledge();
loadNews();
loadKnowledge();

if (!historical) {
  $("#news-refresh").hidden = false;
  $("#news-refresh").onclick = refreshNewsNow;
  const refreshDate = () => {
    if (todayKey() !== today) location.reload();
  };
  setInterval(refreshDate, 45000);
  reader.addEventListener("close", refreshNews);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      refreshDate();
      refreshNews();
    }
  });
}
