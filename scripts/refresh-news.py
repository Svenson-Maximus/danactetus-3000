import argparse
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from itertools import zip_longest
from pathlib import Path
from urllib.parse import quote, urljoin, urlsplit, urlunsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree


@dataclass(frozen=True)
class Feed:
    source: str
    url: str
    article_host: str
    kind: str = "rss"


FEEDS = {
    "spain": (
        Feed("RTVE Noticias", "https://www.rtve.es/noticias/espana/", "rtve.es", "headings"),
        Feed("Europa Press", "https://www.europapress.es/rss/rss.aspx?ch=66", "europapress.es"),
        Feed("The Conversation España", "https://theconversation.com/es/articles.atom", "theconversation.com"),
    ),
    "world": (
        Feed("RTVE Noticias", "https://www.rtve.es/noticias/internacional/", "rtve.es", "headings"),
        Feed("DW Español", "https://rss.dw.com/rdf/rss-sp-all", "dw.com"),
        Feed("Noticias ONU", "https://news.un.org/feed/subscribe/es/news/all/rss.xml", "news.un.org"),
    ),
}
ARTICLE = re.compile(r"/noticias/(\d{4})(\d{2})(\d{2})/[^/]+/\d+\.shtml$")
HEADINGS = {"h2", "h3", "h4"}
FREE_MARKUP = re.compile(r"""["']?isAccessibleForFree["']?\s*:\s*["']?(?:false|0)\b""", re.IGNORECASE)
GATE_CLASSES = {"paywall-content", "subscriber-only", "paywall-container", "locked-content", "premium-only", "article-paywall"}
MAX_PER_SOURCE = 5


def compact(text):
    return " ".join(text.split())


class Snippet(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)


def plain(text):
    snippet = Snippet()
    snippet.feed(text or "")
    return compact(" ".join(snippet.parts))


def summary_for(text, title):
    text = plain(text)
    if len(text) < 70 or text.casefold() == title.casefold():
        return ""
    words = text.split()
    if len(words) <= 25:
        return text
    preview = words[:25]
    stop = next((i + 1 for i in range(len(preview) - 1, 8, -1) if preview[i].endswith((".", "!", "?"))), None)
    return " ".join(preview[:stop]).rstrip(",;:") + ("" if stop else "…")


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
    request = Request(url, headers={"User-Agent": "Danactetus news reader (https://github.com/Svenson-Maximus/danacletus-3000)"})
    with urlopen(request, timeout=9) as response:
        contents = response.read(4 * 1024 * 1024)
        return contents, response.headers.get_content_charset() or "utf-8", response.geturl()


class Headlines(HTMLParser):
    def __init__(self, base_url, edition):
        super().__init__(convert_charrefs=True)
        self.base_url = base_url
        self.edition = datetime.fromisoformat(edition).date()
        self.items = {}
        self.anchor = None
        self.heading = None

    def handle_starttag(self, tag, attrs):
        if tag in HEADINGS:
            self.heading = {"link": self.anchor, "text": []}
        if tag == "a":
            self.anchor = dict(attrs).get("href")
            if self.heading is not None and self.anchor:
                self.heading["link"] = self.anchor

    def handle_data(self, data):
        if self.heading is not None:
            self.heading["text"].append(data)

    def handle_endtag(self, tag):
        if tag == "a":
            self.anchor = None
        if tag not in HEADINGS or self.heading is None:
            return
        heading, self.heading = self.heading, None
        title = compact("".join(heading["text"]))
        raw_url = heading["link"]
        if not raw_url or not 18 <= len(title) <= 235:
            return
        url = urlsplit(urljoin(self.base_url, raw_url))
        match = ARTICLE.fullmatch(url.path)
        if url.hostname != "www.rtve.es" or url.scheme != "https" or not match:
            return
        date = datetime.fromisoformat("-".join(match.groups())).date()
        if not self.edition - timedelta(days=7) <= date <= self.edition:
            return
        clean_url = "https://www.rtve.es" + url.path
        self.items.setdefault(clean_url, {"title": title, "date": date.isoformat(), "url": clean_url})


def article_date(value):
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).date()
    except ValueError:
        try:
            return parsedate_to_datetime(value).date()
        except (TypeError, ValueError):
            return None


