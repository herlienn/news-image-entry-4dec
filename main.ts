// News Image — Friday 4 December 2026
// A real newspaper broadsheet drawn entirely in code: own vector stroke font,
// own drawing primitives, own PNG encoder. Node stdlib only, no network.
// Writes one 1024x1024 PNG to $MAKEFUN_OUTPUT_DIR or /output/entry.png.

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const W = 1024;
const H = 1024;

// ---------- palette ----------
const PAPER = [251, 250, 245];
const INK = [17, 17, 17];
const RED = [166, 25, 46];
const GREY = [85, 85, 85];
const LIGHT = [200, 198, 188];
const GREEN = [26, 107, 47];
const BLUE = [29, 78, 137];
const ORANGE = [180, 83, 9];
const SKY = [214, 230, 240];
const SAND = [232, 222, 200];
const LEAF = [46, 125, 50];

// ---------- pixel canvas ----------
const px = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  px[i * 3] = PAPER[0];
  px[i * 3 + 1] = PAPER[1];
  px[i * 3 + 2] = PAPER[2];
}

function setPix(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  px[o] = c[0];
  px[o + 1] = c[1];
  px[o + 2] = c[2];
}

function brush(x, y, w, c) {
  // square brush of side w centred on (x,y)
  const r = Math.floor(w / 2);
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) setPix(x + dx, y + dy, c);
}

function line(x0, y0, x1, y1, w, c) {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    brush(x, y, w, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function fillRect(x, y, w, h, c) {
  x = Math.round(x);
  y = Math.round(y);
  w = Math.round(w);
  h = Math.round(h);
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) setPix(i, j, c);
}

function rect(x, y, w, h, t, c) {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}

function hline(x, y, w, t, c) {
  fillRect(x, y, w, t, c);
}

function fillCircle(cx, cy, r, c) {
  cx = Math.round(cx);
  cy = Math.round(cy);
  r = Math.round(r);
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let dx = -half; dx <= half; dx++) setPix(cx + dx, cy + dy, c);
  }
}

function circleOutline(cx, cy, r, t, c) {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    brush(
      Math.round(cx + r * Math.cos(rad)),
      Math.round(cy + r * Math.sin(rad)),
      t,
      c
    );
  }
}

function fillTriangle(x0, y0, x1, y1, x2, y2, c) {
  const minY = Math.round(Math.min(y0, y1, y2));
  const maxY = Math.round(Math.max(y0, y1, y2));
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    const edges = [
      [x0, y0, x1, y1],
      [x1, y1, x2, y2],
      [x2, y2, x0, y0],
    ];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        const t = (y - ay) / (by - ay);
        xs.push(ax + t * (bx - ax));
      }
    }
    if (xs.length >= 2) {
      const lo = Math.round(Math.min(...xs));
      const hi = Math.round(Math.max(...xs));
      for (let x = lo; x <= hi; x++) setPix(x, y, c);
    }
  }
}

