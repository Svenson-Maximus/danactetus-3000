import importlib.util
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("refresh_news", Path(__file__).with_name("refresh-news.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class HeadlineTest(unittest.TestCase):
    def test_extracts_headlines_from_both_anchor_structures_and_filters_stale_links(self):
        parser = module.Headlines(module.FEEDS["spain"][0].url, "2026-12-01")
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

    def test_atom_items_strip_trackers_and_skip_non_publisher_links(self):
        feed = module.FEEDS["spain"][2]
        contents = b"""
            <feed xmlns="http://www.w3.org/2005/Atom">
              <entry><title>Una noticia</title><published>2026-11-30T14:00:00Z</published>
                <link rel="alternate" href="https://theconversation.com/una-noticia-42?source=test"/>
                <summary>Una descripcion del editor.</summary>
              </entry>
              <entry><title>Otra noticia</title><published>2026-12-01T14:00:00Z</published>
                <link rel="alternate" href="https://other.example/una-noticia-42"/>
              </entry>
            </feed>
        """
        items = list(module.syndicated_items(contents, feed, "2026-12-01"))
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["url"], "https://theconversation.com/una-noticia-42")
        self.assertEqual(items[0]["date"], "2026-11-30")

    def test_article_access_check_and_summary(self):
        feed = module.FEEDS["world"][1]
        candidate = {"url": "https://www.dw.com/es/un-articulo/a-123", "title": "Una noticia publica", "date": "2026-12-01"}
        description = "Este es un resumen publicado por el medio con informacion sobre la situacion que cubre el articulo y sus protagonistas."
        article = f'<meta property="og:description" content="{description}"><article><p>{description}</p><p>{description}</p></article>'
        with patch.object(module, "download", return_value=(article.encode(), "utf-8", candidate["url"])):
            self.assertEqual(module.readable_story(candidate, feed)["summary"], description)
        for marker in ('<script type="application/ld+json">{"isAccessibleForFree":false}</script>',
                       '<meta itemprop="isAccessibleForFree" content="false">',
                       '<section class="subscriber-only"></section>'):
            with self.subTest(marker=marker):
                with patch.object(module, "download", return_value=((article + marker).encode(), "utf-8", candidate["url"])):
                    self.assertIsNone(module.readable_story(candidate, feed))
        with patch.object(module, "download", return_value=(b"<article><p>Solo un adelanto</p></article>", "utf-8", candidate["url"])):
            self.assertIsNone(module.readable_story(candidate, feed))
        with patch.object(module, "download", side_effect=OSError("unavailable")):
            self.assertIsNone(module.readable_story(candidate, feed))

    def test_mix_keeps_multiple_publishers_near_the_top(self):
        one = [{"url": "/a1"}, {"url": "/a2"}]
        two = [{"url": "/b1"}, {"url": "/b2"}]
        self.assertEqual(module.mix_sources([one, two]), [one[0], two[0], one[1], two[1]])


if __name__ == "__main__":
    unittest.main()