def syndicated_items(contents, feed, edition):
    root = ElementTree.fromstring(contents)
    latest = datetime.fromisoformat(edition).date()
    oldest = latest - timedelta(days=7)
    seen = set()
    for entry in root.findall(".//{*}item") or root.findall(".//{*}entry"):
        title = plain(entry.findtext("{*}title", ""))
        raw_date = next((entry.findtext("{*}" + field) for field in ("pubDate", "published", "date", "updated")
                         if entry.findtext("{*}" + field)), "")
        date = article_date(raw_date)
        raw_url = next((node.get("href") or node.text for node in entry.findall("{*}link")
                        if node.get("rel", "alternate") == "alternate" and (node.get("href") or node.text)), "")
        url = clean_url(raw_url, feed.article_host)
        if not title or not date or not oldest <= date <= latest or not url or url in seen:
            continue
        seen.add(url)
        yield {
            "title": title, "date": date.isoformat(), "url": url,
            "description": entry.findtext("{*}summary") or entry.findtext("{*}description") or "",
        }


class ArticlePage(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.description = ""
        self.article = False
        self.gated = False
        self.paragraphs = []
        self.article_paragraphs = []
        self.article_depth = 0
        self.paragraph = None
        self.summary_depth = 0
        self.highlights = []
        self.highlight = None

    def handle_starttag(self, tag, fields):
        attrs = dict(fields)
        classes = set((attrs.get("class") or "").split())
        if tag == "article" or "articleBody" in (attrs.get("itemprop") or "").split():
            self.article = True
        if tag == "article":
            self.article_depth += 1
        if classes & GATE_CLASSES:
            self.gated = True
        if tag == "div" and (self.summary_depth or (self.article_depth and "summary" in classes)):
            self.summary_depth += 1
        if tag == "li" and self.summary_depth:
            self.highlight = []
        if tag == "meta":
            name = (attrs.get("property") or attrs.get("name") or attrs.get("itemprop") or "").lower()
            content = attrs.get("content") or ""
            if name in {"og:description", "description"} and (not self.description or name == "og:description"):
                self.description = content
            if name == "og:type" and content == "article":
                self.article = True
            if name == "isaccessibleforfree" and content.lower() in {"false", "0"}:
                self.gated = True
        if tag == "p":
            self.paragraph = []

    def handle_data(self, data):
        if self.paragraph is not None:
            self.paragraph.append(data)
        if self.highlight is not None:
            self.highlight.append(data)

    def handle_endtag(self, tag):
        if tag == "div" and self.summary_depth:
            self.summary_depth -= 1
        if tag == "li" and self.highlight is not None:
            self.highlights.append(compact("".join(self.highlight)))
            self.highlight = None
        if tag == "article":
            self.article_depth = max(0, self.article_depth - 1)
        if tag == "p" and self.paragraph is not None:
            text = compact("".join(self.paragraph))
            if len(text.split()) >= 12:
                self.paragraphs.append(text)
                if self.article_depth:
                    self.article_paragraphs.append(text)
            self.paragraph = None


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
    page = ArticlePage()
    page.feed(html)
    if page.gated or not page.article or len(page.paragraphs) < 2:
        return None
    title = candidate["title"]
    highlights = " ".join(line.rstrip(".") + "." for line in page.highlights[:2] if line)
    summary = (summary_for(candidate.get("description"), title) or summary_for(page.description, title)
               or summary_for(highlights, title))
    if not summary:
        summary = next((excerpt for text in page.article_paragraphs if (excerpt := summary_for(text, title))), "")
    if not summary:
        return None
    return {"title": title, "date": candidate["date"], "url": url, "source": feed.source, "summary": summary}


def fresh_stories(feed, edition, workers):
    try:
        raw, charset, _ = download(feed.url)
        if feed.kind == "headings":
            parser = Headlines(feed.url, edition)
            parser.feed(raw.decode(charset, errors="replace"))
            candidates = list(parser.items.values())
        else:
            candidates = list(syndicated_items(raw, feed, edition))
    except (OSError, ValueError, ElementTree.ParseError) as error:
        print(f"{feed.source}: {error}", file=sys.stderr)
        return []
    checked = workers.map(lambda item: readable_story(item, feed), candidates[:MAX_PER_SOURCE + 3])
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
    parser = argparse.ArgumentParser(description="Refresh the Danactetus news reader with verified public stories.")
    parser.add_argument("edition")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    with ThreadPoolExecutor(max_workers=6) as feeds, ThreadPoolExecutor(max_workers=8) as articles:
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
        print(f"{region}: {len(data['items'])} verified stories from {', '.join(names) or 'no sources'}")


if __name__ == "__main__":
    main()
