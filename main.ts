// THE WORLD IN ONE PAGE — Thursday 3 December 2026.
// A one-day world news image, drawn entirely by this program in pure Node
// (standard library only: node:zlib, node:fs, node:path). No network, no
// dependencies. It renders a dense newspaper collage — masthead with the
// date, one lead story, and nine regional blocks holding 36 dated stories —
// to /output/entry.png (or $MAKEFUN_OUTPUT_DIR), 1024x1024, under 1 MiB.
//
// Drawing engine: a raw RGB framebuffer, a hand-made 5x7 bitmap font
// (capitals, digits and punctuation — newspaper headlines are set in caps),
// small vector pictograms, and a hand-rolled PNG encoder (zlib deflate +
// CRC32). Everything below is written by hand in this session.

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

// ---- palette ------------------------------------------------------------
const PAPER: RGB = [247, 243, 234];
const INK: RGB = [22, 22, 22];
const NAVY: RGB = [18, 32, 66];
const NAVY2: RGB = [30, 50, 96];
const RED: RGB = [178, 34, 24];
const GOLD: RGB = [192, 138, 30];
const TEAL: RGB = [14, 107, 107];
const GREEN: RGB = [46, 125, 50];
const ORANGE: RGB = [194, 94, 12];
const PURPLE: RGB = [90, 60, 130];
const BROWN: RGB = [120, 72, 20];
const SLATE: RGB = [58, 84, 128];
const LIGHT: RGB = [232, 226, 213];
const WHITE: RGB = [255, 255, 255];
const GREY: RGB = [90, 96, 104];

type RGB = [number, number, number];

// ---- 5x7 bitmap font (7 rows of 5 bits, '#' = on) -----------------------
const FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  $: ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '\u2022': ['00000', '00000', '01100', '01100', '01100', '00000', '00000'],
  '>': ['01000', '00100', '00010', '00001', '00010', '00100', '01000'],
  '<': ['00010', '00100', '01000', '10000', '01000', '00100', '00010'],
  '\u00b0': ['00100', '01010', '01010', '00100', '00000', '00000', '00000'],
  '\u00d7': ['00000', '10001', '01010', '00100', '01010', '10001', '00000'],
  _: ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
  ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
  '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
  '@': ['01110', '10001', '10111', '10101', '10110', '10000', '01110'],
  '|': ['00100', '00100', '00100', '00100', '00100', '00100', '00100'],
  '\\': ['10000', '01000', '01000', '00100', '00010', '00010', '00001'],
};
const BLANK = ['00000', '00000', '00000', '00000', '00000', '00000', '00000'];

// ---- framebuffer ----------------------------------------------------------
const fb = new Uint8Array(W * H * 3);
function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    fb[i * 3] = c[0];
    fb[i * 3 + 1] = c[1];
    fb[i * 3 + 2] = c[2];
  }
}
function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  fb[i] = c[0];
  fb[i + 1] = c[1];
  fb[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, c);
}
function hline(x0: number, x1: number, y: number, c: RGB): void {
  for (let i = x0; i <= x1; i++) px(i, y, c);
}
function vline(x: number, y0: number, y1: number, c: RGB): void {
  for (let j = y0; j <= y1; j++) px(x, j, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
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
function circle(cx: number, cy: number, r: number, c: RGB, filled: boolean): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (filled ? d <= r : Math.abs(d - r) < 0.9) px(cx + x, cy + y, c);
    }
  }
}
// Filled polygon by scanline edge walk (points as [x, y] pairs).
function poly(pts: number[][], c: RGB): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) px(x, y, c);
    }
  }
}
// N-point star (alternating outer/inner radius), centred at (cx, cy).
function star(cx: number, cy: number, rOut: number, rIn: number, points: number, c: RGB, rot = -Math.PI / 2): void {
  const pts: number[][] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = rot + (i * Math.PI) / points;
    pts.push([Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))]);
  }
  poly(pts, c);
}

