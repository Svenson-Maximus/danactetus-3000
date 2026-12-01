import { mandalaPainter } from "./art.js";
import { activitySource, feedSources, rushURL } from "./edition.js";
import { wikipediaLicense } from "./reading.js";

const regions = [["spain", "Spain"], ["world", "World"]];
const headlineItems = (news, region) => news?.regions?.[region]?.items.slice(0, 3) ?? [];
const extras = edition => [
  ["Science discovery", edition.science],
  ["Philosophy question", {
    title: edition.philosophy.title, text: edition.philosophy.question,
    context: edition.philosophy.person + " — " + edition.philosophy.context,
    source: "Stanford Encyclopedia of Philosophy", url: edition.philosophy.url,
  }],
  ["From history", edition.history],
  ["Good news revisited", edition.goodNews],
];

const clueLabel = clue => clue.number + ". " + clue.clue + " (" + clue.answer.length + ")";
const answerLabel = clue => clue.number + " " + clue.direction + " — " + clue.answer;
const trailInstructions = "Find the five-letter word in seven guesses. Use the online hints or have a partner check each guess against the answer key.";

export function browserPrint(container, edition, news, el, knowledge = edition.knowledge) {
  const [activity, ...steps] = edition.activity;
  const text = value => el("p", {}, value);
  const heading = value => el("h2", {}, value);
  const link = (url, label) => el("a", { href: url }, label);
  const list = (tag, values) => el(tag, {}, ...values.map(value => el("li", {}, value)));
  const page = (...items) => el("section", { class: "paper-page" }, ...items);
  const row = (...items) => el("div", { class: "paper-row" }, ...items);
  const sudoku = (grid, label) => el("table", { class: "paper-sudoku", "aria-label": label },
    el("tbody", {}, ...Array.from({ length: 9 }, (_, i) =>
      el("tr", {}, ...grid.slice(i * 9, i * 9 + 9).map(digit => el("td", {}, String(digit || "")))))),
  );
  const canvas = el("canvas", { class: "paper-mandala", width: "900", height: "900", "aria-label": "Mandala outline" });
  mandalaPainter(canvas, edition.mandala, "#191919").paint();
  const { crossword } = edition;
  const crossGrid = el("table", { class: "paper-crossword", "aria-label": "Daily crossword" },
    el("tbody", {}, ...Array.from({ length: crossword.rows }, (_, i) =>
      el("tr", {}, ...crossword.cells.slice(i * crossword.columns, (i + 1) * crossword.columns).map(cell =>
        cell ? el("td", {}, cell.number ? el("small", {}, String(cell.number)) : "")
          : el("td", { class: "block" })),
      )),
    ),
  );

  container.replaceChildren(
    page(
      el("h1", {}, "The Danactetus-3000"),
      text("Daily Brain Edition · " + edition.label),
      heading("News desk"),
      ...regions.map(([region, name]) => {
        const stories = headlineItems(news, region);
        return el("div", {}, el("h3", {}, name + " · RTVE"),
          stories.length ? list("ul", stories.map(story => link(story.url, story.title + " (" + story.date + ")")))
            : el("p", {}, link(feedSources[region], "Read RTVE’s " + name + " headlines")));
      }),
      heading("The daily quiz"),
      el("ol", {}, ...edition.quiz.map(item => el("li", {},
        text(item.question), text(item.choices.map((choice, i) => String.fromCharCode(65 + i) + ". " + choice).join("   ·   "))))),
      heading("Daily movement · 15 minutes"),
      el("h3", {}, activity), list("ol", steps),
      text("Keep it easy enough to talk comfortably. Take breaks as needed."),
    ),
    page(
      heading("The puzzle patch"),
      row(el("div", {}, el("h3", {}, "Sudoku · " + edition.sudoku.difficulty), sudoku(edition.sudoku.puzzle, "Daily Sudoku")),
        el("div", {}, el("h3", {}, "Mandala"), canvas)),
      heading("Tangled words"),
      list("ol", edition.words.map(({ scrambled, clue }) => scrambled + " · " + clue + "  __________________")),
      heading("Logic puzzle · " + edition.logic[0]), text(edition.logic[1]),
      heading("Rush Hour"), el("p", {}, link(rushURL(edition.rush), "Play the daily board on Michael Fogleman’s site.")),
    ),
    page(
      heading("Mini crossword"), crossGrid,
      row(...["Across", "Down"].map(direction => el("div", {},
        el("h3", {}, direction),
        ...crossword.clues.filter(clue => clue.direction === direction).map(clue => text(clueLabel(clue))),
      ))),
      heading("Word Trail"), text(trailInstructions),
      el("ol", {}, ...Array.from({ length: 7 }, () => el("li", { class: "paper-guesses" },
        "___ ___ ___ ___ ___        Clues _____________________"))),
      heading("Daily general knowledge"), el("h3", {}, knowledge.title), text(knowledge.text),
      el("p", {}, link(knowledge.url, "Read on Wikipedia"),
        knowledge.excerpt ? " · " : "", knowledge.excerpt ? link(wikipediaLicense, "Wikipedia contributors · CC BY-SA 4.0") : ""),
    ),
    page(
      heading("Cabinet of curiosities"),
      ...extras(edition).map(([category, story]) => el("div", {},
        el("h3", {}, category), el("p", {}, (story.title ? story.title + ". " : "") + story.text),
        story.context ? text(story.context) : "",
        story.url ? el("p", {}, link(story.url, story.source)) : "",
      )),
      heading("Answer key"),
      row(el("div", {},
        el("h3", {}, "Quiz"), list("ol", edition.quiz.map(item => item.answer)),
        el("h3", {}, "Tangled words"), list("ol", edition.words.map(item => item.answer)),
        el("h3", {}, "Logic puzzle"), text(edition.logic[2])),
      el("div", {}, el("h3", {}, "Sudoku"), sudoku(edition.sudoku.solution, "Sudoku solution"),
        el("h3", {}, "Word Trail"), text(edition.wordTrail),
        el("h3", {}, "Mini crossword"), text(crossword.clues.map(answerLabel).join(" · ")))),
    ),
  );
}

