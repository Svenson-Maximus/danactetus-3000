import argparse
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from itertools import zip_longest
import json
from pathlib import Path
import re
import sys
from urllib.parse import quote, urlsplit, urlunsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree


@dataclass(frozen=True)
class Feed:
    source: str
    url: str
    article_host: str
    license_name: str
    license_url: str
    body_marker: str = ""


def el_salto(section):
    return Feed(
        "El Salto", f"https://www.elsaltodiario.com/{section}/feed", "elsaltodiario.com",
        "CC BY-SA 3.0 ES", "https://creativecommons.org/licenses/by-sa/3.0/es/", "contenido-principal-articulo",
    )


FEEDS = {
    "spain": (
        el_salto("actualidad"),
        Feed("Agencia SINC", "https://www.agenciasinc.es/feed/Noticias", "agenciasinc.es",
             "CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/", "ngl-vt-article_full_body"),
    ),
    "world": (
        el_salto("global"),
        Feed("Global Voices en Español", "https://es.globalvoices.org/feed/", "es.globalvoices.org",
             "CC BY 3.0", "https://creativecommons.org/licenses/by/3.0/"),
    ),
}

MAX_PER_SOURCE = 6
FREE_MARKUP = re.compile(r"""["']?isAccessibleForFree["']?\s*:\s*["']?(?:false|0)\b""", re.IGNORECASE)
GATE_CLASSES = {"paywall-content", "subscriber-only", "paywall-container", "locked-content", "premium-only", "article-paywall"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
OMIT_TAGS = {"aside", "audio", "button", "figure", "figcaption", "form", "iframe", "nav", "script", "style", "svg", "video"}
OMIT_CLASSES = {
    "contenido-relacionado", "contenido_destacado", "texto_destacado_columna", "texto_destacado_central",
    "wp-caption", "wp-caption-text", "article-share", "related-content",
}
BLOCKS = {"p": "paragraph", "h2": "heading", "h3": "heading", "h4": "heading",
          "h5": "heading", "li": "item", "blockquote": "quote", "pre": "paragraph"}


def compact(text):
    return " ".join(text.split())


class PlainText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)


def plain(text):
    parser = PlainText()
    parser.feed(text or "")
    return compact("".join(parser.parts))


def clean_url(value, hostname):
    try:
        url = urlsplit(value)
        if url.scheme != "https" or not url.hostname or url.hostname.removeprefix("www.") != hostname or url.username:
            return ""
        if url.path in ("", "/"):
            return ""
        return urlunsplit((url.scheme, url.netloc, quote(url.path, safe="/%:@+"), "", ""))
    except ValueError:
        return ""


def download(url):
    request = Request(url, headers={"User-Agent": "Danactetus news reader (https://github.com/Svenson-Maximus/danactetus-3000)"})
    with urlopen(request, timeout=9) as response:
        contents = response.read(4 * 1024 * 1024)
        return contents, response.headers.get_content_charset() or "utf-8", response.geturl()


def article_datetime(value):
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        try:
            return parsedate_to_datetime(value)
        except (TypeError, ValueError):
            return None


def syndicated_items(contents, feed, edition):
    parser = ElementTree.XMLPullParser(["end"])
    parser.feed(contents)
    latest = datetime.fromisoformat(edition).date()
    oldest = latest - timedelta(days=7)
    seen = set()
    # Read complete entries even when a large feed extends past the download limit.
    for _, entry in parser.read_events():
        if entry.tag.split("}")[-1] not in {"item", "entry"}:
            continue
        title = plain(entry.findtext("{*}title", ""))
        stamp = None
        stamp_kind = None
        for field in ("pubDate", "published", "date", "updated"):
            stamp = article_datetime(entry.findtext("{*}" + field, ""))
            if stamp is not None:
                stamp_kind = "updated" if field == "updated" else "published"
                break
        date = stamp.date() if stamp else None
        raw_url = next((node.get("href") or node.text for node in entry.findall("{*}link")
                        if node.get("rel", "alternate") == "alternate" and (node.get("href") or node.text)), "")
        url = clean_url(raw_url, feed.article_host)
        if not title or not date or not oldest <= date <= latest or not url or url in seen:
            continue
        seen.add(url)
        names = [plain(node.findtext("{*}name") or node.text) for node in entry.findall("{*}author")]
        creator = plain(entry.findtext("{*}creator"))
        yield {
            "title": title, "date": date.isoformat(), "url": url,
            "timestamp": stamp.isoformat(timespec="seconds") if stamp.tzinfo else None,
            "timestampKind": stamp_kind if stamp.tzinfo else None,
            "authors": [name for name in [*names, creator] if name],
            "encoded": entry.findtext("{*}encoded") or "",
        }