// ---- text -----------------------------------------------------------------
// One glyph cell is 6 units wide (5 + 1 spacing) and 7 units tall.
function charW(scale: number): number {
  return 6 * scale;
}
function textW(s: string, scale: number): number {
  return s.length * charW(scale) - scale;
}
function drawChar(x: number, y: number, scale: number, c: RGB, ch: string): void {
  const g = FONT[ch] ?? BLANK;
  for (let r = 0; r < 7; r++) {
    const row = g[r];
    for (let col = 0; col < 5; col++) {
      if (row[col] === '1') rect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}
function drawText(x: number, y: number, scale: number, c: RGB, s: string): void {
  for (let i = 0; i < s.length; i++) drawChar(x + i * charW(scale), y, scale, c, s[i]);
}
function drawTextCentred(cx: number, y: number, scale: number, c: RGB, s: string): void {
  drawText(cx - Math.floor(textW(s, scale) / 2), y, scale, c, s);
}
// Greedy word wrap; returns lines that fit maxW pixels.
function wrap(s: string, scale: number, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (textW(trial, scale) <= maxW || cur === '') cur = trial;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ---- PNG encoder (zlib deflate, CRC32) ------------------------------------
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(fb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- pictograms (drawn inside a 28x28 box at bx, by, colour c) ------------
function icon(kind: string, bx: number, by: number, c: RGB): void {
  const cx = bx + 14;
  const cy = by + 14;
  switch (kind) {
    case 'burst': // explosion / strike
      star(cx, cy, 13, 5, 8, c);
      circle(cx, cy, 4, PAPER, true);
      break;
    case 'flag':
      vline(bx + 8, by + 3, by + 25, c);
      poly([[bx + 8, by + 4], [bx + 25, by + 8], [bx + 8, by + 13]], c);
      break;
    case 'chip':
      rect(bx + 8, by + 8, 12, 12, c);
      rect(bx + 12, by + 12, 4, 4, PAPER);
      for (let i = 0; i < 3; i++) {
        hline(bx + 4, bx + 8, by + 10 + i * 4, c);
        hline(bx + 20, bx + 24, by + 10 + i * 4, c);
      }
      break;
    case 'coin':
      circle(cx, cy, 11, c, false);
      circle(cx, cy, 8, c, false);
      rect(cx - 1, cy - 6, 2, 12, c);
      rect(cx - 4, cy - 4, 8, 2, c);
      rect(cx - 4, cy + 2, 8, 2, c);
      break;
    case 'gavel':
      line(bx + 5, by + 23, bx + 20, by + 8, c);
      line(bx + 6, by + 23, bx + 21, by + 8, c);
      rect(bx + 16, by + 3, 9, 6, c);
      hline(bx + 4, bx + 24, by + 25, c);
      break;
    case 'rocket':
      poly([[cx, by + 2], [cx + 5, by + 14], [cx - 5, by + 14]], c);
      poly([[cx - 5, by + 12], [cx - 9, by + 20], [cx - 5, by + 16]], c);
      poly([[cx + 5, by + 12], [cx + 9, by + 20], [cx + 5, by + 16]], c);
      poly([[cx - 3, by + 15], [cx + 3, by + 15], [cx, by + 24]], GOLD);
      circle(cx, cy - 2, 2, PAPER, true);
      break;
    case 'globe':
      circle(cx, cy, 11, c, false);
      hline(bx + 4, bx + 24, cy, c);
      line(bx + 8, by + 5, bx + 8, by + 23, c);
      line(bx + 20, by + 5, bx + 20, by + 23, c);
      break;
    case 'ship':
      poly([[bx + 4, by + 16], [bx + 24, by + 16], [bx + 20, by + 23], [bx + 8, by + 23]], c);
      vline(cx, by + 4, by + 16, c);
      poly([[cx, by + 5], [cx + 8, by + 13], [cx, by + 13]], c);
      break;
    case 'ballot':
      rect(bx + 6, by + 10, 16, 12, c);
      rect(bx + 6, by + 10, 16, 4, c);
      line(bx + 9, by + 17, bx + 13, by + 20, PAPER);
      line(bx + 13, by + 20, bx + 20, by + 12, PAPER);
      break;
    case 'bolt':
      poly([[cx + 3, by + 2], [cx - 6, by + 15], [cx - 1, by + 15], [cx - 4, by + 26], [cx + 6, by + 12], [cx + 1, by + 12]], c);
      break;
    case 'star':
      star(cx, cy, 12, 5, 5, c);
      break;
    case 'building':
      rect(bx + 7, by + 8, 14, 17, c);
      poly([[bx + 5, by + 9], [cx, by + 2], [bx + 23, by + 9]], c);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) rect(bx + 10 + k * 4, by + 13 + r * 4, 2, 2, PAPER);
      break;
    case 'scale':
      vline(cx, by + 3, by + 22, c);
      hline(bx + 5, bx + 23, by + 5, c);
      line(bx + 5, by + 5, bx + 5, by + 12, c);
      line(bx + 23, by + 5, bx + 23, by + 12, c);
      poly([[bx + 2, by + 12], [bx + 8, by + 12], [cx - 8 + 5, by + 18]], c);
      poly([[bx + 20, by + 12], [bx + 26, by + 12], [cx + 8 - 5, by + 18]], c);
      hline(bx + 9, bx + 19, by + 24, c);
      break;
    default: // dot
      circle(cx, cy, 5, c, true);
  }
}

// ---- stories: 36 dated items for Thursday 3 December 2026 ----------------
// Sources checked this session: BBC, Reuters, AFP, Al Jazeera, AP, FT
// (via news digests of 3 Dec 2026). Every item happened or was first
// reported on 3 December 2026.
type Story = { icon: string; text: string };
type Block = { title: string; color: RGB; stories: Story[] };
const BLOCKS: Block[] = [
  {
    title: 'EUROPE', color: NAVY2, stories: [
      { icon: 'flag', text: "NATO SPLIT ON DOWNING RUSSIAN MISSILES AS POLAND PUSHES ALLIES" },
      { icon: 'rocket', text: 'GERMANY PLANS 6.7 BN EURO SPACE DEFENCE PACKAGE FOR PARLIAMENT' },
      { icon: 'flag', text: 'LATVIA KEEPS RUSSIA BORDER OPEN BUT TIGHTENS CHECKS' },
      { icon: 'bolt', text: 'RUSSIA PETROL OUTPUT DOWN 24% IN NOVEMBER' },
    ],
  },
  {
    title: 'MIDDLE EAST', color: RED, stories: [
      { icon: 'burst', text: 'HOUTHI MISSILE DEBRIS HITS RIYADH TOWER; FOUR HURT' },
      { icon: 'building', text: 'ISRAEL RAZES SIX SETTLER OUTPOSTS IN RARE CRACKDOWN' },
      { icon: 'flag', text: 'HEZBOLLAH BACKERS PROTEST IN BEIRUT, SECOND NIGHT' },
      { icon: 'globe', text: 'TRUMP CLEARS SYRIA FOR US MILITARY ASSISTANCE' },
    ],
  },
  {
    title: 'ASIA', color: TEAL, stories: [
      { icon: 'flag', text: 'KIM JONG UN TOURS CHINA AS TENSIONS SIMMER' },
      { icon: 'gavel', text: 'S. KOREA EX-FIRST LADY LOSES BRIBERY APPEAL' },
      { icon: 'ballot', text: 'TAIWAN VOTE: KMT, TPP AND DPP ALL CLAIM GAINS' },
      { icon: 'flag', text: 'INDIA: RAJYA SABHA HALTS OVER DELIMITATION BILL' },
    ],
  },
  {
    title: 'THE WAR', color: BROWN, stories: [
      { icon: 'flag', text: "PUTIN TO ARMENIA: PICK THE EU OR MOSCOW'S UNION" },
      { icon: 'ship', text: 'RUSSIA: UKRAINE USED ALBANIAN COAST IN SEA ATTACK' },
      { icon: 'burst', text: "RUBIO WARNS OF 'UNIMAGINABLE' SPILLOVER DANGERS" },
      { icon: 'star', text: 'NOBEL PEACE PRIZE CHIEF TO LOSE POST BEFORE CEREMONY' },
    ],
  },
  {
    title: 'TECH + AI', color: PURPLE, stories: [
      { icon: 'chip', text: 'NVIDIA CHIEF FACES CAPITOL HILL OVER CHINA CHIPS' },
      { icon: 'bolt', text: 'AI AGENTS USED TO STEAL 740,000 CREDIT CARD RECORDS' },
      { icon: 'chip', text: 'OPENAI REVERSES CURSOR CUTOFF AFTER SPACEX DEAL' },
      { icon: 'coin', text: 'ARM CHIEF LANDS PAY DEAL WORTH HUNDREDS OF MILLIONS' },
    ],
  },
  {
    title: 'MARKETS', color: GREEN, stories: [
      { icon: 'coin', text: 'YEN BREAKS 160 PER DOLLAR; TOKYO, US TO HOLD TALKS' },
      { icon: 'bolt', text: 'UK PETROL FALLS 16P IN NOVEMBER, RECORD MONTHLY DROP' },
      { icon: 'rocket', text: 'SPACEX REVENUE JUMPS 161% TO $14.58 BN IN Q3' },
      { icon: 'coin', text: 'TRUMP SEEKS $1.5 TRILLION MILITARY BUDGET' },
    ],
  },
  {
    title: 'AMERICAS', color: SLATE, stories: [
      { icon: 'gavel', text: 'EPSTEIN ESTATE $35M SETTLEMENT APPROVED BY JUDGE' },
      { icon: 'gavel', text: "EPSTEIN FILES BILL HEADS TO TRUMP'S DESK" },
      { icon: 'scale', text: 'US SUPREME COURT WEIGHS STATE RIFLE-BAN LAWS' },
      { icon: 'rocket', text: 'PENTAGON: CHINA TESTED SPACE WEAPON IN OCTOBER' },
    ],
  },
  {
    title: 'AFRICA', color: ORANGE, stories: [
      { icon: 'ship', text: 'HUNDREDS FEARED DEAD IN BOAT DISASTER OFF MAURITANIA' },
      { icon: 'globe', text: 'SENEGAL ASKS TIKTOK TO REMOVE MIGRANT BOAT VIDEOS' },
      { icon: 'flag', text: 'UAE PULLS OUT OF SUDAN PEACE GROUP AS TALKS FALTER' },
      { icon: 'gavel', text: 'LEBANON ARRESTS EX-SYRIAN GENERAL OVER CHEMICAL ARMS' },
    ],
  },
  {
    title: 'SPORT + SCIENCE', color: TEAL, stories: [
      { icon: 'star', text: 'CHESS WORLDS: GUKESH STOPS LOSING RUN IN GAME 7 DRAW' },
      { icon: 'bolt', text: 'ANCIENT MOUNTAIN RANGE FOUND BURIED IN OLD ROCK' },
      { icon: 'chip', text: 'UK PARLIAMENT BANS SMART GLASSES OVER PRIVACY' },
      { icon: 'star', text: '3 DEC: INTERNATIONAL DAY OF PERSONS WITH DISABILITIES' },
    ],
  },
];

// ---- one regional block ----------------------------------------------------
const COL_W = 320;
const COL_X = [16, 352, 688];
const ROW_Y = [272, 508, 744];
const BLOCK_H = 228;

function drawBlock(col: number, row: number, b: Block): void {
  const x = COL_X[col];
  const y = ROW_Y[row];
  // header bar
  rect(x, y, COL_W, 30, b.color);
  drawText(x + 10, y + 8, 2, WHITE, b.title);
  // body
  rect(x, y + 30, COL_W, BLOCK_H - 30, WHITE);
  rect(x, y + 30, COL_W, 2, b.color);
  let sy = y + 38;
  for (const s of b.stories) {
    // icon box
    rect(x + 8, sy, 28, 28, LIGHT);
    rect(x + 8, sy, 28, 2, b.color);
    icon(s.icon, x + 8, sy, b.color);
    // text: up to 3 lines at scale 2 across the remaining width
    const lines = wrap(s.text, 2, COL_W - 8 - 28 - 8 - 10);
    if (lines.length > 3) console.error(`story wraps to ${lines.length} lines: ${s.text}`);
    for (let i = 0; i < Math.min(lines.length, 3); i++) {
      drawText(x + 44, sy + i * 15, 2, INK, lines[i]);
    }
    sy += 48;
  }
  // thin frame
  rect(x, y, COL_W, 2, b.color);
  rect(x, y + BLOCK_H - 2, COL_W, 2, b.color);
  rect(x, y, 2, BLOCK_H, b.color);
  rect(x + COL_W - 2, y, 2, BLOCK_H, b.color);
}

// ---- masthead ---------------------------------------------------------------
function drawMasthead(): void {
  rect(0, 0, W, 104, NAVY);
  drawTextCentred(W / 2, 12, 3, GOLD, 'THE WORLD IN ONE PAGE');
  drawTextCentred(W / 2, 46, 4, WHITE, 'THURSDAY 3 DECEMBER 2026');
  hline(16, W - 16, 94, GOLD);
  hline(16, W - 16, 97, GOLD);
}

// ---- lead story: Russian strikes on Ukraine ---------------------------------
function drawLead(): void {
  const y = 112;
  rect(16, y, W - 32, 148, WHITE);
  rect(16, y, W - 32, 3, RED);
  rect(16, y + 145, W - 32, 3, RED);
  rect(16, y, 3, 148, RED);
  rect(W - 19, y, 3, 148, RED);
  drawText(32, y + 14, 2, RED, 'LEAD STORY - UKRAINE');
  const head = wrap('RUSSIAN STRIKES KILL AT LEAST 24 ACROSS UKRAINE', 3, 740);
  for (let i = 0; i < head.length; i++) drawText(32, y + 40 + i * 22, 3, INK, head[i]);
  drawText(32, y + 96, 2, INK, 'GERMAN EMBASSY IN KYIV DAMAGED; 10 DEAD IN KYIV AREA');
  drawText(32, y + 116, 2, GREY, "ZELENSKY: 'DELIBERATE, BRAZEN AND VILE TERROR'");
  // pictogram panel: blast burst over a damaged building, right side
  const px0 = 812;
  const py0 = y + 12;
  rect(px0, py0, 176, 124, LIGHT);
  star(px0 + 88, py0 + 46, 44, 18, 8, RED);
  circle(px0 + 88, py0 + 46, 12, GOLD, true);
  rect(px0 + 48, py0 + 78, 80, 46, NAVY2);
  poly([[px0 + 42, py0 + 80], [px0 + 88, py0 + 62], [px0 + 134, py0 + 80]], NAVY2);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) rect(px0 + 56 + k * 18, py0 + 88 + r * 11, 8, 6, GOLD);
  line(px0 + 60, py0 + 78, px0 + 74, py0 + 100, RED);
  line(px0 + 74, py0 + 100, px0 + 66, py0 + 118, RED);
}

// ---- footer -----------------------------------------------------------------
function drawFooter(): void {
  const y = 980;
  rect(0, y, W, 44, NAVY);
  drawTextCentred(W / 2, y + 8, 2, WHITE, 'SOURCES: BBC, REUTERS, AFP, AL JAZEERA, AP, FT');
  drawTextCentred(W / 2, y + 26, 2, GOLD, 'ONE DAY, ONE PAGE - THURSDAY 3 DECEMBER 2026');
}

// ---- assemble + write ---------------------------------------------------------
function main(): void {
  fill(PAPER);
  drawMasthead();
  drawLead();
  for (let i = 0; i < BLOCKS.length; i++) {
    drawBlock(i % 3, Math.floor(i / 3), BLOCKS[i]);
  }
  drawFooter();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  const png = encodePNG();
  writeFileSync(join(outDir, 'entry.png'), png);
  const kb = (png.length / 1024).toFixed(1);
  console.log(`wrote entry.png: ${W}x${H}, ${png.length} bytes (${kb} KiB)`);
  if (png.length > 1048576) console.error('picture cap: entry.png is over 1 MiB');
}

main();