// ---------- vector stroke font ----------
// Glyphs live on a 10 wide x 14 tall grid, y down. Each stroke [x1,y1,x2,y2].
const GLYPHS = {
  A: [[1, 14, 5, 0], [5, 0, 9, 14], [3, 8, 7, 8]],
  B: [[1, 0, 1, 14], [1, 0, 7, 0], [7, 0, 9, 2], [9, 2, 9, 5], [9, 5, 7, 7], [7, 7, 1, 7], [7, 7, 9, 9], [9, 9, 9, 12], [9, 12, 7, 14], [7, 14, 1, 14]],
  C: [[9, 2, 7, 0], [7, 0, 3, 0], [3, 0, 1, 2], [1, 2, 1, 12], [1, 12, 3, 14], [3, 14, 7, 14], [7, 14, 9, 12]],
  D: [[1, 0, 1, 14], [1, 0, 7, 0], [7, 0, 9, 3], [9, 3, 9, 11], [9, 11, 7, 14], [7, 14, 1, 14]],
  E: [[1, 0, 1, 14], [1, 0, 9, 0], [1, 7, 7, 7], [1, 14, 9, 14]],
  F: [[1, 0, 1, 14], [1, 0, 9, 0], [1, 7, 7, 7]],
  G: [[9, 2, 7, 0], [7, 0, 3, 0], [3, 0, 1, 2], [1, 2, 1, 12], [1, 12, 3, 14], [3, 14, 7, 14], [7, 14, 9, 12], [9, 12, 9, 8], [9, 8, 5, 8]],
  H: [[1, 0, 1, 14], [9, 0, 9, 14], [1, 7, 9, 7]],
  I: [[1, 0, 9, 0], [5, 0, 5, 14], [1, 14, 9, 14]],
  J: [[3, 0, 9, 0], [9, 0, 9, 12], [9, 12, 7, 14], [7, 14, 3, 14], [3, 14, 1, 12]],
  K: [[1, 0, 1, 14], [9, 0, 1, 7], [3, 8, 9, 14]],
  L: [[1, 0, 1, 14], [1, 14, 9, 14]],
  M: [[1, 14, 1, 0], [1, 0, 5, 8], [5, 8, 9, 0], [9, 0, 9, 14]],
  N: [[1, 14, 1, 0], [1, 0, 9, 14], [9, 14, 9, 0]],
  O: [[3, 0, 7, 0], [7, 0, 9, 2], [9, 2, 9, 12], [9, 12, 7, 14], [7, 14, 3, 14], [3, 14, 1, 12], [1, 12, 1, 2], [1, 2, 3, 0]],
  P: [[1, 14, 1, 0], [1, 0, 7, 0], [7, 0, 9, 2], [9, 2, 9, 5], [9, 5, 7, 7], [7, 7, 1, 7]],
  Q: [[3, 0, 7, 0], [7, 0, 9, 2], [9, 2, 9, 12], [9, 12, 7, 14], [7, 14, 3, 14], [3, 14, 1, 12], [1, 12, 1, 2], [1, 2, 3, 0], [6, 11, 9, 14]],
  R: [[1, 14, 1, 0], [1, 0, 7, 0], [7, 0, 9, 2], [9, 2, 9, 5], [9, 5, 7, 7], [7, 7, 1, 7], [5, 7, 9, 14]],
  S: [[9, 2, 7, 0], [7, 0, 3, 0], [3, 0, 1, 2], [1, 2, 1, 5], [1, 5, 3, 7], [3, 7, 7, 7], [7, 7, 9, 9], [9, 9, 9, 12], [9, 12, 7, 14], [7, 14, 3, 14], [3, 14, 1, 12]],
  T: [[1, 0, 9, 0], [5, 0, 5, 14]],
  U: [[1, 0, 1, 11], [1, 11, 3, 14], [3, 14, 7, 14], [7, 14, 9, 11], [9, 11, 9, 0]],
  V: [[1, 0, 5, 14], [5, 14, 9, 0]],
  W: [[1, 0, 2, 14], [2, 14, 5, 7], [5, 7, 8, 14], [8, 14, 9, 0]],
  X: [[1, 0, 9, 14], [9, 0, 1, 14]],
  Y: [[1, 0, 5, 7], [9, 0, 5, 7], [5, 7, 5, 14]],
  Z: [[1, 0, 9, 0], [9, 0, 1, 14], [1, 14, 9, 14]],
  "0": [[3, 0, 7, 0], [7, 0, 9, 2], [9, 2, 9, 12], [9, 12, 7, 14], [7, 14, 3, 14], [3, 14, 1, 12], [1, 12, 1, 2], [1, 2, 3, 0], [2, 11, 8, 3]],
  "1": [[3, 2, 5, 0], [5, 0, 5, 14], [2, 14, 8, 14]],
  "2": [[1, 2, 3, 0], [3, 0, 7, 0], [7, 0, 9, 2], [9, 2, 9, 5], [9, 5, 1, 14], [1, 14, 9, 14]],
  "3": [[1, 2, 3, 0], [3, 0, 7, 0], [7, 0, 9, 2], [9, 2, 9, 6], [9, 6, 7, 8], [7, 8, 9, 10], [9, 10, 9, 12], [9, 12, 7, 14], [7, 14, 3, 14], [3, 14, 1, 12]],
  "4": [[7, 0, 7, 14], [9, 8, 1, 8], [1, 8, 7, 0]],
  "5": [[9, 0, 1, 0], [1, 0, 1, 7], [1, 7, 7, 7], [7, 7, 9, 9], [9, 9, 9, 12], [9, 12, 7, 14], [7, 14, 3, 14], [3, 14, 1, 12]],
  "6": [[9, 1, 6, 0], [6, 0, 2, 1], [2, 1, 1, 5], [1, 5, 1, 12], [1, 12, 3, 14], [3, 14, 7, 14], [7, 14, 9, 12], [9, 12, 9, 8], [9, 8, 6, 7], [6, 7, 2, 7], [2, 7, 1, 9]],
  "7": [[1, 0, 9, 0], [9, 0, 2, 14]],
  "8": [[3, 0, 7, 0], [7, 0, 9, 2], [9, 2, 9, 5], [9, 5, 7, 7], [7, 7, 3, 7], [3, 7, 1, 5], [1, 5, 1, 2], [1, 2, 3, 0], [3, 7, 7, 7], [7, 7, 9, 9], [9, 9, 9, 12], [9, 12, 7, 14], [7, 14, 3, 14], [3, 14, 1, 12], [1, 12, 1, 9], [1, 9, 3, 7]],
  "9": [[1, 13, 3, 14], [3, 14, 7, 14], [7, 14, 9, 12], [9, 12, 9, 2], [9, 2, 7, 0], [7, 0, 3, 0], [3, 0, 1, 2], [1, 2, 1, 5], [1, 5, 3, 7], [3, 7, 7, 7], [7, 7, 9, 5]],
  ".": [[4, 13, 6, 13]],
  ",": [[4, 12, 6, 12], [6, 12, 4, 14]],
  ":": [[4, 4, 6, 4], [4, 11, 6, 11]],
  ";": [[4, 4, 6, 4], [5, 11, 5, 12], [5, 12, 3, 14]],
  "!": [[5, 0, 5, 10], [4, 12, 6, 12]],
  "?": [[2, 2, 4, 0], [4, 0, 7, 0], [7, 0, 9, 2], [9, 2, 9, 4], [9, 4, 7, 6], [7, 6, 5, 7], [5, 7, 5, 9], [4, 12, 6, 12]],
  "'": [[5, 0, 4, 4]],
  '"': [[3, 0, 2, 4], [7, 0, 6, 4]],
  "-": [[1, 7, 9, 7]],
  "–": [[1, 7, 9, 7]],
  "—": [[0, 7, 10, 7]],
  "(": [[7, 0, 4, 3], [4, 3, 3, 7], [3, 7, 4, 11], [4, 11, 7, 14]],
  ")": [[3, 0, 6, 3], [6, 3, 7, 7], [7, 7, 6, 11], [6, 11, 3, 14]],
  "/": [[8, 14, 2, 0]],
  "&": [[7, 1, 4, 0], [4, 0, 2, 3], [2, 3, 2, 6], [2, 6, 5, 8], [5, 8, 8, 8], [8, 8, 9, 10], [9, 10, 8, 13], [8, 13, 5, 14], [5, 14, 2, 13], [2, 6, 8, 12]],
  "%": [[8, 14, 2, 0], [2, 1, 4, 0], [4, 0, 6, 1], [6, 1, 6, 3], [6, 3, 4, 4], [4, 4, 2, 3], [2, 3, 2, 1], [6, 10, 8, 9], [8, 9, 9, 11], [9, 11, 8, 13], [8, 13, 6, 14], [6, 14, 4, 13], [4, 13, 4, 11], [4, 11, 6, 10]],
  "+": [[5, 3, 5, 11], [1, 7, 9, 7]],
  "=": [[1, 5, 9, 5], [1, 10, 9, 10]],
  "×": [[2, 4, 8, 10], [8, 4, 2, 10]],
  "•": [[4, 6, 6, 6], [6, 6, 6, 8], [6, 8, 4, 8], [4, 8, 4, 6]],
  "→": [[1, 7, 9, 7], [7, 4, 9, 7], [7, 10, 9, 7]],
  $: [[9, 2, 7, 0], [7, 0, 3, 0], [3, 0, 1, 2], [1, 2, 1, 5], [1, 5, 3, 7], [3, 7, 7, 7], [7, 7, 9, 9], [9, 9, 9, 12], [9, 12, 7, 14], [7, 14, 3, 14], [3, 14, 1, 12], [5, 0, 5, 14]],
  "✓": [[1, 8, 4, 12], [4, 12, 9, 2]],
  "’": [[5, 0, 4, 4]],
  "“": [[3, 0, 2, 4], [7, 0, 6, 4]],
  "”": [[3, 0, 2, 4], [7, 0, 6, 4]],
  "·": [[4, 6, 6, 6]],
  "≈": [[1, 5, 9, 5], [1, 10, 9, 10]],
};

