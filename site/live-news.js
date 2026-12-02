import { shiftDay, todayKey } from "./edition.js";

const sincFeed = "https://www.agenciasinc.es/feed/Noticias";
const sincLicense = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" };
const blockKinds = { P: "paragraph", H2: "heading", H3: "heading", H4: "heading", H5: "heading",
  LI: "item", BLOCKQUOTE: "quote", PRE: "paragraph" };
const blocks = Object.keys(blockKinds).join(", ").toLowerCase();
const paywallSelector = ".paywall-content, .subscriber-only, .paywall-container, .locked-content, .premium-only, .article-paywall";
const omitted = "aside, audio, button, figure, figcaption, form, iframe, nav, script, style, svg, video, " +
  ".contenido-relacionado, .contenido_destacado, .texto_destacado_columna, .texto_destacado_central, " +
  ".wp-caption, .wp-caption-text, .article-share, .related-content";

function parseHTML(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  return template.content;
}

function compact(text) {
  return text.replace(/\s+/g, " ").trim();
}

function articleURL(value, host) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.hostname.replace(/^www\./, "") === host &&
        !url.username && !url.password && !url.port && url.pathname !== "/") return url.origin + url.pathname;
  } catch {
    return null;
  }
  return null;
}

function articleBody(root) {
  root.querySelectorAll(omitted).forEach(node => node.remove());
  root.querySelectorAll("br").forEach(node => node.replaceWith(" "));
  const body = [...root.querySelectorAll(blocks)].filter(node => !node.parentElement?.closest(blocks))
    .map(node => ({ kind: blockKinds[node.tagName], text: compact(node.textContent) })).filter(block => block.text);
  const paragraphs = body.filter(block => block.kind === "paragraph");
  return paragraphs.length >= 3 && paragraphs.map(block => block.text).join(" ").split(" ").length >= 120 ? body : null;
}

function hasPaywall(html, root) {
  return /["']?isAccessibleForFree["']?\s*:\s*["']?(?:false|0)\b/i.test(html) ||
    root.querySelector(paywallSelector) || [...root.querySelectorAll("meta")].some(node =>
      [node.getAttribute("name"), node.getAttribute("property"), node.getAttribute("itemprop")]
        .some(value => value?.toLowerCase() === "isaccessibleforfree") && /^(?:false|0)$/i.test(node.content.trim()));
}

async function sincArticle(candidate, signal) {
  try {
    const response = await fetch(candidate.url, { cache: "no-cache", credentials: "omit", signal });
    const url = articleURL(response.url, "agenciasinc.es");
    if (!response.ok || !url) return null;
    const html = await response.text();
    if (!/Derechos:\s*<strong>\s*Creative Commons/i.test(html)) return null;
    const page = parseHTML(html);
    const article = page.querySelector(".ngl-vt-article_full_body, #ngl-vt-article_full_body");
    if (!article || hasPaywall(html, page)) return null;
    const body = articleBody(article);
    if (!body) return null;
    const author = compact(page.querySelector('meta[name="author"]')?.content ?? "");
    return { ...candidate, url, body, source: "Agencia SINC", author: author && author !== "SINC" ? author + " · SINC" : "SINC",
      license: sincLicense };
  } catch {
    return null;
  }
}

export async function refreshSinc(day, known, signal) {
  const response = await fetch(sincFeed, { cache: "no-cache", credentials: "omit", signal });
  if (!response.ok) throw new Error("Agencia SINC feed unavailable");
  const feed = new DOMParser().parseFromString(await response.text(), "application/xml");
  if (!feed.querySelector("rss > channel")) throw new Error("Agencia SINC returned an invalid feed");
  const earliest = shiftDay(day, -7);
  const candidates = new Map();
  for (const item of feed.querySelectorAll("channel > item")) {
    if (item.querySelector("author")?.textContent.trim() !== "SINC") continue;
    const url = articleURL(item.querySelector("link")?.textContent.trim(), "agenciasinc.es");
    const time = new Date(item.querySelector("pubDate")?.textContent);
    if (!url || candidates.has(url) || !Number.isFinite(time.getTime())) continue;
    const date = todayKey(time);
    if (date < earliest || date > day) continue;
    const title = compact(parseHTML(item.querySelector("title")?.textContent ?? "").textContent);
    if (!title) continue;
    candidates.set(url, { url, title, date, timestamp: time.toISOString(), timestampKind: "published" });
    if (candidates.size === 8) break;
  }
  const checked = await Promise.all([...candidates.values()].map(candidate => {
    const previous = known.get(candidate.url);
    return Date.parse(previous?.timestamp) === Date.parse(candidate.timestamp) ? previous : sincArticle(candidate, signal);
  }));
  if (signal.aborted) throw new Error("Agencia SINC check timed out");
  return checked.filter(Boolean).slice(0, 6);
}
