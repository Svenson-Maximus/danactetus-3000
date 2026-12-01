# The Danactetus-3000 · Daily Brain Edition

A daily notebook for mobile and desktop, inspired by a hand-lettered design. The edition follows the Europe/Madrid calendar. Puzzle and quiz progress is saved separately for each date in the browser. The theme starts with the device preference and the masthead toggle saves a manual choice.

## Local preview

Run `npm start` with Node.js and Python on the PATH. Open [the local preview](http://127.0.0.1:8000). The site starts with a dated RTVE bulletin. Run `npm test` and `python -m unittest discover -s scripts -p 'test_*.py'` to check edition generation and headline extraction.

## GitHub Pages

1. Push the `main` branch to a new GitHub repository. A public repository supports Pages on GitHub Free.
2. Under **Settings → Pages**, select **GitHub Actions** as the publishing source.
3. Under **Actions → Publish Daily Brain Edition**, click **Run workflow**.

The workflow builds on pushes to `main` and refreshes the issue twice a day on Madrid time. It publishes up to 12 Spanish-language headlines per region from RTVE and fetches the featured article of the day from Wikipedia. A rotating selection of Wikipedia readings covers days when the feed is unavailable. The workflow retains up to 14 days of news, readings and print PDFs in the Actions cache. Date-based puzzles and activities work for older editions too.

## Print

**Print edition** offers browser printing and a downloadable LaTeX file. On GitHub Pages it also offers the PDF compiled by LuaLaTeX when that day's build is available. The four A4 pages include a shorter news digest, the quiz, movement, a crossword grid, a Word Trail worksheet, a Wikipedia reading, and a separate answer page.

To build the site locally with PDFs, install LuaLaTeX with the geometry, enumitem, TikZ, xcolor and hyperref packages, then run `npm run edition`. Run `npm run edition -- --offline --source-only` to build the static files and LaTeX source from the bundled bulletin. Both commands write to `dist/`.

## Sources

- [RTVE Spain](https://www.rtve.es/noticias/espana/) and [RTVE World](https://www.rtve.es/noticias/internacional/) provide news links.
- [Michael Fogleman's MIT-licensed Rush Hour project](https://github.com/fogleman/rush/tree/3e3b8396891d1802b30cb3129ae31fdedb319480/web) provides the embedded player and the rotating boards. Its vendored browser player includes a small patch to keep touch drags on the board.
- The [Wikimedia featured feed](https://www.mediawiki.org/wiki/Wikifeeds_API) provides credited English Wikipedia excerpts. Philosophy prompts are paired with entries from the [Stanford Encyclopedia of Philosophy](https://plato.stanford.edu/).
- Word Trail uses a five-letter subset of [SCOWL's English dictionaries](https://github.com/en-wl/wordlist/releases/tag/rel-2026.02.25). The answer bank and mini crossword clues were written for this site.
- The [NHS flexibility guide](https://www.nhs.uk/live-well/exercise/flexibility-exercises/) is linked from the movement section.
- Caveat, DM Sans and Fraunces are available under the SIL Open Font License. The site uses standard HTML, CSS and JavaScript with no application framework or npm dependencies.
