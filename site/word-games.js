// Original clues grouped by topic. The first entry sets the theme of each grid.
const themes = [
  "COMET|Icy visitor with a tail;ORBIT|Path around a planet;LUNAR|To do with the Moon;STAR|Fusing ball of gas;MARS|Red Planet;VENUS|Hottest planet;DUST|Fine particles in a nebula;NOVA|Sudden brightening of a white dwarf",
  "FOREST|Land thickly covered with trees;MOSS|Spongy green growth on a rock;FERN|Plant with fronds;PINE|Needle-leaved tree;OWL|Nocturnal bird that can hoot;TRAIL|Marked route for walkers;BARK|Outer covering of a trunk;ACORN|Oak seed",
  "GUITAR|Six-string instrument often played with a pick;CLEF|Sign establishing pitches on a staff;TEMPO|Speed of a piece of music;ARPEGGIO|Chord whose notes are sounded one by one;BASS|Low range in music;REED|Vibrating piece in a clarinet;SOLO|Passage for one performer;NOTE|Written sign for a musical sound",
  "OCEAN|Body of water such as the Pacific;TIDE|Regular rise and fall of the sea;REEF|Coral ridge;KELP|Large brown seaweed;WAVE|Moving ridge of water;WHALE|Largest kind of marine mammal;SHORE|Land at the water's edge;SALT|What makes seawater taste distinctive",
  "CANVAS|Cloth stretched for painting;MURAL|Artwork painted on a wall;INK|Liquid used in a pen;EASEL|Frame that holds a painting upright;CLAY|Material shaped by a potter;TINT|Colour mixed with white;PASTE|Thick adhesive;BRUSH|Artist's bristled tool",
  "RIVER|Natural flowing watercourse;DELTA|Land built by sediment at a river mouth;BANK|Land along the edge of a river;CANAL|Artificial waterway;FORD|Shallow place to cross a stream;REED|Tall plant found at a water's edge;BASIN|Area drained by one river system;LAKE|Inland body of standing water",
  "CINEMA|Place to see a film;REEL|Spool for old film stock;SCORE|Music composed for a film;SCENE|Unit of action in a film;CAST|All the actors in a production;EXTRA|Background performer;SCRIPT|Written dialogue and directions;CAMEO|Brief appearance by a well-known performer",
  "GARDEN|Place to grow flowers or vegetables;SEED|Structure that can grow into a new plant;BUD|Unopened flower;MINT|Aromatic herb used in tea;ROOT|Part of a plant that anchors it;VINE|Plant that climbs or trails;PETAL|One part of a flower's coloured ring;SOIL|Earth in which plants grow",
  "CHESS|Game with kings and knights;ROOK|Piece that moves along ranks or files;PAWN|Piece that usually advances one square;FILE|Vertical line of squares on a chessboard;DRAW|Result with no winner;CHECK|Threat against a king;CLOCK|Device that tracks each player's time;MATE|Short name for check with no escape",
  "BREAD|Loaf made from baked dough;YEAST|Microorganism that makes dough rise;CRUST|Outer layer of a loaf;RYE|Grain in pumpernickel;OVEN|Heated chamber for baking;ROLL|Small loaf for one person;KNEAD|Work dough by hand;CRUMB|Soft interior of a loaf",
  "ISLAND|Land surrounded by water;FERRY|Boat that makes regular crossings;COVE|Small sheltered bay;DOCK|Place to tie up a boat;COAST|Land bordering the sea;BEACH|Sandy or pebbly strip by the sea;SAIL|Fabric that catches wind on a boat;MAP|Drawing that helps you find your way",
  "CLOUD|Visible mass of droplets in the sky;HAIL|Pellets of ice falling from clouds;MIST|Thin fog;GALE|Very strong wind;FROST|Ice crystals on a cold surface;RAIN|Water drops falling from clouds;DEW|Drops that collect on cool surfaces overnight;STORM|Weather with strong winds or thunder",
  "LETTER|Written message sent to someone;STAMP|Proof that postage was paid;POST|Deliver by mail, as a verb;SEAL|Close a letter with wax, for example;REPLY|Answer to a message;NOTE|Brief written message;PEN|Writing instrument with ink;MAIL|Letters and parcels sent for delivery",
  "TRAIN|Vehicles pulled together along a track;RAIL|One steel bar a train runs on;TRACK|Route formed by two parallel rails;TUNNEL|Underground passage;SIGNAL|Light telling a driver whether to proceed;COACH|Railway car for passengers;DEPOT|Place where trains are kept and serviced;FREIGHT|Goods transported by rail",
  "HIVE|Home of a managed honeybee colony;HONEY|Sweet food stored by bees;POLLEN|Grains carried between flowers;DRONE|Male honeybee;QUEEN|Egg-laying bee;WAX|Material in bees' honeycomb;SWARM|Group of bees flying together;STING|What a bee may deliver in defence",
  "ATLAS|Book of maps;GLOBE|Spherical map of Earth;NORTH|Direction opposite south;SCALE|Ratio between map and real distances;KEY|Guide to a map's symbols;ROAD|Route used by cars;ROUTE|Way to get from one place to another;COMPASS|Instrument that indicates direction",
].map(theme => theme.split(";").map(entry => entry.split("|")));

