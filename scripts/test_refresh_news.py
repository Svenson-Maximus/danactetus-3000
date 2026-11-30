import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("refresh_news", Path(__file__).with_name("refresh-news.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class HeadlineTest(unittest.TestCase):
    def test_extracts_headlines_from_both_anchor_structures_and_filters_stale_links(self):
        parser = module.Headlines(module.FEEDS["spain"], "2026-12-01")
        story = "/noticias/20261130/una-noticia/123.shtml"
        parser.feed(f"""
            <a href="{story}?tracker=1"><h3>Una noticia &amp; otra noticia</h3></a>
            <h3><a href="{story}">Una noticia repetida</a></h3>
            <a href="/noticias/20261201/nueva/124.shtml"><h2>Lectura de <span>última hora</span></h2></a>
            <a href="/noticias/20260601/vieja/125.shtml"><h3>Una noticia demasiado antigua</h3></a>
            <h3><a href="https://ads.example/noticias/20261201/anuncio/126.shtml">No es una noticia publicada por RTVE</a></h3>
        """)
        items = list(parser.items.values())
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0], {
            "title": "Una noticia & otra noticia",
            "date": "2026-11-30",
            "url": "https://www.rtve.es" + story,
        })
        self.assertEqual(items[1]["title"], "Lectura de última hora")


if __name__ == "__main__":
    unittest.main()
