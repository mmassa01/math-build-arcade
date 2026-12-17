// Painted at startup from a seeded noise field. The ocean samples the same sky.
export function seed(n) {
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
export const biomes = [
  [
    "Solar Bay",
    "#170d47",
    "#6338c8",
    "#ff649f",
    "#ffbd70",
    "#47ffff",
    "#ff4e27",
    "#1c104c",
  ],
  [
    "Icefall",
    "#030d35",
    "#00527c",
    "#17bcc9",
    "#a8ffee",
    "#c3fdff",
    "#ff467f",
    "#082659",
  ],
  [
    "Nova Reach",
    "#1d052a",
    "#8e1653",
    "#fc524a",
    "#ffe197",
    "#ffdf42",
    "#45efff",
    "#3a0a42",
  ],
];
export function paintSky(i) {
  const [, ink, mid, pink, glow, ice] = biomes[i],
    c = document.createElement("canvas"),
    W = (c.width = 1600),
    H = (c.height = 900),
    g = c.getContext("2d"),
    rand = seed(704 + i);
  const table = Float32Array.from({ length: 65536 }, rand),
    val = (x, y) => table[(x & 255) + ((y & 255) << 8)],
    mix = (a, b, k) => a + (b - a) * k;
  function noise(x, y) {
    let u = Math.floor(x),
      v = Math.floor(y),
      a = x - u,
      b = y - v;
    a *= a * (3 - 2 * a);
    b *= b * (3 - 2 * b);
    return mix(
      mix(val(u, v), val(u + 1, v), a),
      mix(val(u, v + 1), val(u + 1, v + 1), a),
      b,
    );
  }
  function clouds(x, y) {
    let r = 0,
      a = 0.52;
    for (let j = 0; j < 6; j++) {
      r += noise(x, y) * a;
      a *= 0.51;
      x = x * 2.08 + 3;
      y = y * 2.1 + 2;
    }
    return r;
  }
  function light(x, y, r, color) {
    let grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "transparent");
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const bg = g.createLinearGradient(0, 0, 0, 505);
  [ink, mid, pink, glow].forEach((col, j) =>
    bg.addColorStop([0, 0.52, 0.81, 1][j], col),
  );
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const veil = g.createImageData(800, 270);
  for (let y = 0; y < 270; y++)
    for (let x = 0; x < 800; x++) {
      let k = (y * 800 + x) * 4,
        v = clouds(x / 94, y / 53 + 0.6 * Math.sin(x / 100)),
        b = clouds(x / 65, y / 17 + v * 2);
      veil.data.set([255, 155 + 100 * b, 232, Math.max(0, b - 0.47) * 405], k);
    }
  const layer = document.createElement("canvas");
  layer.width = 800;
  layer.height = 270;
  layer.getContext("2d").putImageData(veil, 0, 0);
  g.globalCompositeOperation = "screen";
  g.drawImage(layer, 0, 0, 1600, 540);
  light(801, 455, 485, glow);
  light(1260, 160, 360, mid);
  for (let j = 0; j < 1650; j++) {
    const x = rand() * W,
      y = rand() * 405,
      r = rand() ** 6 * 2 + 0.4;
    g.fillStyle = "rgba(255,255,255," + rand() * (1 - y / 530) + ")";
    g.fillRect(x, y, r, r);
    if (r > 2.24) {
      light(x, y, r * 6, ice);
      g.fillRect(x - 7, y, 15, 1);
      g.fillRect(x, y - 7, 1, 15);
    }
  }
  g.globalCompositeOperation = "source-over";
  function planet(x, y, r, ring) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.295);
    g.globalCompositeOperation = "screen";
    light(0, 0, r * 1.29, pink);
    g.globalCompositeOperation = "source-over";
    function belt(top) {
      for (let j = 0; j < 140; j++) {
        let s = 1.36 + j / 153;
        if (j > 66 && j < 78) continue;
        g.beginPath();
        g.ellipse(
          0,
          0,
          r * s,
          r * s * 0.133,
          0,
          top ? 0 : Math.PI,
          top ? Math.PI : Math.PI * 2,
        );
        g.strokeStyle = j % 7 === 0 ? "white" : j % 4 ? glow : ice;
        g.globalAlpha = j % 18 === 0 ? 0.82 : rand() * 0.47;
        g.lineWidth = r / 115;
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    if (ring) belt(false);
    g.save();
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.clip();
    let fill = g.createLinearGradient(-r, -r * 0.44, 0.7 * r, 0.88 * r);
    [glow, pink, mid, ink].forEach((col, j) =>
      fill.addColorStop([0, 0.23, 0.55, 1][j], col),
    );
    g.fillStyle = fill;
    g.fillRect(-r, -r, r * 2, r * 2);
    for (let j = -r; j < r * 1.5; j += 1.7) {
      g.globalAlpha = noise(32, j / 12) * 0.34;
      g.strokeStyle = j % 8 > 3 ? ink : pink;
      g.lineWidth = 1 + rand() * 6;
      g.beginPath();
      g.moveTo(-r, j - 14);
      g.quadraticCurveTo(0, j + r * 0.22, r, j - 9);
      g.stroke();
    }
    g.globalAlpha = 1;
    let shade = g.createRadialGradient(
      0.32 * r,
      0.17 * r,
      0.43 * r,
      0.27 * r,
      0.19 * r,
      1.25 * r,
    );
    shade.addColorStop(0, ink + "e8");
    shade.addColorStop(0.76, ink + "20");
    shade.addColorStop(1, "#ffedc6");
    g.fillStyle = shade;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
    g.lineWidth = 2;
    g.strokeStyle = "#fff5daaa";
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.stroke();
    if (ring) belt(true);
    g.restore();
  }
  planet(1088, 217, 119, i !== 1);
  planet(471, 194, 48, false);
  planet(383, 125, 18, false);
  if (i === 1) {
    for (let j = 0; j < 750; j++) {
      let x = j * 2.2;
      const y = 149 + 56 * Math.sin(x * 0.014) + 45 * Math.cos(x * 0.007),
        len = 166 + rand() * 65;
      const f = g.createLinearGradient(x, y - 95, x, y + len);
      f.addColorStop(0, "#33fec200");
      f.addColorStop(0.58, "#36ffc851");
      f.addColorStop(1, "#8f5cff00");
      g.fillStyle = f;
      g.fillRect(x, y - 95, 3, len + 95);
    }
  }
  if (i === 2) {
    for (let j = 0; j < 13; j++) {
      let x = rand() * W,
        y = rand() * 320 + 70;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 165, y - 109);
      const col = g.createLinearGradient(x, y, x + 165, y - 109);
      col.addColorStop(0, "#fffff2");
      col.addColorStop(1, "#ffaa2200");
      g.strokeStyle = col;
      g.lineWidth = 2;
      g.stroke();
      light(x, y, 10, "#fcd548");
    }
  }
  g.globalCompositeOperation = "screen";
  light(800, 430, 210, "#ffc27e");
  g.fillStyle = "#fff5ce";
  g.beginPath();
  g.arc(800, 452, 72, 0, 7);
  g.fill();
  g.globalCompositeOperation = "source-over";
  for (let j = 0; j < 3; j++) {
    g.fillStyle = [pink, mid, ink][j];
    g.globalAlpha = 0.47 + j * 0.08;
    g.beginPath();
    g.moveTo(0, 540);
    for (let x = 0; x <= W + 6; x += 6) {
      let amount = Math.min(1, Math.abs(x - 800) / 520);
      g.lineTo(
        x,
        490 +
          j * 9 -
          (20 + amount * (300 - 50 * j)) *
            Math.pow(clouds(x / 166, j * 86), 1.6),
      );
    }
    g.lineTo(W, 540);
    g.fill();
  }
  g.globalAlpha = 1;
  return c;
}
