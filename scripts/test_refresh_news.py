import importlib.util
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("refresh_news", Path(__file__).with_name("refresh-news.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class HeadlineTest(unittest.TestCase):
    def test_atom_items_strip_trackers_and_skip_non_publisher_links(self):
        feed = module.FEEDS["spain"][0]
        contents = b"""
            <feed xmlns="http://www.w3.org/2005/Atom">
              <entry><title>Una noticia</title><published>2026-11-30T14:00:00Z</published>
                <link rel="alternate" href="https://www.elsaltodiario.com/noticias/una-noticia?source=test"/>
                <author><name>Redaccion</name></author>
              </entry>
              <entry><title>Otra noticia</title><published>2026-12-01T14:00:00Z</published>
                <link rel="alternate" href="https://other.example/una-noticia-42"/>
              </entry>
            </feed>
        """
        items = list(module.syndicated_items(contents, feed, "2026-12-01"))
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["url"], "https://www.elsaltodiario.com/noticias/una-noticia")
        self.assertEqual(items[0]["date"], "2026-11-30")
        self.assertEqual(items[0]["authors"], ["Redaccion"])
        self.assertEqual(items[0]["timestamp"], "2026-11-30T14:00:00+00:00")
        self.assertEqual(items[0]["timestampKind"], "published")

    def test_atom_update_time_is_identified_as_an_update(self):
        contents = b"""<feed><entry><title>Una noticia</title>
            <link href="https://www.elsaltodiario.com/noticias/una-noticia"/>
            <updated>2026-12-01T10:35:12+01:00</updated>
            </entry></feed>"""
        [story] = list(module.syndicated_items(contents, module.FEEDS["spain"][0], "2026-12-01"))
        self.assertEqual(story["timestamp"], "2026-12-01T10:35:12+01:00")
        self.assertEqual(story["timestampKind"], "updated")

    def test_readable_article_preserves_body_and_excludes_embeds(self):
        feed = module.FEEDS["spain"][0]
        candidate = {
            "url": "https://www.elsaltodiario.com/noticias/una-noticia",
            "title": "Una noticia publica", "date": "2026-12-01", "authors": ["Redaccion"], "encoded": "",
        }
        paragraph = "Texto de prueba para una noticia sin restricciones de acceso. " * 5
        article = f'''<nav><p>Menu del sitio</p></nav><div id="{feed.body_marker}">
          <p>{paragraph}</p><figure><figcaption>Caption with separate rights</figcaption></figure>
          <h2>Segunda parte</h2><p>{paragraph}</p><script>window.untrusted = true;</script>
          <p>Ultimo parrafo. {paragraph}</p></div><p>Outside content</p>'''
        with patch.object(module, "download", return_value=(article.encode(), "utf-8", candidate["url"])):
            story = module.readable_story(candidate, feed)
            self.assertEqual([block["kind"] for block in story["body"]], ["paragraph", "heading", "paragraph", "paragraph"])
            self.assertTrue(story["body"][-1]["text"].startswith("Ultimo parrafo."))
            self.assertEqual(story["author"], "Redaccion")
            self.assertEqual(story["license"]["url"], feed.license_url)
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

    def test_rss_body_keeps_author_and_translator(self):
        feed = module.FEEDS["world"][1]
        paragraph = "Texto de prueba para una noticia sin restricciones de acceso. " * 5
        candidate = {
            "url": "https://es.globalvoices.org/2026/12/01/una-noticia/",
            "title": "Una noticia publica", "date": "2026-12-01", "authors": ["Traductora"],
            "encoded": f"<p>{paragraph}</p>" * 3,
        }
        page = (b'<meta name="author" content="Original"><div id="post-header-credit">'
                b'<a><img src="portrait.jpg"></a><a>Original</a><a>Colaboradora</a><a>Traductora</a></div>')
        with patch.object(module, "download", return_value=(page, "utf-8", candidate["url"])):
            self.assertEqual(module.readable_story(candidate, feed)["author"], "Original · Colaboradora · Traductora")

    def test_mix_keeps_multiple_publishers_near_the_top(self):
        one = [{"url": "/a1"}, {"url": "/a2"}]
        two = [{"url": "/b1"}, {"url": "/b2"}]
        self.assertEqual(module.mix_sources([one, two]), [one[0], two[0], one[1], two[1]])


if __name__ == "__main__":
    unittest.main()
