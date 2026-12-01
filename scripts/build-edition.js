import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { makeEdition, shiftDay, todayKey, validDay } from "../site/edition.js";
import { featuredArticle, wikipediaIntro } from "../site/reading.js";

const { values } = parseArgs({
  options: {
    date: { type: "string", default: todayKey() },
    out: { type: "string", default: "dist" },
    offline: { type: "boolean" },
  },
});
const day = values.date;
if (!validDay(day)) throw new Error("Provide an edition date as YYYY-MM-DD.");

const output = resolve(values.out);
const archive = resolve(".edition-cache");
const snapshots = join(archive, "full-news");
const readings = join(archive, "knowledge");
const earliest = shiftDay(day, -13);
const json = path => existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + "\n");

function run(program, args) {
  const result = spawnSync(program, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(program + " failed with exit code " + result.status);
}

for (const path of [output, snapshots, readings]) mkdirSync(path, { recursive: true });
cpSync("site", output, { recursive: true });
const initial = json("site/news.json");
const initialSnapshot = join(snapshots, initial.key + ".json");
if (!existsSync(initialSnapshot)) writeJson(initialSnapshot, initial);

const current = join(snapshots, day + ".json");
if (!values.offline) run("python", ["scripts/refresh-news.py", day, current]);

const bulletin = { key: day, regions: {} };
for (const file of readdirSync(snapshots).sort()) {
  const key = file.slice(0, -5);
  if (!file.endsWith(".json") || !validDay(key) || key < earliest || key > day) continue;
  for (const [region, data] of Object.entries(json(join(snapshots, file)).regions)) {
    bulletin.regions[region] = { key, ...data };
  }
}

const newsOutput = join(output, "news");
const readingOutput = join(output, "knowledge");
mkdirSync(newsOutput, { recursive: true });
mkdirSync(readingOutput, { recursive: true });
writeJson(join(output, "news.json"), bulletin);
for (const file of readdirSync(snapshots)) {
  const key = file.slice(0, -5);
  if (!file.endsWith(".json") || !validDay(key)) continue;
  if (!values.offline && key < earliest) unlinkSync(join(snapshots, file));
  if (key >= earliest && key <= day) copyFileSync(join(snapshots, file), join(newsOutput, file));
}

const edition = makeEdition(day);
const readingPath = join(readings, day + ".json");
let reading = json(readingPath) ?? edition.knowledge;
if (!values.offline) {
  try {
    reading = await featuredArticle(day) ?? reading;
  } catch (error) {
    console.warn("Wikipedia featured article:", error.message);
  }
  try {
    const intro = await wikipediaIntro(reading.url);
    if (intro.length) reading = { ...reading, intro };
  } catch (error) {
    console.warn("Wikipedia introduction:", error.message);
  }
  writeJson(readingPath, reading);
}
for (const file of readdirSync(readings)) {
  const key = file.slice(0, -5);
  if (!file.endsWith(".json") || !validDay(key)) continue;
  if (!values.offline && key < earliest) unlinkSync(join(readings, file));
  if (key >= earliest && key <= day) copyFileSync(join(readings, file), join(readingOutput, file));
}
writeJson(join(readingOutput, day + ".json"), reading);