const width = 13;
const limit = 8;
const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < width;
const coordinate = (x, y) => y * width + x;
const axis = [[1, 0], [0, 1]];
const directions = ["Across", "Down"];

function findPlacement(board, word, random) {
  let best;
  for (const [index, cell] of board.entries()) {
    if (!cell || cell.used === 3) continue;
    const direction = cell.used === 1 ? 1 : 0;
    const flag = 1 << direction;
    const [dx, dy] = axis[direction];
    for (let intersect = 0; intersect < word.length; intersect++) {
      if (word[intersect] !== cell.letter) continue;
      const x = index % width - dx * intersect;
      const y = Math.floor(index / width) - dy * intersect;
      if (!inside(x, y) || !inside(x + dx * (word.length - 1), y + dy * (word.length - 1))) continue;
      const occupied = (col, row) => inside(col, row) && board[coordinate(col, row)];
      if (occupied(x - dx, y - dy) || occupied(x + dx * word.length, y + dy * word.length)) continue;
      let matches = 0;
      let valid = true;
      for (let i = 0; i < word.length; i++) {
        const col = x + dx * i;
        const row = y + dy * i;
        const spot = occupied(col, row);
        if (spot) {
          if (spot.letter !== word[i] || (spot.used & flag)) {
            valid = false;
            break;
          }
          matches++;
        } else if (occupied(col + dy, row + dx) || occupied(col - dy, row - dx)) {
          valid = false;
          break;
        }
      }
      if (!valid) continue;
      const distance = Math.abs(x + dx * (word.length - 1) / 2 - 6) + Math.abs(y + dy * (word.length - 1) / 2 - 6);
      const score = matches * 20 - distance + random() * 1.5;
      if (!best || score > best.score) best = { x, y, direction, score };
    }
  }
  return best;
}

function fillGrid(seed, candidates, random) {
  const board = Array(width * width).fill(null);
  const placed = [];
  function place([word, clue], { x, y, direction }) {
    const [dx, dy] = axis[direction];
    placed.push({ word, clue, x, y, direction });
    for (const [i, letter] of [...word].entries()) {
      const index = coordinate(x + dx * i, y + dy * i);
      board[index] = { letter, used: (board[index]?.used ?? 0) | 1 << direction };
    }
  }
  place(seed, { x: 6 - Math.floor(seed[0].length / 2), y: 6, direction: 0 });
  const queue = candidates.map(entry => [entry, random()])
    .sort((a, b) => a[1] - b[1]).map(([entry]) => entry);
  while (placed.length < limit) {
    const index = queue.findIndex(entry => {
      if (placed.some(item => item.word === entry[0])) return false;
      const position = findPlacement(board, entry[0], random);
      if (!position) return false;
      place(entry, position);
      return true;
    });
    if (index === -1) break;
    queue.splice(index, 1);
  }
  return { board, placed };
}