class ArticleText(HTMLParser):
    def __init__(self, marker="", block_tags=None):
        super().__init__(convert_charrefs=True)
        self.marker = marker
        self.block_tags = block_tags or BLOCKS
        self.stack = []
        self.body = []
        self.block_tag = None
        self.parts = []
        self.author = ""
        self.gated = False

    def handle_starttag(self, tag, fields):
        attrs = dict(fields)
        classes = set((attrs.get("class") or "").split())
        if classes & GATE_CLASSES:
            self.gated = True
        if tag == "meta":
            name = (attrs.get("property") or attrs.get("name") or attrs.get("itemprop") or "").lower()
            content = attrs.get("content") or ""
            if name == "isaccessibleforfree" and content.lower() in {"false", "0"}:
                self.gated = True
            if name == "author":
                self.author = compact(content)
        _, selected, omitted = self.stack[-1] if self.stack else ("", not self.marker, False)
        if tag in VOID:
            if tag == "br" and selected and not omitted and self.block_tag:
                self.parts.append(" ")
            return
        selected = selected or self.marker == attrs.get("id") or self.marker in classes
        omitted = omitted or tag in OMIT_TAGS or bool(classes & OMIT_CLASSES)
        self.stack.append((tag, selected, omitted))
        if selected and not omitted and tag in self.block_tags:
            self.flush()
            self.block_tag = tag

    def handle_data(self, data):
        if self.block_tag and self.stack and not self.stack[-1][2]:
            self.parts.append(data)

    def handle_endtag(self, tag):
        index = next((i for i in range(len(self.stack) - 1, -1, -1) if self.stack[i][0] == tag), None)
        if index is None:
            return
        if tag == self.block_tag and not self.stack[index][2]:
            self.flush()
        del self.stack[index:]

    def flush(self):
        if self.block_tag:
            text = compact("".join(self.parts))
            if text:
                self.body.append({"kind": self.block_tags[self.block_tag], "text": text})
        self.block_tag = None
        self.parts.clear()


def readable_story(candidate, feed):
    try:
        raw, charset, final_url = download(candidate["url"])
    except (OSError, ValueError):
        return None
    url = clean_url(final_url, feed.article_host)
    if not url:
        return None
    html = raw.decode(charset, errors="replace")
    if FREE_MARKUP.search(html):
        return None
    page = ArticleText(feed.body_marker or "unselected-article-root")
    page.feed(html)
    if page.gated:
        return None

    if feed.article_host == "agenciasinc.es" and (
        candidate["authors"] != ["SINC"] or not re.search(r"Derechos:\s*<strong>\s*Creative Commons", html, re.I)
    ):
        return None

    if feed.body_marker:
        body = page.body
        byline = []
    else:
        # Global Voices supplies the licensed body in its RSS content module.
        supplied = ArticleText()
        supplied.feed(candidate["encoded"])
        body = supplied.body
        credits = ArticleText("post-header-credit", {"a": "author"})
        credits.feed(html)
        byline = [block["text"] for block in credits.body]
    paragraphs = [block["text"] for block in body if block["kind"] == "paragraph"]
    authors = list(dict.fromkeys([name for name in [page.author, *byline, *candidate["authors"]] if name]))
    if not authors or len(paragraphs) < 3 or sum(len(text.split()) for text in paragraphs) < 120:
        return None
    return {
        "title": candidate["title"], "date": candidate["date"], "url": url, "source": feed.source,
        "timestamp": candidate.get("timestamp"), "timestampKind": candidate.get("timestampKind"),
        "author": " · ".join(authors), "body": body,
        "license": {"name": feed.license_name, "url": feed.license_url},
    }


def fresh_stories(feed, edition, workers):
    try:
        raw, _, _ = download(feed.url)
        candidates = list(syndicated_items(raw, feed, edition))
    except (OSError, ValueError, ElementTree.ParseError) as error:
        print(f"{feed.source}: {error}", file=sys.stderr)
        return []
    checked = workers.map(lambda item: readable_story(item, feed), candidates[:MAX_PER_SOURCE + 4])
    return [story for story in checked if story][:MAX_PER_SOURCE]


def mix_sources(sources):
    seen = set()
    stories = []
    for lane in zip_longest(*sources):
        for story in lane:
            if story and story["url"] not in seen:
                seen.add(story["url"])
                stories.append(story)
    return stories


def main():
    parser = argparse.ArgumentParser(description="Refresh the Danactetus news reader with licensed full articles.")
    parser.add_argument("edition")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    with ThreadPoolExecutor(max_workers=4) as feeds, ThreadPoolExecutor(max_workers=8) as articles:
        pending = {
            region: [feeds.submit(fresh_stories, feed, args.edition, articles) for feed in sources]
            for region, sources in FEEDS.items()
        }
        refreshed = datetime.now(timezone.utc).isoformat(timespec="seconds")
        regions = {
            region: {"fetchedAt": refreshed, "items": mix_sources([future.result() for future in futures])}
            for region, futures in pending.items()
        }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    result = {"key": args.edition, "regions": regions}
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    for region, data in regions.items():
        names = sorted({story["source"] for story in data["items"]})
        print(f"{region}: {len(data['items'])} full articles from {', '.join(names) or 'no sources'}")


if __name__ == "__main__":
    main()
