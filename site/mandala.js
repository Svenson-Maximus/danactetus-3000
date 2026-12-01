import { randomFor } from "./puzzle-random.js";

const around = (angle, distance) => [
  150 + Math.cos(angle) * distance, 150 + Math.sin(angle) * distance,
];

function petal(angle, inside, outside, spread, round = false) {
  const middle = (inside + outside) / 2;
  const shoulder = round ? outside * 1.02 : outside * 0.96;
  const waist = round ? inside + (outside - inside) * 0.28 : middle;
  return [
    ["M", ...around(angle, inside)],
    ["C", ...around(angle - spread, waist), ...around(angle - spread, shoulder), ...around(angle, outside)],
    ["C", ...around(angle + spread, shoulder), ...around(angle + spread, waist), ...around(angle, inside)],
    ["Z"],
  ];
}

export function legacyMandalaFor(number) {
  const count = [8, 10, 12, 9, 11][Math.abs(number) % 5];
  const phase = ((number % 53) / 53) * Math.PI * 2;
  const shapes = [
    { circle: [150, 150, 134] },
    { circle: [150, 150, 128] },
  ];
  for (let i = 0; i < count; i++) {
    const angle = i * Math.PI * 2 / count + phase;
    const between = angle + Math.PI / count;
    shapes.push({
      path: petal(angle, 74, 124, 2.45 / count),
    }, {
      path: petal(between, 72, 110, 1.48 / count),
    }, {
      path: petal(between, 30, 70, 2.95 / count),
    }, {
      path: petal(angle, 20, 52, 1.55 / count),
    }, {
      circle: [...around(between, 118), 3.4],
    });
  }
  shapes.push({ circle: [150, 150, 16] }, { circle: [150, 150, 8] });
  return shapes;
}

const layouts = [
  [8, [["rounded", 17, 50], ["diamond", 54, 91], ["leaf", 95, 122]]],
  [6, [["diamond", 16, 43], ["leaf", 48, 86], ["crown", 91, 124]]],
  [10, [["leaf", 18, 54], ["orb", 58, 84], ["rounded", 89, 125]]],
  [8, [["orb", 20, 41], ["crown", 45, 80], ["diamond", 85, 122]]],
  [12, [["rounded", 17, 56], ["leaf", 60, 99], ["orb", 104, 124]]],
  [7, [["crown", 19, 53], ["rounded", 57, 91], ["diamond", 95, 126]]],
  [9, [["diamond", 18, 45], ["orb", 49, 77], ["crown", 82, 123]]],
  [6, [["rounded", 16, 40], ["diamond", 45, 66], ["leaf", 70, 94], ["orb", 98, 125]]],
];

function polygon(points) {
  return { path: [...points.map(([angle, radius], i) => [i ? "L" : "M", ...around(angle, radius)]), ["Z"]] };
}

const motifs = {
  leaf: (angle, inner, outer, spread) => ({ path: petal(angle, inner, outer, spread) }),
  rounded: (angle, inner, outer, spread) => ({ path: petal(angle, inner, outer, spread, true) }),
  diamond: (angle, inner, outer, spread) => {
    const middle = (inner + outer) / 2;
    return polygon([[angle, inner], [angle - spread, middle], [angle, outer], [angle + spread, middle]]);
  },
  crown: (angle, inner, outer, spread) => {
    const shoulder = inner + (outer - inner) * 0.57;
    return polygon([[angle, inner], [angle - spread, shoulder], [angle - spread * 0.55, outer - 5],
      [angle, outer], [angle + spread * 0.55, outer - 5], [angle + spread, shoulder]]);
  },
  orb: (angle, inner, outer, spread) => {
    const middle = (inner + outer) / 2;
    const radius = Math.min((outer - inner) / 2, Math.sin(spread) * middle);
    return { circle: [...around(angle, middle), radius] };
  },
};

export function makeMandala(number) {
  const pattern = ((number % layouts.length) + layouts.length) % layouts.length;
  const [baseCount, rings] = layouts[pattern];
  const random = randomFor(number * 61547 + 17981);
  const count = baseCount + 2 * Math.floor(random() * 2);
  const step = Math.PI * 2 / count;
  const phase = random() * step;
  const shapes = [
    { circle: [150, 150, 135] },
    { circle: [150, 150, 130] },
  ];
  rings.forEach(([kind, inner, outer], ring) => {
    const radiusShift = (random() - 0.5) * 2;
    const spread = step * (0.32 + random() * 0.10);
    for (let i = 0; i < count; i++) {
      const angle = phase + (i + (ring % 2) / 2) * step;
      shapes.push(motifs[kind](angle, inner + radiusShift, outer + radiusShift, spread));
    }
  });
  for (let i = 0; i < count; i++) {
    const angle = phase + (i + (rings.length % 2) / 2) * step;
    shapes.push({ circle: [...around(angle, 124), 2.4 + random() * 0.6] });
  }
  const centre = rings[0][1] - 4;
  shapes.push({ circle: [150, 150, centre] }, { circle: [150, 150, centre * (0.48 + random() * 0.15)] });
  return shapes;
}