// Narrow advances (units) for punctuation; default advance is 12 units.
const ADV = {
  ".": 5, ",": 5, ":": 5, ";": 5, "'": 4, "’": 4, '"': 7, "“": 7, "”": 7,
  "-": 8, "–": 8, "—": 12, "(": 6, ")": 6, "/": 8, "!": 5, "?": 9, "•": 5,
  "·": 5, " ": 5, "%": 12, "+": 9, "=": 9, "×": 9, "$": 9, "&": 10, "→": 10,
  "✓": 9,
};

function glyphOf(ch) {
  if (ch >= "a" && ch <= "z") return { g: GLYPHS[ch.toUpperCase()], small: true };
  const g = GLYPHS[ch];
  return g ? { g, small: false } : null;
}

function charAdvance(ch, size) {
  const scale = size / 14;
  const adv = ADV[ch] !== undefined ? ADV[ch] : 12;
  return adv * scale;
}

// Draw one glyph. (x, y) is the top-left of the 10x14 cell; size = cap height px.
function drawGlyph(ch, x, y, size, w, c) {
  const info = glyphOf(ch);
  if (!info) return;
  const s = size / 14;
  const sy = info.small ? y + size * 0.28 : y; // small caps sit on the baseline
  const ss = info.small ? s * 0.72 : s;
  for (const [x1, y1, x2, y2] of info.g) {
    line(x + x1 * ss, sy + y1 * ss, x + x2 * ss, sy + y2 * ss, w, c);
  }
}

function textWidth(str, size) {
  let w = 0;
  for (const ch of str) w += charAdvance(ch, size);
  return w;
}

// Draw text starting at (x, y) top-left. Returns width drawn.
function drawText(str, x, y, size, w, c, opts = {}) {
  const bold = opts.bold || false;
  let cx = x;
  const yOff = opts.yOff || 0;
  for (const ch of str) {
    if (ch === " ") {
      cx += charAdvance(ch, size);
      continue;
    }
    drawGlyph(ch, cx, y + yOff, size, w, c);
    if (bold) drawGlyph(ch, cx + 1, y + yOff, size, w, c);
    cx += charAdvance(ch, size);
  }
  return cx - x;
}

function drawTextCentered(str, cx, y, size, w, c, opts = {}) {
  const tw = textWidth(str, size);
  return drawText(str, cx - tw / 2, y, size, w, c, opts);
}

function drawTextRight(str, rx, y, size, w, c, opts = {}) {
  const tw = textWidth(str, size);
  return drawText(str, rx - tw, y, size, w, c, opts);
}

