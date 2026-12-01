function tracedShape(shape) {
  const trace = new Path2D();
  if (shape.circle) {
    trace.arc(...shape.circle, 0, Math.PI * 2);
  } else {
    for (const [command, ...coords] of shape.path) {
      if (command === "M") trace.moveTo(...coords);
      if (command === "L") trace.lineTo(...coords);
      if (command === "C") trace.bezierCurveTo(...coords);
      if (command === "Z") trace.closePath();
    }
  }
  return trace;
}

export function mandalaPainter(canvas, shapes, outline) {
  const cx = canvas.getContext("2d");
  const paths = shapes.map(tracedShape);
  const scale = canvas.width / 300;
  return {
    paint(colours = {}) {
      cx.clearRect(0, 0, canvas.width, canvas.height);
      cx.save();
      cx.scale(scale, scale);
      cx.lineWidth = 1.08;
      cx.strokeStyle = outline;
      paths.forEach((path, i) => {
        cx.fillStyle = colours[i] || "#fffefa";
        cx.fill(path);
        cx.stroke(path);
      });
      cx.restore();
    },
    shapeAt(clientX, clientY) {
      const bounds = canvas.getBoundingClientRect();
      const x = (clientX - bounds.left) * 300 / bounds.width;
      const y = (clientY - bounds.top) * 300 / bounds.height;
      return paths.findLastIndex(path => cx.isPointInPath(path, x, y));
    },
  };
}

export function drawVine(canvas) {
  const cx = canvas.getContext("2d");
  cx.lineCap = "round";
  cx.lineJoin = "round";
  cx.strokeStyle = "#486746";
  cx.lineWidth = 3.1;
  cx.beginPath();
  cx.moveTo(69, 323);
  cx.bezierCurveTo(22, 267, 101, 218, 75, 181);
  cx.bezierCurveTo(35, 122, 91, 82, 160, 46);
  cx.bezierCurveTo(169, 40, 181, 35, 193, 31);
  cx.stroke();

  const leaves = [
    [61, 305, 29, 268, 12], [57, 275, 92, 250, -13],
    [68, 242, 38, 207, 11], [80, 216, 116, 188, -13],
    [72, 179, 37, 162, 12], [63, 154, 97, 135, -13],
    [67, 127, 51, 99, 10], [82, 106, 119, 90, -11],
    [110, 82, 107, 50, 11], [138, 62, 162, 78, -10],
    [157, 48, 150, 25, 8],
  ];
  leaves.forEach(([x, y, tipX, tipY, bow], i) => {
    const dx = tipX - x;
    const dy = tipY - y;
    const distance = Math.hypot(dx, dy);
    const vx = -dy / distance * bow;
    const vy = dx / distance * bow;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.quadraticCurveTo(x + dx * .65 + vx * 1.6, y + dy * .4 + vy * 1.6, tipX, tipY);
    cx.quadraticCurveTo(x + dx * .36 - vx, y + dy * .6 - vy, x, y);
    cx.fillStyle = ["#769055", "#587745", "#9aa86c"][i % 3];
    cx.fill();
    cx.lineWidth = 1.1;
    cx.stroke();
    cx.beginPath();
    cx.moveTo(x + dx * .1, y + dy * .1);
    cx.quadraticCurveTo(x + dx * .52 + vx * .32, y + dy * .4 + vy * .32, x + dx * .82, y + dy * .82);
    cx.strokeStyle = "#eef0cd99";
    cx.stroke();
    cx.strokeStyle = "#486746";
  });

  const petals = ["#a74772", "#bc6485", "#a34c70", "#c47390", "#8d3b63"];
  petals.forEach((colour, i) => {
    const a = i * Math.PI * 2 / petals.length;
    cx.beginPath();
    cx.ellipse(194 + Math.cos(a) * 13, 30 + Math.sin(a) * 13, 13, 9.5, a, 0, Math.PI * 2);
    cx.fillStyle = colour;
    cx.fill();
  });
  cx.beginPath();
  cx.arc(194, 30, 7.5, 0, Math.PI * 2);
  cx.fillStyle = "#c9984b";
  cx.fill();

  for (const [x, y, radius] of [[44, 131, 2.4], [113, 121, 3.2], [109, 224, 2.2], [48, 233, 2], [126, 40, 2.8], [132, 112, 1.6], [48, 200, 1.9]]) {
    cx.beginPath();
    cx.arc(x, y, radius, 0, Math.PI * 2);
    cx.fillStyle = "#b88757";
    cx.fill();
  }
}
