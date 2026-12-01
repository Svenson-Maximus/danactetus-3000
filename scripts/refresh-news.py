import argparse
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen

FEEDS = {
    "spain": "https://www.rtve.es/noticias/espana/",
    "world": "https://www.rtve.es/noticias/internacional/",
}
ARTICLE = re.compile(r"/noticias/(\d{4})(\d{2})(\d{2})/[^/]+/\d+\.shtml$")
HEADINGS = {"h2", "h3", "h4"}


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
        title = " ".join("".join(heading["text"]).split())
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


def fetch_headlines(url, edition):
    request = Request(url, headers={"User-Agent": "Danactetus Daily Brain Edition (+plain headline links)"})
    with urlopen(request, timeout=16) as response:
        contents = response.read(4 * 1024 * 1024).decode(response.headers.get_content_charset() or "utf-8")
    parser = Headlines(url, edition)
    parser.feed(contents)
    items = list(parser.items.values())[:12]
    if not items:
        raise ValueError("No recent article headings found")
    return {"fetchedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"), "items": items}


def main():
    parser = argparse.ArgumentParser(description="Refresh the Danactetus headline snapshot from RTVE.")
    parser.add_argument("edition")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    existing = json.loads(args.output.read_text(encoding="utf-8")) if args.output.exists() else {}
    regions = existing.get("regions", {})
    for region, url in FEEDS.items():
        try:
            regions[region] = fetch_headlines(url, args.edition)
        except (OSError, ValueError) as error:
            print(f"RTVE {region}: {error}", file=sys.stderr)
    if regions:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        result = {"key": args.edition, "regions": regions}
        args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