// Word-wrap plain text to a max width; returns array of lines.
function wrapText(str, size, maxW) {
  const words = str.split(" ");
  const lines = [];
  let cur = "";
  for (const word of words) {
    const trial = cur ? cur + " " + word : word;
    if (textWidth(trial, size) <= maxW || !cur) {
      cur = trial;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------- PNG encoder (own CRC32 + zlib) ----------
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePNG() {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// ---------- illustrated scenes ----------
// Each scene draws inside (x, y, w, h). Simple flat shapes, ink + red + accents.
function scene(kind, x, y, w, h) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  if (kind === "train") {
    // mountains, train, flag
    fillTriangle(x + 4, y + h - 8, x + 30, y + 8, x + 56, y + h - 8, [190, 190, 182]);
    fillTriangle(x + 40, y + h - 8, x + 70, y + 2, x + 100, y + h - 8, [214, 212, 204]);
    fillRect(x + 8, y + h - 16, w - 16, 10, RED); // train body
    fillRect(x + 8, y + h - 22, w - 16, 6, INK); // roof
    for (let i = 0; i < 4; i++) fillRect(x + 16 + i * 14, y + h - 14, 8, 6, PAPER);
    fillCircle(x + 20, y + h - 4, 3, INK);
    fillCircle(x + w - 20, y + h - 4, 3, INK);
    hline(x, y + h - 1, w, 1, INK);
    // flag
    line(x + w - 26, y + 2, x + w - 26, y + 12, 1, INK);
    fillTriangle(x + w - 26, y + 2, x + w - 14, y + 5, x + w - 26, y + 8, RED);
  } else if (kind === "kyiv") {
    // skyline, smoke, blast
    fillRect(x + 6, y + 14, 14, h - 16, [120, 120, 116]);
    fillRect(x + 24, y + 6, 12, h - 8, [90, 90, 88]);
    fillRect(x + 40, y + 18, 16, h - 20, [150, 150, 146]);
    fillRect(x + 60, y + 10, 12, h - 12, [110, 110, 108]);
    fillCircle(x + 30, y + 6, 5, GREY);
    fillCircle(x + 34, y + 2, 4, GREY);
    fillTriangle(cx + 30, y + 2, cx + 36, y + 8, cx + 30, y + 12, RED);
    fillTriangle(cx + 28, y + 4, cx + 38, y + 6, cx + 30, y + 14, [230, 120, 40]);
    hline(x, y + h - 2, w, 1, INK);
  } else if (kind === "myanmar") {
    // plane over houses and hills
    fillTriangle(x + 4, y + h - 6, x + 26, y + h - 20, x + 48, y + h - 6, LEAF);
    fillTriangle(x + 40, y + h - 6, x + 62, y + h - 16, x + 84, y + h - 6, [120, 160, 110]);
    fillRect(x + 8, y + h - 12, 16, 8, [150, 120, 90]);
    fillTriangle(x + 8, y + h - 12, x + 16, y + h - 18, x + 24, y + h - 12, RED);
    fillRect(x + 58, y + h - 12, 14, 8, [150, 120, 90]);
    fillTriangle(x + 58, y + h - 12, x + 65, y + h - 17, x + 72, y + h - 12, RED);
    // plane
    fillTriangle(x + 40, y + 6, x + 78, y + 12, x + 40, y + 16, INK);
    fillTriangle(x + 56, y + 12, x + 66, y + 20, x + 60, y + 12, INK);
  } else if (kind === "senegal") {
    // boat on waves, sun
    fillCircle(x + w - 18, y + 8, 6, [230, 180, 60]);
    line(x + 20, y + h - 12, x + w - 20, y + h - 12, 2, BLUE);
    line(x + 16, y + h - 6, x + w - 16, y + h - 6, 2, BLUE);
    fillTriangle(x + 18, y + h - 12, x + w - 18, y + h - 12, cx, y + h - 2, [120, 80, 40]);
    line(cx, y + 8, cx, y + h - 12, 2, INK);
    fillTriangle(cx, y + 8, cx + 16, y + h - 16, cx, y + h - 12, PAPER);
    rect(cx - 1, y + 8, 2, h - 20, 1, INK);
  } else if (kind === "hormuz") {
    // tanker, flame, waves
    fillRect(x + 8, y + h - 16, w - 20, 8, INK);
    fillRect(x + 14, y + h - 24, 12, 8, RED);
    fillRect(x + 30, y + h - 24, 12, 8, [210, 170, 60]);
    fillRect(x + 46, y + h - 24, 12, 8, BLUE);
    fillTriangle(x + w - 22, y + h - 26, x + w - 14, y + h - 34, x + w - 8, y + h - 26, [230, 120, 40]);
    fillTriangle(x + w - 18, y + h - 26, x + w - 14, y + h - 31, x + w - 10, y + h - 26, RED);
    line(x + 4, y + h - 4, x + w - 4, y + h - 4, 2, BLUE);
    line(x + 8, y + h - 1, x + w - 8, y + h - 1, 1, BLUE);
  } else if (kind === "ai") {
    // chip with pins and circuit
    fillRect(cx - 14, cy - 12, 28, 24, INK);
    fillRect(cx - 8, cy - 6, 16, 12, [210, 170, 60]);
    fillRect(cx - 4, cy - 2, 8, 4, INK);
    for (let i = -1; i <= 1; i++) {
      hline(cx - 20, cy + i * 8, 6, 1, INK);
      hline(cx + 14, cy + i * 8, 6, 1, INK);
      line(cx + i * 8, cy - 18, cx + i * 8, cy - 12, 1, INK);
      line(cx + i * 8, cy + 12, cx + i * 8, cy + 18, 1, INK);
    }
    fillCircle(x + 8, y + 6, 2, RED);
    fillCircle(x + w - 8, y + h - 6, 2, BLUE);
  } else if (kind === "bitcoin") {
    // coin + falling chart
    fillCircle(cx - 18, cy, 12, [210, 170, 60]);
    circleOutline(cx - 18, cy, 12, 1, INK);
    drawText("B", cx - 23, cy - 7, 13, 2, INK, { bold: true });
    line(cx - 2, cy - 10, cx + 8, cy - 2, 2, RED);
    line(cx + 8, cy - 2, cx + 16, cy + 4, 2, RED);
    line(cx + 16, cy + 4, cx + 26, cy + 12, 2, RED);
    line(cx + 26, cy + 12, cx + 24, cy + 8, 1, RED);
    line(cx + 26, cy + 12, cx + 22, cy + 12, 1, RED);
  } else if (kind === "duterte") {
    // gavel + scales
    fillRect(cx - 16, cy - 10, 18, 6, [120, 80, 40]);
    line(cx + 2, cy - 7, cx + 14, cy + 6, 3, [120, 80, 40]);
    fillRect(cx - 14, cy + 8, 26, 3, INK);
    line(cx + 18, cy - 10, cx + 18, cy + 8, 1, INK);
    fillTriangle(cx + 12, cy + 8, cx + 24, cy + 8, cx + 18, cy + 2, [210, 170, 60]);
  } else if (kind === "nepal") {
    // mountains with snow caps, river
    fillTriangle(x + 2, y + h - 4, x + 26, y + 4, x + 50, y + h - 4, [120, 120, 116]);
    fillTriangle(x + 20, y + 8, x + 26, y + 4, x + 32, y + 8, PAPER);
    fillTriangle(x + 34, y + h - 4, x + 62, y + 0, x + 90, y + h - 4, [90, 90, 88]);
    fillTriangle(x + 54, y + 6, x + 62, y + 0, x + 70, y + 6, PAPER);
    line(x + 70, y + h - 4, x + w - 4, y + h - 4, 2, BLUE);
    line(x + 74, y + h - 8, x + w - 8, y + h - 8, 1, BLUE);
  } else if (kind === "monash") {
    // hospital cross + padlock
    fillRect(cx - 22, cy - 10, 20, 20, PAPER);
    rect(cx - 22, cy - 10, 20, 20, 1, INK);
    fillRect(cx - 16, cy - 6, 8, 12, RED);
    fillRect(cx - 19, cy - 3, 14, 6, RED);
    fillRect(cx + 6, cy - 2, 16, 12, GREY);
    circleOutline(cx + 14, cy - 2, 5, 1, INK);
    fillCircle(cx + 14, cy + 2, 2, INK);
  } else if (kind === "carney") {
    // leaf + thermometer
    fillTriangle(cx - 16, cy + 8, cx - 4, cy - 12, cx + 6, cy + 8, LEAF);
    fillTriangle(cx - 14, cy + 6, cx - 4, cy - 10, cx + 4, cy + 6, [90, 180, 90]);
    line(cx - 4, cy - 12, cx - 4, cy + 12, 1, INK);
    fillRect(cx + 12, cy - 10, 6, 18, PAPER);
    rect(cx + 12, cy - 10, 6, 18, 1, INK);
    fillCircle(cx + 15, cy + 10, 5, RED);
    fillRect(cx + 14, cy - 4, 2, 12, RED);
  } else if (kind === "norway") {
    // medal + star
    fillCircle(cx - 6, cy + 4, 10, [210, 170, 60]);
    circleOutline(cx - 6, cy + 4, 10, 1, INK);
    drawText("N", cx - 10, cy - 1, 10, 2, INK, { bold: true });
    fillTriangle(cx + 2, cy - 12, cx + 10, cy - 12, cx + 6, cy - 2, RED);
    fillTriangle(cx + 8, cy - 12, cx + 16, cy - 12, cx + 12, cy - 2, BLUE);
    fillTriangle(cx + 22, cy - 2, cx + 26, cy + 4, cx + 18, cy + 4, [230, 180, 60]);
  } else if (kind === "trump") {
    // factory + chip
    fillRect(x + 6, y + h - 14, w - 12, 12, [150, 150, 146]);
    fillTriangle(x + 6, y + h - 14, x + 16, y + h - 22, x + 26, y + h - 14, [110, 110, 108]);
    fillTriangle(x + 26, y + h - 14, x + 36, y + h - 22, x + 46, y + h - 14, [110, 110, 108]);
    fillRect(x + w - 22, y + 4, 6, h - 16, INK);
    fillCircle(x + w - 19, y + 2, 3, GREY);
    fillRect(cx - 6, cy - 2, 12, 12, INK);
    fillRect(cx - 2, cy + 2, 4, 4, [210, 170, 60]);
  }
}

// ---------- panel data ----------
// [scene, kicker, headline, body, why, tag, tagColour, source]
const PANELS = [
  ["kyiv", "EUROPE • WAR", "KYIV MALL HIT AS STRIKES KILL EIGHT",
    "Russian strikes killed eight in Ukraine, four at a Kyiv mall. Moscow said it downed 900 drones.",
    "Civilian toll grows in winter.", "REPORTED", BLUE, "Reuters"],
  ["myanmar", "SE ASIA • CONFLICT", "AIRSTRIKE KILLS 23 AT WEDDING PREP",
    "A Myanmar airstrike killed 23 civilians as a wedding was being prepared — the latest attack on civilians.",
    "Air war still hits civilians.", "REPORTED", BLUE, "AP"],
  ["senegal", "AFRICA • MIGRATION", "200+ MISSING AFTER BOAT LEAVES SENEGAL",
    "More than 200 migrants are missing at sea after a boat left Senegal's coast, the Bargny municipality said.",
    "Atlantic route stays deadly.", "REPORTED", BLUE, "AFP"],
  ["hormuz", "MIDDLE EAST • ENERGY", "IRAN VOWS TO BREAK US OIL BLOCKADE",
    "Iran vowed to break the US naval blockade on its oil exports in the Strait of Hormuz as tensions rise.",
    "Key oil artery under threat.", "CLAIM", ORANGE, "Reuters"],
  ["ai", "USA • TECHNOLOGY", "WHITE HOUSE MEETS AI ACCORD SIGNERS",
    "Trump officials met SpaceX, Google, Meta, Nvidia, OpenAI and Anthropic to set AI safety audits by 31 Dec.",
    "Pledges must become audits.", "OFFICIAL", GREEN, "Reuters"],
  ["bitcoin", "MARKETS • FINANCE", "BITCOIN SLIDES TO TWO-YEAR LOW",
    "Bitcoin fell 2.5% to $52,358, its lowest in two years, extending a 9% overnight plunge. Asian shares rose.",
    "Crypto falls; shares stay calm.", "REPORTED", BLUE, "Reuters"],
  ["duterte", "ASIA • LAW", "RESSA TESTIFIES AT DUTERTE TRIAL",
    "Nobel laureate Maria Ressa testified on days 3–4 of Duterte's crimes-against-humanity trial at the ICC.",
    "Ex-president faces justice.", "REPORTED", BLUE, "AP"],
  ["nepal", "SOUTH ASIA • DISASTER", "NEPAL FLOOD TOLL RISES TO 5,366",
    "Nepal declared 3,915 missing people dead, raising the toll from August's glacier floods to 5,366.",
    "Scale of a mountain disaster.", "OFFICIAL", GREEN, "AFP"],
  ["monash", "OCEANIA • HEALTH", "IVF CLINIC DATA BREACH EXPOSES PATIENTS",
    "Monash IVF said a breach exposed patients' health and treatment details, and possibly financial information.",
    "Health data is most sensitive.", "REPORTED", BLUE, "Reuters"],
  ["carney", "N. AMERICA • CLIMATE", "CARNEY DROPS 2030 CLIMATE TARGET",
    "Canada's PM abandoned the 2030 climate target as his major-projects bill advanced through parliament.",
    "Goals yield to fast building.", "REPORTED", BLUE, "AP"],
  ["norway", "EUROPE • POLITICS", "NORWAY OUSTS NOBEL COMMITTEE CHAIR",
    "Norway's Labour Party removed the Nobel Committee chair as its nominee, in a rare political intervention.",
    "Peace prize in a party fight.", "REPORTED", BLUE, "AFP"],
  ["trump", "USA • POLITICS", "TRUMP AT TSMC GROUNDBREAKING",
    "Trump speaks at the TSMC chip plant groundbreaking in Arizona, then at the Reagan National Defense Forum.",
    "Chips, defence lead the day.", "OFFICIAL", GREEN, "Reuters"],
];

function drawTag(x, y, text, bg) {
  const tw = textWidth(text, 7) + 8;
  fillRect(x, y, tw, 11, bg);
  drawText(text, x + 4, y + 2, 7, 1, PAPER, { bold: true });
  return tw;
}

function drawPanel(p, x, y, w, h) {
  const [sceneKind, kicker, headline, body, why, tag, tagBg, source] = p;
  rect(x, y, w, h, 1, INK);
  // illustration band
  fillRect(x + 1, y + 1, w - 2, 36, SKY);
  scene(sceneKind, x + 4, y + 3, w - 8, 32);
  hline(x + 1, y + 37, w - 2, 1, LIGHT);
  // kicker + tag
  drawText(kicker, x + 6, y + 43, 8, 1, RED, { bold: true });
  const tagW = textWidth(tag, 7) + 8;
  drawTag(x + w - 6 - tagW, y + 41, tag, tagBg);
  // headline (max 2 lines)
  const hl = wrapText(headline, 11, w - 12).slice(0, 2);
  hl.forEach((ln, i) => drawText(ln, x + 6, y + 54 + i * 17, 11, 2, INK, { bold: true }));
  // body (max 4 lines)
  const bl = wrapText(body, 8.5, w - 12).slice(0, 4);
  bl.forEach((ln, i) => drawText(ln, x + 6, y + 86 + i * 10, 8.5, 1, INK));
  // why
  drawText("WHY: ", x + 6, y + 128, 8, 1, RED, { bold: true });
  drawText(why, x + 6 + textWidth("WHY: ", 8), y + 128, 8, 1, INK);
  // source
  drawText("Source: " + source, x + 6, y + 139, 7, 1, GREY);
}

function drawLead(x, y, w, h) {
  rect(x, y, w, h, 1, INK);
  // illustration on the right
  const iw = 176;
  fillRect(x + w - iw - 1, y + 1, iw, h - 2, SKY);
  scene("train", x + w - iw + 6, y + 10, iw - 12, h - 24);
  // text on the left
  const tx = x + 10;
  const tw = w - iw - 22;
  drawText("EAST ASIA • DIPLOMACY", tx, y + 10, 8, 1, RED, { bold: true });
  drawTag(x + w - iw - 14 - (textWidth("OFFICIAL", 7) + 8), y + 8, "OFFICIAL", GREEN);
  drawText("KIM RETURNS HOME", tx, y + 26, 16, 2, INK, { bold: true });
  drawText("AFTER CHINA VISIT", tx, y + 46, 16, 2, INK, { bold: true });
  const bl = wrapText("Kim Jong Un rode home by special train early Friday after a state visit to China and talks with Xi Jinping.", 9.5, tw).slice(0, 2);
  bl.forEach((ln, i) => drawText(ln, tx, y + 70 + i * 12, 9.5, 1, INK));
  drawText("WHY: ", tx, y + 96, 8.5, 1, RED, { bold: true });
  drawText("Beijing–Pyongyang ties on show.", tx + textWidth("WHY: ", 8.5), y + 96, 8.5, 1, INK);
  drawText("Source: KCNA", tx, y + 108, 7, 1, GREY);
}

// ---------- header ----------
function drawHeader() {
  hline(14, 14, 996, 2, INK);
  drawTextCentered("THE DAILY GLOBE — WORLD NEWS IN ONE PAGE", 512, 22, 10, 1, INK, { bold: true });
  // masthead: fake-bold serif-style date, drawn twice with an offset
  const mast = "FRIDAY 4 DECEMBER 2026";
  const mw = textWidth(mast, 46);
  const mx = 512 - mw / 2;
  drawText(mast, mx, 36, 46, 3, INK, { bold: true });
  drawText(mast, mx + 2, 36, 46, 3, INK, { bold: true });
  drawTextCentered("40 STORIES • 10 REGIONS • 19 FIELDS • ONE DAY", 512, 92, 12, 1, RED, { bold: true });
  hline(14, 110, 996, 2, INK);
  hline(14, 114, 996, 1, INK);
  // region bar
  fillRect(14, 122, 8, 8, RED);
  drawText("REGIONS", 28, 121, 9, 1, INK, { bold: true });
  const regions = "EAST ASIA • EUROPE • SOUTH ASIA • SOUTHEAST ASIA • MIDDLE EAST • AFRICA • NORTH AMERICA • OCEANIA • LATIN AMERICA • CENTRAL ASIA";
  drawText(regions, 92, 121, 8.5, 1, GREY);
  hline(14, 140, 996, 1, LIGHT);
}

// ---------- sidebar ----------
const NUMBERS = [
  ["23", "killed in Myanmar airstrike"],
  ["200+", "migrants missing off Senegal"],
  ["5,366", "Nepal glacier-flood toll"],
  ["$52,358", "Bitcoin — two-year low"],
  ["1,000", "places in Athens shelter plan"],
  ["900", "drones Moscow says it downed"],
];

const CLOCK = [
  ["01:50", "Monash IVF breach disclosed"],
  ["03:05", "White House: AI accord met"],
  ["≈06:00", "KCNA: Kim home from China"],
  ["≈09:00", "Kyiv mall strike reported"],
  ["≈22:00", "Trump at TSMC Arizona"],
];

const ALSO = [
  "Rubio: Russia 'not serious' on Ukraine",
  "Estonia shuts border with Russia",
  "Greece plans 1,000-person shelter",
  "France probes ex-Assad adviser",
  "Hasina delays return to 31 Dec",
  "US cuts United Bank UAE from dollars",
  "Syrian naval chief killed in Saudi drill",
  "Le Pen, Meloni share 'common vision'",
  "Woolworths faked discounts, court says",
  "NYC to ban fast e-bikes",
  "Taliban deny erasing women's names",
  "Cubans salvage sunken cargo ship",
  "Crowds held in Modi reform protests",
  "White lion cubs star at Peshawar Zoo",
  "Billionaires hit record high — UBS",
  "News Corp, Brave settle AI case",
  "Fed seen hiking 8–9 Dec; $ at 105.11",
  "Brent $93.13, WTI $84.47 — oil up",
  "Nikkei +0.7%, Kospi +2.7% in Asia",
  "US jobs report due; +90,000 forecast",
  "India's central bank decides rates",
  "GNET: Nigeria militants use TikTok",
  "Jeffries: end Iran war, fire defence chief",
  "China to engage both US parties",
  "Russia summons UK, French envoys",
  "Rain floods Gaza displacement tents",
  "Gaza force: first 500 troops in 60 days",
];

// numbered pins on the map, in panel order (lead = 1, then PANELS 1..12)
const PINS = [
  [268, 52], [158, 32], [238, 66], [128, 72], [190, 60], [66, 44],
  [44, 66], [252, 80], [212, 58], [272, 100], [58, 28], [156, 16], [40, 62],
];

function drawMap(x, y, w, h) {
  fillRect(x, y, w, h, [232, 236, 240]);
  rect(x, y, w, h, 1, LIGHT);
  const land = [203, 199, 186];
  // North America
  fillCircle(x + 35, y + 30, 14, land);
  fillCircle(x + 55, y + 38, 12, land);
  fillCircle(x + 75, y + 45, 10, land);
  fillCircle(x + 45, y + 50, 12, land);
  fillCircle(x + 60, y + 55, 10, land);
  fillCircle(x + 30, y + 45, 10, land);
  // South America
  fillCircle(x + 85, y + 75, 9, land);
  fillCircle(x + 92, y + 90, 10, land);
  fillCircle(x + 88, y + 105, 6, land);
  fillCircle(x + 90, y + 80, 8, land);
  // Europe
  fillCircle(x + 150, y + 28, 8, land);
  fillCircle(x + 160, y + 35, 9, land);
  fillCircle(x + 168, y + 25, 6, land);
  fillCircle(x + 155, y + 40, 7, land);
  // Africa
  fillCircle(x + 150, y + 60, 10, land);
  fillCircle(x + 158, y + 75, 12, land);
  fillCircle(x + 165, y + 90, 8, land);
  fillCircle(x + 148, y + 70, 9, land);
  fillCircle(x + 160, y + 85, 9, land);
  // Asia
  fillCircle(x + 200, y + 35, 14, land);
  fillCircle(x + 225, y + 40, 14, land);
  fillCircle(x + 250, y + 45, 12, land);
  fillCircle(x + 235, y + 60, 12, land);
  fillCircle(x + 260, y + 55, 10, land);
  fillCircle(x + 210, y + 70, 10, land);
  fillCircle(x + 215, y + 50, 12, land);
  fillCircle(x + 245, y + 60, 11, land);
  fillCircle(x + 270, y + 45, 9, land);
  fillCircle(x + 225, y + 75, 9, land);
  // Oceania
  fillCircle(x + 272, y + 100, 8, land);
  fillCircle(x + 285, y + 105, 6, land);
  fillCircle(x + 280, y + 98, 7, land);
  // pins
  PINS.forEach(([px, py], i) => {
    const n = String(i + 1);
    fillCircle(x + px, y + py, 7, RED);
    const fs = n.length > 1 ? 6 : 7;
    drawText(n, x + px - textWidth(n, fs) / 2, y + py - fs / 2 - 1, fs, 1, PAPER, { bold: true });
  });
}

function drawSidebar() {
  const x = 702;
  const w = 308;
  // vertical divider
  hline(696, 154, 1, 846, LIGHT);
  // Day in Numbers
  drawText("DAY IN NUMBERS", x, 154, 11, 1, INK, { bold: true });
  hline(x, 168, w, 2, RED);
  NUMBERS.forEach(([num, label], i) => {
    const ry = 178 + i * 30;
    drawText(num, x, ry, 13, 2, RED, { bold: true });
    const lw = wrapText(label, 8.5, w - 86).slice(0, 2);
    lw.forEach((ln, j) => drawText(ln, x + 86, ry + 1 + j * 10, 8.5, 1, INK));
  });
  // Map
  drawText("THE WORLD — WHERE IT HAPPENED", x, 366, 11, 1, INK, { bold: true });
  hline(x, 380, w, 2, RED);
  drawMap(x, 388, w, 116);
  // By the Clock
  drawText("BY THE CLOCK — UTC", x, 516, 11, 1, INK, { bold: true });
  hline(x, 530, w, 2, RED);
  CLOCK.forEach(([t, txt], i) => {
    const ry = 540 + i * 17;
    drawText(t, x, ry, 8.5, 1, RED, { bold: true });
    drawText(txt, x + 52, ry, 8.5, 1, INK);
  });
  // Also on
  drawText("ALSO ON 4 DECEMBER", x, 632, 11, 1, INK, { bold: true });
  hline(x, 646, w, 2, RED);
  ALSO.forEach((item, i) => {
    const ry = 656 + i * 13;
    fillRect(x, ry + 2, 4, 4, RED);
    drawText(item, x + 9, ry, 8.5, 1, INK);
  });
}

// ---------- date check + footer ----------
function drawDateCheck(x, y, w, h) {
  rect(x, y, w, h, 1, RED);
  drawText("DATE CHECK — WHAT WE LEFT OUT", x + 8, y + 6, 9, 1, RED, { bold: true });
  const body = "Not today's news: WMO's El Niño update (3 Dec); Nvidia's Senate hearing (3 Dec); Barça 2–1 Atlético, Newcastle 2–1 Man Utd, CAF Awards (2 Dec).";
  const lines = wrapText(body, 8.5, w - 16).slice(0, 3);
  lines.forEach((ln, i) => drawText(ln, x + 8, y + 20 + i * 10, 8.5, 1, INK));
}

// ---------- main ----------
function main() {
  drawHeader();
  // lead panel
  drawLead(14, 154, 676, 118);
  // grid: 3 cols x 4 rows
  const cols = [14, 242, 470];
  const rows = [280, 438, 596, 754];
  PANELS.forEach((p, i) => {
    const cx = cols[i % 3];
    const ry = rows[Math.floor(i / 3)];
    drawPanel(p, cx, ry, 220, 150);
  });
  drawSidebar();
  drawDateCheck(14, 912, 676, 46);
  drawTextCentered("SOURCES: Reuters • AP • AFP • BBC • Al Jazeera • Bloomberg • KCNA", 352, 966, 8, 1, GREY);
  drawTextCentered("THE DAILY GLOBE • FRIDAY 4 DECEMBER 2026 • PAGE 1 OF 1", 512, 992, 8, 1, GREY);

  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, "entry.png");
  fs.writeFileSync(out, encodePNG());
  console.log("wrote " + out);
}

main();