const escaped = {
  "\\": "\\textbackslash{}", "{": "\\{", "}": "\\}", "#": "\\#", "$": "\\$",
  "%": "\\%", "&": "\\&", "_": "\\_", "^": "\\textasciicircum{}", "~": "\\textasciitilde{}",
  "‘": "`", "’": "'", "“": "``", "”": "''", "–": "--", "—": "---",
  "−": "\\ensuremath{-}", "÷": "\\ensuremath{\\div}", "·": "\\textperiodcentered{}",
};
const tex = text => String(text).replace(/[\\{}#$%&_^~‘’“”–—−÷·]/g, match => escaped[match]);
const texURL = url => encodeURI(url).replace(/%25([\da-f]{2})/gi, "%$1").replace(/[{}%#&_]/g, character => "\\" + character);
const href = (url, title) => "\\href{" + texURL(url) + "}{" + tex(title) + "}";
const section = title => "\\section*{" + tex(title) + "}";
const subsection = title => "\\subsection*{" + tex(title) + "}";
const put = lines => lines.flat(Infinity).filter(Boolean).join("\n");
const latexList = (name, items) => [
  "\\begin{" + name + "}",
  ...items.map(item => "\\item " + item),
  "\\end{" + name + "}",
];
const point = (x, y) => "(" + x.toFixed(2) + "," + y.toFixed(2) + ")";

function latexMandala(shapes) {
  return [
    "\\begin{tikzpicture}[x=0.25mm,y=-0.25mm,line width=0.24mm,draw=black!83]",
    ...shapes.map(shape => {
      if (shape.circle) {
        const [x, y, radius] = shape.circle;
        return "\\draw " + point(x, y) + " circle[radius=" + (radius * .25).toFixed(2) + "mm];";
      }
      const path = shape.path.map(([command, ...coords]) => {
        if (command === "M") return point(...coords);
        if (command === "Z") return "-- cycle";
        const [x1, y1, x2, y2, x, y] = coords;
        return ".. controls " + point(x1, y1) + " and " + point(x2, y2) + " .. " + point(x, y);
      });
      return "\\draw " + path.join(" ") + ";";
    }),
    "\\end{tikzpicture}",
  ];
}

function latexSudoku(grid, dimension) {
  return [
    "\\begin{tikzpicture}[x=" + dimension + "mm,y=-" + dimension + "mm,baseline=(current bounding box.north)]",
    "\\draw[step=" + dimension + "mm,gray!70,line width=0.18mm] (0,0) grid (9,9);",
    "\\foreach \\x in {0,3,6,9} {\\draw[line width=0.4mm] (\\x,0)--(\\x,9);\\draw[line width=0.4mm] (0,\\x)--(9,\\x);}",
    ...grid.map((digit, i) => digit ? "\\node at " + point(i % 9 + .5, Math.floor(i / 9) + .5) + " {" + digit + "};" : ""),
    "\\end{tikzpicture}",
  ];
}

function latexCrossword({ cells, columns, rows }) {
  return [
    "\\begin{tikzpicture}[x=5.8mm,y=-5.8mm]",
    ...cells.map((cell, i) => {
      const x = i % columns;
      const y = Math.floor(i / columns);
      if (!cell) return "\\fill[gray!18] " + point(x, y) + " rectangle ++(1,1);";
      if (cell.number) return "\\node[anchor=north west,inner sep=0.45mm,font=\\tiny] at " + point(x, y) + " {" + cell.number + "};";
      return "";
    }),
    "\\draw[step=5.8mm,gray!85,line width=0.22mm] (0,0) grid (" + columns + "," + rows + ");",
    "\\end{tikzpicture}\\par",
  ];
}

const columns = (left, right) => [
  "\\noindent\\begin{minipage}[t]{.47\\linewidth}\\vspace{0pt}", left,
  "\\end{minipage}\\hfill\\begin{minipage}[t]{.47\\linewidth}\\vspace{0pt}", right,
  "\\end{minipage}\\par",
];

export function makeLatex(edition, news, knowledge = edition.knowledge) {
  const [activity, ...steps] = edition.activity;
  const { crossword } = edition;
  return put([
    "% Compile with LuaLaTeX. Requires the LaTeX geometry, enumitem, xcolor, hyperref and TikZ packages.",
    "\\documentclass[10pt,a4paper]{article}",
    "\\usepackage[margin=16mm]{geometry}",
    "\\usepackage{enumitem,tikz,xcolor}",
    "\\usepackage[hidelinks]{hyperref}",
    "\\definecolor{inkgreen}{HTML}{2D553B}",
    "\\setlist{nosep,leftmargin=*}",
    "\\setlength{\\parindent}{0pt}",
    "\\setlength{\\parskip}{3pt}",
    "\\raggedbottom",
    "\\emergencystretch=2em",
    "\\hypersetup{pdftitle={The Danactetus-3000 | " + tex(edition.label) + "}}",
    "\\begin{document}",
    "{\\color{inkgreen}\\Huge\\bfseries The Danactetus-3000\\par}",
    "{\\large Daily Brain Edition \\textperiodcentered{} " + tex(edition.label) + "\\par}",
    "\\smallskip\\hrule",
    section("News desk"),
    regions.map(([region, name]) => {
      const stories = headlineItems(news, region);
      return [subsection(name + " · RTVE"), stories.length
        ? latexList("itemize", stories.map(item => href(item.url, item.title) + " {\\small(" + item.date + ")}"))
        : href(feedSources[region], "Read RTVE's " + name + " headlines")];
    }),
    section("The daily quiz"),
    latexList("enumerate", edition.quiz.map(item => tex(item.question) + "\\par {\\small "
      + item.choices.map((value, i) => String.fromCharCode(65 + i) + ". " + tex(value)).join("\\enspace ")
      + "}\\smallskip")),
    section("Daily movement · 15 minutes"),
    "{\\bfseries " + tex(activity) + "}\\par",
    latexList("enumerate", steps.map(tex)),
    tex("Keep it easy enough to talk comfortably. Take breaks as needed.") + "\\par",
    href(activitySource, "NHS gentle exercise guide"),
    "\\newpage",
    section("The puzzle patch"),
    columns(
      [subsection("Sudoku · " + edition.sudoku.difficulty), latexSudoku(edition.sudoku.puzzle, 7.5)],
      [subsection("Mandala"), latexMandala(edition.mandala)],
    ),
    section("Tangled words"),
    latexList("enumerate", edition.words.map(({ scrambled, clue }) => "\\textbf{" + tex(scrambled) + "} \\textperiodcentered{} " + tex(clue) + " \\hrulefill")),
    section("Logic puzzle · " + edition.logic[0]),
    tex(edition.logic[1]),
    "\\vspace{8mm}\\par\\hrule",
    section("Rush Hour"),
    href(rushURL(edition.rush), "Play the daily board on Michael Fogleman's site."),
    "\\newpage",
    section("Mini crossword"),
    latexCrossword(crossword),
    columns(...["Across", "Down"].map(direction => [
      subsection(direction),
      crossword.clues.filter(clue => clue.direction === direction).map(clue => tex(clueLabel(clue)) + "\\par"),
    ])),
    section("Word Trail"),
    tex(trailInstructions),
    latexList("enumerate", Array.from({ length: 7 }, () =>
      "\\mbox{\\rule{5mm}{.35pt} \\rule{5mm}{.35pt} \\rule{5mm}{.35pt} \\rule{5mm}{.35pt} \\rule{5mm}{.35pt}} \\qquad Clues \\hrulefill")),
    section("Daily general knowledge"),
    "{\\bfseries " + tex(knowledge.title) + "}\\par",
    tex(knowledge.text) + "\\par",
    href(knowledge.url, "Read on Wikipedia"),
    knowledge.excerpt ? " \\textperiodcentered{} " + href(wikipediaLicense, "Wikipedia contributors · CC BY-SA 4.0") : "",
    "\\newpage",
    section("Cabinet of curiosities"),
    extras(edition).map(([label, story]) => [
      subsection(label),
      (story.title ? "\\textbf{" + tex(story.title) + ".} " : "") + tex(story.text),
      story.context ? "\\par " + tex(story.context) : "",
      story.url ? "\\par " + href(story.url, story.source) : "",
    ]),
    section("Answer key"),
    columns(
      [
        subsection("Quiz"), latexList("enumerate", edition.quiz.map(item => tex(item.answer))),
        subsection("Tangled words"), latexList("enumerate", edition.words.map(item => tex(item.answer))),
        subsection("Logic puzzle"), tex(edition.logic[2]),
      ],
      [subsection("Sudoku"), latexSudoku(edition.sudoku.solution, 5),
        subsection("Word Trail"), tex(edition.wordTrail),
        subsection("Mini crossword"), tex(crossword.clues.map(answerLabel).join(" · "))],
    ),
    "\\end{document}",
    "",
  ]) + "\n";
}
