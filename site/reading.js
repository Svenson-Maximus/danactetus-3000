export const philosophy = [
  ["Philippa Foot", "The runaway trolley", "A runaway trolley is headed towards five people. You can pull a lever to divert it onto a track with one person. Would you pull it? Would your answer change if saving the five required using someone as a means?", "Foot introduced the trolley case in 1967 and helped revive the study of virtues in modern moral philosophy. She used the case to probe why redirecting a threat can seem different from deliberately harming someone to help others.", "philippa-foot"],
  ["John Rawls", "The veil of ignorance", "Suppose you had to design a society before knowing your wealth, health or position in it. Which rule would you insist on first?", "Rawls reshaped twentieth-century political philosophy with A Theory of Justice. His veil of ignorance asks people to choose fair rules without knowing whom those rules will benefit.", "rawls"],
  ["Plato", "Leaving the cave", "Everyone you know accepts the shadows on a wall as reality. If you found evidence of a world outside the cave, how could you help them see it for themselves?", "Plato founded the Academy in Athens and wrote dialogues that shaped Western philosophy. The cave in his Republic is an image of education and the difficult shift from familiar appearances towards understanding.", "plato-republic"],
  ["Immanuel Kant", "The convenient promise", "You can get urgently needed help by making a promise you intend to break. What would happen if everyone treated promises that way when it suited them?", "Kant developed the categorical imperative, which asks whether the rule behind a choice could hold for everyone. His account of duty remains central to moral philosophy.", "kant-moral"],
  ["John Stuart Mill", "Where freedom ends", "When an adult knowingly takes a risk that mainly affects them, what would justify other people stepping in?", "Mill defended individual liberty in On Liberty and helped develop utilitarianism, which assesses actions by their consequences for well-being. His harm principle asks when society may use force to restrict a person's freedom.", "mill-moral-political"],
  ["Aristotle", "Practising courage", "If someone acts bravely mainly because they want praise, how much does the motive matter? Can acting bravely for mixed reasons build courage over time?", "Aristotle's Nicomachean Ethics treats character as something we develop through habits. He connects the virtues to practical judgment and to what it means for a human life to flourish.", "aristotle-ethics"],
  ["Robert Nozick", "The experience machine", "A machine could give you a lifetime of experiences that feel completely real, including success and friendship. Would you plug in if you could never return?", "Nozick introduced the experience machine to challenge the idea that pleasant experience is all we value. He also became widely known for his work on rights and the limits of the state.", "nozick-political"],
  ["Simone de Beauvoir", "Freedom with others", "Imagine a choice that gives you more freedom but makes a friend's options narrower. What would make that choice responsible?", "Beauvoir was a key existentialist thinker and the author of The Second Sex. In The Ethics of Ambiguity she explored how our freedom is bound up with the freedom of other people.", "beauvoir"],
  ["Mary Wollstonecraft", "Who gets to learn?", "Two children show the same curiosity, but only one is encouraged to question authority. How could a school give both a fair chance to develop independent judgment?", "Wollstonecraft argued in A Vindication of the Rights of Woman that unequal education helped produce the very inequalities used to justify it. Her arguments made her a major figure in the history of feminist philosophy.", "wollstonecraft"],
  ["Albert Camus", "The work that never ends", "If a task you care about will never be finished, what can make continuing it worthwhile?", "Camus was a writer and philosopher known for exploring the absurd. The Myth of Sisyphus uses a man pushing a rock uphill forever to ask how we can live fully in the face of a world that offers no final answers.", "camus"],
  ["David Hume", "Will tomorrow resemble yesterday?", "A shortcut has saved you time every day for a year. What gives you reason to think it will work tomorrow?", "Hume's work on causation and induction challenged the idea that reason alone can prove the future will resemble the past. He gave habit a central role in how people form expectations.", "hume"],
  ["Hannah Arendt", "Thinking under pressure", "If everyone in an organisation follows a harmful routine without asking why, what can one person reasonably do to interrupt it?", "Arendt wrote about political action, totalitarianism and responsibility. Her reporting on the Eichmann trial raised questions about what can happen when people stop exercising their own judgment.", "arendt"],
].map(([person, title, question, context, slug]) => ({
  person, title, question, context, url: "https://plato.stanford.edu/entries/" + slug + "/",
}));

