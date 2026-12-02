# The Danactetus-3000 · Daily Brain Edition

A daily notebook for mobile and desktop, inspired by a hand-lettered design. The edition follows the Europe/Madrid calendar. Each date has Easy, Medium and Hard Sudoku grids with separate saved entries. The theme starts with the device preference and the masthead toggle saves a manual choice.

The mini crossword builds a grid from 128 original clues across 16 topics. The daily word search hides eight themed words on a 12×12 grid, using all eight directions. The daily mandala varies its closed shapes, rings and symmetry. These puzzles use the edition date and save progress in the browser.

## Local preview

Run `npm start` with Node.js and Python on the PATH. Open [the local preview](http://127.0.0.1:8000). The site starts with a dated news snapshot. Run `npm test` and `python -m unittest discover -s scripts -p 'test_*.py'` to check edition generation and news extraction.

## GitHub Pages

1. Push the `main` branch to a new GitHub repository. A public repository supports Pages on GitHub Free.
2. Under **Settings → Pages**, select **GitHub Actions** as the publishing source.
3. Under **Actions → Publish Daily Brain Edition**, click **Run workflow**.

The workflow builds on pushes to `main` and schedules a refresh every 30 minutes at :07 and :37. News shows publisher timestamps and the feed refresh time in Madrid time. The workflow verifies public access and uses Spanish-language sources with Creative Commons text licenses. Each story opens its full text in the reader with author, license and original source credits. The workflow also fetches the featured Wikipedia article and its introduction for the daily reading. It retains up to 14 days of news and readings in the Actions cache.

On today’s edition, the news **Refresh** button checks the latest published bulletin without using the browser cache and also checks Agencia SINC directly. Fresh articles from that source can appear before the next scheduled build. The mini crossword’s **Hint** button reveals one letter in the selected answer and saves it with the other entries.

Run `npm run edition` to build a deployment with refreshed news and readings. Run `npm run edition -- --offline` to build from the bundled snapshot and cached stories. Both commands write to `dist/`.

## Sources

- The news reader includes articles from [El Salto](https://www.elsaltodiario.com/comunidad/licencia), original reporting by [Agencia SINC](https://www.agenciasinc.es/Sobre-SINC/Licencia-CC), and [Global Voices en Español](https://es.globalvoices.org/about/pautas-de-republicacion/). Article text keeps its original license and is reformatted for the reader.
- [Michael Fogleman's MIT-licensed Rush Hour project](https://github.com/fogleman/rush/tree/3e3b8396891d1802b30cb3129ae31fdedb319480/web) provides the embedded player and the rotating boards. Its vendored browser player includes a small patch to keep touch drags on the board.
- The [Wikimedia featured feed](https://www.mediawiki.org/wiki/Wikifeeds_API) provides credited English Wikipedia excerpts. Philosophy prompts are paired with entries from the [Stanford Encyclopedia of Philosophy](https://plato.stanford.edu/).
- Word Trail uses a five-letter subset of [SCOWL's English dictionaries](https://github.com/en-wl/wordlist/releases/tag/rel-2026.02.25). The answer bank and mini crossword clues were written for this site.
- The [NHS flexibility guide](https://www.nhs.uk/live-well/exercise/flexibility-exercises/) is linked from the movement section.
- Caveat, DM Sans and Fraunces are available under the SIL Open Font License. The site uses standard HTML, CSS and JavaScript with no application framework or npm dependencies.
