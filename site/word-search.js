import { randomFor, shuffle } from "./puzzle-random.js";

const themes = [
  ["Night garden", "CICADA FERNS FIREFLY GLOWWORM JASMINE LANTERN MOONFLOWER MOSS NOCTURNE PETUNIA SHADOW THISTLE"],
  ["The coast", "ANCHOR BARNACLE BREAKERS CLIFFS DRIFTWOOD ESTUARY LIMPET PEBBLES SEAGULL SEASHELL TIDEPOOL WAVES"],
  ["In the kitchen", "APRON BASIL COLANDER DUMPLING GNOCCHI LADLE MARINADE OREGANO PANTRY SIMMER SPATULA WHISK"],
  ["The night sky", "AURORA COMET ECLIPSE GALAXY JUPITER METEOR NEBULA ORBIT QUASAR RADIANT SATURN ZENITH"],
  ["Forest trail", "ACORN BIRCH BRAMBLE CANOPY DEER FOXGLOVE LICHEN MAPLE PEBBLE REDWOOD SQUIRREL TWIGS"],
  ["Making music", "ALLEGRO BASSOON CELLO CYMBAL DUET FIDDLE HARMONY METRONOME OCTAVE PIANO TRUMPET VIOLA"],
  ["Old library", "ATLAS BOOKMARK CATALOGUE CHAPTER DUSTJACKET EPILOGUE FICTION INDEX LIBRARIAN MARGINS NOVEL QUILL"],
  ["Weather watch", "BAROMETER BLIZZARD CIRRUS DRIZZLE FROST GUSTS HUMIDITY MONSOON RAINBOW SLEET THUNDER VORTEX"],
  ["Train journey", "CARRIAGE CONDUCTOR COUPLING FREIGHT JUNCTION LOCOMOTIVE PLATFORM SIGNAL SLEEPER STATION TUNNEL VIADUCT"],
  ["At the cinema", "CAMEO CAMERA CINEMA CLAPPER CREDITS DIALOGUE DIRECTOR MONTAGE PROJECTOR SCREEN SCRIPT TRAILER"],
  ["Rivers and wetlands", "BASIN CANAL CATTAIL CURRENT DELTA HERON LAGOON MARSH OTTER RAPIDS SEDIMENT WILLOW"],
  ["An artist’s studio", "BRUSH CANVAS CHARCOAL EASEL FRESCO GESSO GLAZE MURAL PALETTE PASTEL SHADING STENCIL"],
  ["Under the sea", "ANEMONE CORAL DOLPHIN FLOUNDER KELP LOBSTER MANTA OCTOPUS PLANKTON SEAHORSE URCHIN WHALE"],
  ["Mountain walk", "ALPINE CAIRN CRAG GLACIER GRANITE HEATHER IBEX RIDGE SCREE SUMMIT TALUS VALLEY"],
  ["A box of treasures", "AMBER BANGLE CAMEO COMPASS GARNET LOCKET MARBLE NACRE PEARL PENDANT SAPPHIRE VELVET"],
  ["The bakery", "BAGEL BROWNIE CRUMPET FLAN FOCACCIA KNEAD MUFFIN PASTRY PRETZEL SCONE TART YEAST"],
];

const size = 12;
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const directions = [
  [0, 1], [1, 1], [1, 0], [1, -1],
  [0, -1], [-1, -1], [-1, 0], [-1, 1],
];

const inside = (width, row, column) => row >= 0 && row < width && column >= 0 && column < width;

export function wordSearchLine(width, start, end) {
  const rows = Math.floor(end / width) - Math.floor(start / width);
  const columns = end % width - start % width;
  if (rows && columns && Math.abs(rows) !== Math.abs(columns)) return [];
  const step = Math.sign(rows) * width + Math.sign(columns);
  const length = Math.max(Math.abs(rows), Math.abs(columns)) + 1;
  return Array.from({ length }, (_, i) => start + i * step);
}

function possiblePaths(word, [rowStep, columnStep]) {
  return Array.from({ length: size * size }, (_, index) => {
    const endRow = Math.floor(index / size) + rowStep * (word.length - 1);
    const endColumn = index % size + columnStep * (word.length - 1);
    return inside(size, endRow, endColumn) ? wordSearchLine(size, index, endRow * size + endColumn) : [];
  }).filter(path => path.length);
}

export function makeWordSearch(number) {
  const index = ((number % themes.length) + themes.length) % themes.length;
  const [theme, vocabulary] = themes[index];
  const random = randomFor(number * 81919 + 39019);
  const words = shuffle(vocabulary.split(" "), random).slice(0, directions.length);
  const order = [...words].sort((a, b) => b.length - a.length);
  const orientations = shuffle(directions, random);
  const candidates = order.map((word, i) => shuffle(possiblePaths(word, orientations[i]), random));
  const board = Array(size * size).fill("");

  function place(index) {
    if (index === order.length) return true;
    const word = order[index];
    for (const path of candidates[index]) {
      if (!path.every((cell, i) => board[cell] === "" || board[cell] === word[i])) continue;
      const empty = path.filter(cell => board[cell] === "");
      path.forEach((cell, i) => { board[cell] = word[i]; });
      if (place(index + 1)) return true;
      empty.forEach(cell => { board[cell] = ""; });
    }
    return false;
  }

  if (!place(0)) throw new Error("Could not place all daily word-search words");
  const letters = board.map(letter => letter || alphabet[Math.floor(random() * alphabet.length)]);
  return { theme, size, words: words.sort(), letters };
}