const readingShelf = [
  ["Antikythera mechanism", "Divers recovered pieces of this ancient Greek device from a shipwreck. Its interlocking gears modelled astronomical cycles, including patterns in eclipses."],
  ["Tardigrade", "Some of these microscopic animals can survive long dry spells by shrinking into a dormant form. Look for the different ways they respond to extreme conditions."],
  ["Voyager Golden Record", "Both Voyager spacecraft carry a record of images, greetings and sounds selected to represent life on Earth. The covers also describe how the records should be played."],
  ["Roman concrete", "Some ancient Roman structures are still standing after nearly two thousand years. The ingredients and mixing methods help explain how some of that concrete endured."],
  ["Foucault pendulum", "A long, freely swinging pendulum makes the rotation of Earth visible. How quickly its swing appears to turn depends on where you stand on the planet."],
  ["Arecibo message", "In 1974 the Arecibo telescope sent a brief radio message as a demonstration. Its bits form a picture when arranged into a grid of the right dimensions."],
  ["Chladni figures", "When a plate vibrates, loose grains gather along lines where the plate hardly moves. Changing the note can produce an entirely different pattern."],
  ["Svalbard Global Seed Vault", "This vault in the Arctic stores duplicate crop seeds from collections around the world. The article explains how it works as a backup for seed banks."],
  ["Nacre", "The shimmering inner layer of some shells is made from tiny mineral plates and organic material. Its layered structure gives it an unusual combination of strength and toughness."],
  ["Boustrophedon", "Some ancient writing changes direction with every line. The name alludes to the path an ox makes as it turns at the end of a furrow."],
  ["Sundarbans", "The Ganges, Brahmaputra and Meghna rivers meet the sea in a vast delta with mangrove forests. The article traces how tides, wildlife and human settlement shape the region."],
  ["Quipu", "Knotted cords helped record information in the Andes. The positions and kinds of knots are understood for many numerical records, while other uses remain under study."],
  ["Lunar laser ranging", "Reflectors left on the Moon allow observatories to measure how long a laser pulse takes to return. The measurements reveal how the Moon's distance changes over time."],
  ["Bicycle and motorcycle dynamics", "A moving bicycle can sometimes right itself without a rider. Its stability depends on several interacting features, including geometry and how mass is distributed."],
  ["Pando (tree)", "Thousands of aspen trunks in Utah share a root system and belong to one genetic individual. The article asks what counts as a single tree."],
  ["Volcanic lightning", "Ash particles can build up electrical charge during an eruption. The result can be lightning within the plume."],
  ["Dunbar's number", "An estimate of how many social relationships humans can maintain became widely known as Dunbar's number. The article covers the idea and debate over the evidence."],
  ["Horseshoe crab", "Horseshoe crabs belong to an ancient lineage of marine arthropods. Their body plan, compound eyes and blue blood make them especially interesting to biologists."],
  ["Trompe-l'œil", "Artists can use perspective and shading to make painted surfaces look like real objects or openings. The article follows the technique through several periods."],
];

export const wikipediaLicense = "https://creativecommons.org/licenses/by-sa/4.0/";
const wikiHeaders = { "Api-User-Agent": "Danactetus/1.1 (https://github.com/Svenson-Maximus/danactetus-3000)" };

export async function wikipediaIntro(articleUrl) {
  const article = new URL(articleUrl);
  if (article.origin !== "https://en.wikipedia.org" || !article.pathname.startsWith("/wiki/")) return [];
  const query = new URLSearchParams({
    action: "query", prop: "extracts", exintro: "1", explaintext: "1", redirects: "1",
    titles: decodeURIComponent(article.pathname.slice(6)), format: "json", formatversion: "2", origin: "*",
  });
  const response = await fetch("https://en.wikipedia.org/w/api.php?" + query, {
    headers: wikiHeaders, signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) return [];
  const data = await response.json();
  const lead = data?.query?.pages?.[0]?.extract ?? "";
  return lead.split(/\n+/).map(paragraph => paragraph.trim()).filter(Boolean);
}

export function shelfArticle(number) {
  const [title, text] = readingShelf[((number % readingShelf.length) + readingShelf.length) % readingShelf.length];
  return { title, text, url: "https://en.wikipedia.org/wiki/" + encodeURIComponent(title.replaceAll(" ", "_")) };
}

export async function featuredArticle(date) {
  const url = "https://en.wikipedia.org/api/rest_v1/feed/featured/" + date.replaceAll("-", "/");
  const response = await fetch(url, {
    headers: wikiHeaders,
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) return null;
  const { tfa } = await response.json();
  const articleUrl = tfa?.content_urls?.desktop?.page;
  const title = tfa?.titles?.normalized || tfa?.title;
  if (!title || !tfa.extract || !articleUrl?.startsWith("https://en.wikipedia.org/wiki/")) return null;
  const words = tfa.extract.trim().split(/\s+/);
  const excerpt = words.slice(0, 25);
  const sentenceEnd = excerpt.findLastIndex((word, i) => i >= 7 && /[.!?]$/.test(word));
  const text = sentenceEnd >= 0
    ? excerpt.slice(0, sentenceEnd + 1).join(" ")
    : excerpt.join(" ") + (words.length > excerpt.length ? "…" : "");
  return { title, text, url: articleUrl, excerpt: true };
}