export function makeCrossword(number, random) {
  const index = ((number % themes.length) + themes.length) % themes.length;
  const [seed, ...themeClues] = themes[index];
  const otherClues = themes[(index + 1 + Math.abs(Math.floor(number / themes.length)) % (themes.length - 1)) % themes.length];
  let grid = fillGrid(seed, [...themeClues, ...otherClues], random);
  for (let attempt = 0; grid.placed.length < 6 && attempt < 4; attempt++) {
    const retry = fillGrid(seed, themes.flat(), random);
    if (retry.placed.length > grid.placed.length) grid = retry;
  }
  const { board, placed } = grid;

  const occupied = board.flatMap((cell, index) => cell ? [{ x: index % width, y: Math.floor(index / width) }] : []);
  const left = Math.min(...occupied.map(cell => cell.x));
  const top = Math.min(...occupied.map(cell => cell.y));
  const columns = Math.max(...occupied.map(cell => cell.x)) - left + 1;
  const rows = Math.max(...occupied.map(cell => cell.y)) - top + 1;
  const starts = [...new Set(placed.map(word => coordinate(word.x, word.y)))].sort((a, b) => a - b);
  const cells = Array.from({ length: columns * rows }, (_, i) => {
    const index = coordinate(left + i % columns, top + Math.floor(i / columns));
    const cell = board[index];
    return cell ? { letter: cell.letter, number: starts.indexOf(index) + 1 } : null;
  });
  const clues = placed.map(({ word, clue, x, y, direction }) => {
    const [dx, dy] = axis[direction];
    return {
      answer: word, clue, direction: directions[direction],
      number: starts.indexOf(coordinate(x, y)) + 1,
      cells: Array.from({ length: word.length }, (_, i) => (y - top + dy * i) * columns + x - left + dx * i),
    };
  }).sort((a, b) => a.number - b.number);
  return { columns, rows, cells, clues };
}

// Original answer bank of familiar five-letter words, in edition order.
const answers = `CEDAR ORBIT PETAL SLOPE TRACE CHIME NORTH BASIL AMBER RIVER CLOUD STONE MAPLE BRISK LEMON GRAIN FABLE SNAIL CHESS
PEACH QUEST TRAIL BREAD VAPOR FLAME SPOON OLIVE CRANE SUGAR ROAST PIANO EAGLE BIRCH PRISM SHORE WATCH THYME MUSIC DAISY
CROWN BEANS TULIP EARTH DANCE SHELF PLANT LIGHT WHALE CLOVE THORN GLOVE CORAL BRUSH CREEK PLUME STORM CLIMB DRIFT SLATE BLOOM
PIECE LAPSE GHOST CYCLE SHINE CRAFT CANDY CURVE BRINE SWIFT MANGO STARE LEARN FIELD FRONT PIPER VAULT CHART GLADE CLOVE
POUCH LARCH ACORN LATCH SPORE SEPIA TRUNK NURSE FLOUR SCALE NINJA SKATE TWIRL GIANT THICK PAUSE TOWER HERON FIRTH NOVEL
MARSH SHEAR FLASK SHARD SCOUT CHALK SOLAR INLET BADGE TIDAL TRUCE SPADE JAUNT TWINE BERRY SUNNY SHINY TWIST DUSKY BUNNY
SWIRL CIDER RIDGE ONION RADAR SLOTH TWEED HONEY SLING CREST CROWN OPERA BROOK GLEAM LINEN BROOM LODGE SPRIG MOUSE MINOR
CABIN FLOCK DWELL WHEAT STEAM PAINT AISLE JELLY FRUIT GROVE VIVID SLICE FLINT TASTE LILAC IVORY RANCH COAST GUPPY LAYER
MIRTH REACH SNACK WATER PARCH WIZEN PAINT MARCH CLOVE STRAP VINEY THORN SAVOR STAMP RANGE PLANT CRUSH FRESH CARRY TANGO
SHRUB MURAL COVEN PRIZE DRAMA TOKEN PEARL EMBER BLAZE EASEL FREED JOKER CARGO MOTOR HARSH GAUZE SWAMP BARGE QUILL
BLEND BLADE LUNAR PREEN CROAK FLORA FROND EPOXY GROAN FROST DRAFT PASTE TRUSS PROSE CAMEO SCENE SCORE FILER ELBOW`;
export const wordTrailAnswers = [...new Set(answers.split(/\s+/))];

export function wordTrailAnswer(number) {
  return wordTrailAnswers[((number % wordTrailAnswers.length) + wordTrailAnswers.length) % wordTrailAnswers.length];
}

export function trailFeedback(guess, answer) {
  const letters = [...guess];
  const exact = letters.map((letter, i) => letter === answer[i]);
  const remaining = [...answer].filter((_, i) => !exact[i]);
  const elsewhere = [];
  const absent = [];
  letters.forEach((letter, i) => {
    if (exact[i]) return;
    const match = remaining.indexOf(letter);
    if (match === -1) absent.push(letter);
    else {
      elsewhere.push(letter);
      remaining.splice(match, 1);
    }
  });
  return { exact, elsewhere, absent };
}
