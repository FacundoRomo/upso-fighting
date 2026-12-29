import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const PORTRAITS_DIR = path.join(ROOT, 'public', 'assets', 'portraits');
const SPRITES_DIR = path.join(ROOT, 'public', 'assets', 'sprites');
const RAW_DIR = path.join(ROOT, 'assets-raw');
const BASE_SPRITE = path.join(SPRITES_DIR, 'facundo.png');

const FRAME_SIZE = 256;
const FOOT_Y = 246;
const ALL_FIGHTERS = ['facundo', 'franco', 'franquito', 'chane', 'eze'];

function clamp(v, lo = 0, hi = 255) {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function isOutline(r, g, b) {
  return r < 34 && g < 30 && b < 40;
}

/**
 * Broad detector for Facundo's tan/brown/bronze DC chest emblem.
 */
function isBrownEmblemPixel(r, g, b) {
  return (r - b > 10 && r > 42 && b < 148 && r >= g - 3) || (r > 76 && g > 58 && b < 126 && r - b > 12);
}

/**
 * Analytical SVG silhouette paths (normalized 0..1000 matching portrait dimensions).
 * Traced tightly along each portrait's real hair, ear, rounded jaw, tapered neck & Franco's beard!
 * Zero flood-fill chewing!
 */
const HEAD_CONTOURS = {
  // EZE: clean wavy brown hair, left ear, full neat bearded jaw + smooth neck (excludes thermos & green bg!)
  eze: {
    flipX: false,
    targetHeight: 54,
    headDrop: 10,
    despill: 'green',
    svgPath:
      'M 525,70 C 445,68 360,96 312,155 C 272,204 256,260 264,316 ' +
      'C 238,312 224,352 246,422 C 260,468 282,492 316,492 ' +
      'C 322,550 326,608 320,664 C 318,700 356,742 424,768 ' +
      'C 476,784 522,786 558,766 C 594,740 622,702 642,658 ' +
      'C 686,620 714,552 722,472 C 734,394 748,318 766,260 ' +
      'C 778,210 742,146 688,108 C 636,78 580,70 525,70 Z',
    crop: { left: 215, top: 58, width: 565, height: 740 },
    neckShiftX: 0,
  },

  // FRANCO: flipped so he faces RIGHT! Clean rounded buzz-cut dome + ear + HUGE shaggy beard down chest!
  franco: {
    flipX: true,
    targetHeight: 78,
    headDrop: 28,
    despill: 'orange',
    svgPath:
      'M 490,62 C 392,66 318,128 296,238 C 288,288 286,348 286,408 ' +
      'C 262,482 252,580 268,690 C 286,786 332,870 398,912 ' +
      'C 452,934 510,926 554,884 C 618,832 668,744 686,646 ' +
      'C 700,564 698,488 688,448 C 722,442 746,396 742,340 ' +
      'C 736,300 712,286 694,296 C 684,180 620,90 538,68 C 520,64 504,62 490,62 Z',
    crop: { left: 244, top: 52, width: 512, height: 890 },
    neckShiftX: 2,
  },

  // FRANQUITO: short textured brown hair, rounded laughing jaw + warm tapered neck!
  franquito: {
    flipX: false,
    targetHeight: 54,
    headDrop: 10,
    despill: 'none',
    svgPath:
      'M 488,62 C 386,64 294,126 258,220 C 242,272 246,326 266,374 ' +
      'C 226,374 218,432 254,498 C 272,534 298,548 326,544 ' +
      'C 332,606 346,668 386,716 C 424,760 486,776 544,756 ' +
      'C 608,732 658,684 688,620 C 718,554 732,482 736,416 ' +
      'C 754,332 764,254 748,188 C 716,106 610,64 488,62 Z',
    crop: { left: 210, top: 52, width: 556, height: 730 },
    neckShiftX: 1,
  },

  // CHAÑE: sharp styled jet-black hair, crisp fade, focused jawline + tapered warm neck!
  chane: {
    flipX: false,
    targetHeight: 54,
    headDrop: 10,
    despill: 'cyan',
    svgPath:
      'M 518,48 C 414,52 320,104 276,184 C 254,238 248,298 258,360 ' +
      'C 228,354 220,408 248,476 C 266,518 292,532 322,526 ' +
      'C 336,594 366,666 420,702 C 470,730 532,732 588,708 ' +
      'C 644,682 686,626 704,554 C 722,472 728,390 732,312 ' +
      'C 756,220 752,140 698,88 C 646,54 584,46 518,48 Z',
    crop: { left: 214, top: 38, width: 548, height: 706 },
    neckShiftX: 1,
  },
};

/**
 * Extract head using exact smooth analytical SVG mask + outer-rim despill + crisp #12091d outline.
 */
async function extractCleanHead(id) {
  const cfg = HEAD_CONTOURS[id];
  const inputPath = path.join(PORTRAITS_DIR, `${id}.png`);
  const meta = await sharp(inputPath).metadata();
  const w = meta.width;
  const h = meta.height;

  // Scale normalized 0..1000 SVG mask to actual portrait dimensions
  const maskSvg = Buffer.from(
    `<svg width="${w}" height="${h}" viewBox="0 0 1000 1000" xmlns="http://www.w3.org/2000/svg">` +
      `<path d="${cfg.svgPath}" fill="#ffffff"/>` +
    `</svg>`
  );

  // Composite portrait through alpha mask using dest-in
  const maskedBuf = await sharp(inputPath)
    .ensureAlpha()
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .png()
    .toBuffer();

  // Compute safe pixel crop inside portrait bounds
  const left = Math.round((cfg.crop.left / 1000) * w);
  const top = Math.round((cfg.crop.top / 1000) * h);
  const width = Math.min(w - left, Math.round((cfg.crop.width / 1000) * w));
  const height = Math.min(h - top, Math.round((cfg.crop.height / 1000) * h));

  let pipe = sharp(maskedBuf).extract({ left, top, width, height });
  if (cfg.flipX) pipe = pipe.flop();

  const targetH = cfg.targetHeight;
  const targetW = Math.max(1, Math.round((width / height) * targetH));

  const { data: rData, info: rInfo } = await pipe
    .resize(targetW, targetH, { kernel: sharp.kernel.nearest })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rw = rInfo.width;
  const rh = rInfo.height;

  // Outer-rim despill: remove portrait background glow bleed (green on Eze, orange on Franco, cyan on Chañe)
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const p = y * rw + x;
      const i = p * 4;
      if (rData[i + 3] < 128) continue;
      // Check if within 3px of transparent border
      let edge = false;
      for (let dy = -3; dy <= 3 && !edge; dy++) {
        for (let dx = -3; dx <= 3 && !edge; dx++) {
          const ny = y + dy;
          const nx = x + dx;
          if (ny < 0 || ny >= rh || nx < 0 || nx >= rw || rData[(ny * rw + nx) * 4 + 3] < 128) {
            edge = true;
          }
        }
      }
      if (!edge) continue;

      const r = rData[i], g = rData[i + 1], b = rData[i + 2];
      if (cfg.despill === 'green' && g > r + 8 && g > b + 6) {
        // Neutralize bright lime/emerald rim glow into dark brown hair shadow
        const dark = Math.round(Math.min(48, (r + b) * 0.45));
        rData[i] = clamp(dark + 10);
        rData[i + 1] = clamp(dark + 4);
        rData[i + 2] = clamp(dark);
      } else if (cfg.despill === 'orange' && r > g + 34 && b < 90) {
        rData[i] = clamp(g + 16);
        rData[i + 1] = clamp(g + 6);
        rData[i + 2] = clamp(b + 8);
      } else if (cfg.despill === 'cyan' && b > r + 20 && b > g + 8) {
        const dark = Math.round(Math.min(42, (r + g) * 0.4));
        rData[i] = clamp(dark);
        rData[i + 1] = clamp(dark + 2);
        rData[i + 2] = clamp(dark + 8);
      }
    }
  }

  // Wrap in crisp 2px #12091d arcade outline matching Facundo's sprite outlines
  const pad = 2;
  const ow = rw + pad * 2;
  const oh = rh + pad * 2;
  const out = Buffer.alloc(ow * oh * 4);

  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const si = (y * rw + x) * 4;
      if (rData[si + 3] >= 128) {
        const di = ((y + pad) * ow + (x + pad)) * 4;
        out[di] = rData[si]; out[di + 1] = rData[si + 1]; out[di + 2] = rData[si + 2]; out[di + 3] = 255;
      }
    }
  }

  const outlineMarks = [];
  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const di = (y * ow + x) * 4;
      if (out[di + 3] > 0) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) {
        for (let dx = -1; dx <= 1 && !near; dx++) {
          const ny = y + dy, nx = x + dx;
          if (ny >= 0 && ny < oh && nx >= 0 && nx < ow && out[(ny * ow + nx) * 4 + 3] === 255) {
            near = true;
          }
        }
      }
      if (near) outlineMarks.push(di);
    }
  }
  for (const di of outlineMarks) {
    out[di] = 18; out[di + 1] = 9; out[di + 2] = 29; out[di + 3] = 255;
  }

  await sharp(out, { raw: { width: ow, height: oh, channels: 4 } })
    .png()
    .toFile(path.join(RAW_DIR, `head-${id}.png`));

  console.log(`[HEAD] ${id}: masked ${width}x${height} -> ${ow}x${oh}`);
  return { buffer: out, width: ow, height: oh, cfg };
}

/**
 * Per-frame head anchor coordinates measured directly on Facundo's 256x256 normalized frames.
 */
const FRAME_ANCHORS = [
  { cx: 132, neckY: 98,  waistY: 162, eraseMinX: 96, eraseMaxX: 168, eraseMaxY: 99,  tilt: 0 },   // 0: idle
  { cx: 134, neckY: 96,  waistY: 161, eraseMinX: 96, eraseMaxX: 170, eraseMaxY: 97,  tilt: 0 },   // 1: walk
  { cx: 135, neckY: 99,  waistY: 163, eraseMinX: 96, eraseMaxX: 172, eraseMaxY: 100, tilt: 3 },   // 2: punch
  { cx: 97,  neckY: 97,  waistY: 159, eraseMinX: 62, eraseMaxX: 136, eraseMaxY: 98,  tilt: 3 },   // 3: kick/special
  { cx: 135, neckY: 98,  waistY: 160, eraseMinX: 98, eraseMaxX: 172, eraseMaxY: 99,  tilt: 0 },   // 4: jump
  { cx: 108, neckY: 102, waistY: 164, eraseMinX: 64, eraseMaxX: 146, eraseMaxY: 103, tilt: -14 }, // 5: hit
];

// ---------------------------------------------------------------------------
// SIGNATURE OUTFIT & PROP SVG OVERLAYS
// ---------------------------------------------------------------------------

function buildPonchoSvg(cx, neckY, poseIdx) {
  const shiftX = poseIdx === 2 ? -6 : poseIdx === 3 ? 2 : poseIdx === 5 ? 6 : 0;
  const px = cx + shiftX;
  const topY = neckY - 2;
  const shoulderW = poseIdx === 3 ? 35 : 40;
  const hemW = poseIdx === 2 ? 48 : poseIdx === 4 ? 44 : 50;
  const sideY = topY + 52;
  const tipY = topY + (poseIdx === 4 ? 66 : 76);
  const rot = poseIdx === 5 ? -10 : poseIdx === 2 ? 8 : poseIdx === 3 ? -6 : 0;
  const clipId = `poncho-clip-${poseIdx}`;
  const poly = `${px - shoulderW},${topY + 6} ${px + shoulderW},${topY + 6} ${px + hemW},${sideY} ${px},${tipY} ${px - hemW},${sideY}`;

  const fringes = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const fx = px - hemW + t * hemW;
    const fy = sideY + t * (tipY - sideY);
    fringes.push(`<line x1="${fx.toFixed(1)}" y1="${fy.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${(fy + 8).toFixed(1)}" stroke="${i % 2 === 0 ? '#f5e6c8' : '#b83239'}" stroke-width="2.5"/>`);
  }
  for (let i = 1; i <= 5; i++) {
    const t = i / 5;
    const fx = px + t * hemW;
    const fy = tipY - t * (tipY - sideY);
    fringes.push(`<line x1="${fx.toFixed(1)}" y1="${fy.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${(fy + 8).toFixed(1)}" stroke="${i % 2 === 0 ? '#f5e6c8' : '#b83239'}" stroke-width="2.5"/>`);
  }

  const diamonds = [];
  for (let i = -3; i <= 3; i++) {
    const dx = px + i * 11;
    const dy = topY + 26;
    diamonds.push(`<polygon points="${dx},${dy - 4} ${dx + 4},${dy} ${dx},${dy + 4} ${dx - 4},${dy}" fill="#f5e6c8"/>`);
    const dy2 = topY + 46;
    diamonds.push(`<polygon points="${dx},${dy2 - 3.5} ${dx + 3.5},${dy2} ${dx},${dy2 + 3.5} ${dx - 3.5},${dy2}" fill="#60c5f1"/>`);
  }

  return `
    <g transform="rotate(${rot} ${px} ${topY + 25})">
      <defs><clipPath id="${clipId}"><polygon points="${poly}" /></clipPath></defs>
      <polygon points="${poly}" fill="#8c242b" stroke="#12091d" stroke-width="3.5" stroke-linejoin="round"/>
      <g clip-path="url(#${clipId})">
        <rect x="${px - 22}" y="${topY}" width="10" height="92" fill="#6d181e" opacity="0.55"/>
        <rect x="${px + 12}" y="${topY}" width="10" height="92" fill="#6d181e" opacity="0.55"/>
        <rect x="${px - 5}" y="${topY}" width="10" height="92" fill="#a8323a" opacity="0.35"/>
        <rect x="${px - 60}" y="${topY + 18}" width="120" height="16" fill="#2b1218"/>
        <rect x="${px - 60}" y="${topY + 16}" width="120" height="3" fill="#60c5f1"/>
        <rect x="${px - 60}" y="${topY + 34}" width="120" height="3" fill="#60c5f1"/>
        ${diamonds.join('')}
        <rect x="${px - 60}" y="${topY + 42}" width="120" height="8" fill="#1e0d12"/>
        <rect x="${px - 60}" y="${topY + 40}" width="120" height="2" fill="#f5e6c8"/>
        <rect x="${px - 60}" y="${topY + 50}" width="120" height="2" fill="#f5e6c8"/>
        <polygon points="${px - 16},${topY + 4} ${px + 16},${topY + 4} ${px},${topY + 20}" fill="#1b1426" stroke="#f5e6c8" stroke-width="2"/>
        <polygon points="${px - shoulderW},${topY + 6} ${px - hemW},${sideY} ${px - hemW + 14},${sideY}" fill="#4d1015" opacity="0.45"/>
      </g>
      <polygon points="${poly}" fill="none" stroke="#12091d" stroke-width="3.5" stroke-linejoin="round"/>
      ${fringes.join('')}
    </g>
  `;
}

function buildCapacitorSvg(x, y, rot = -18, spark = false) {
  return `
    <g transform="translate(${x} ${y}) rotate(${rot})">
      <line x1="-4" y1="10" x2="-4" y2="21" stroke="#cbd5e1" stroke-width="2.5"/>
      <line x1="4" y1="10" x2="4" y2="21" stroke="#cbd5e1" stroke-width="2.5"/>
      <rect x="-9" y="-11" width="18" height="22" rx="2" fill="#1d4ed8" stroke="#090612" stroke-width="2.5"/>
      <rect x="2" y="-10" width="5" height="20" fill="#e2e8f0"/>
      <rect x="3.5" y="-6" width="2" height="2" fill="#0f172a"/>
      <rect x="3.5" y="1" width="2" height="2" fill="#0f172a"/>
      <rect x="-8" y="-13" width="16" height="4" fill="#cbd5e1" stroke="#090612" stroke-width="2"/>
      ${spark ? '<circle cx="0" cy="-17" r="4" fill="#ffd166"/><circle cx="5" cy="-15" r="2.5" fill="#38e8ff"/>' : ''}
    </g>
  `;
}

function buildMacbookSvg(x, y, rot = -12, scale = 1.0) {
  return `
    <g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})">
      <rect x="-18" y="-28" width="38" height="26" rx="2" fill="#e2e8f0" stroke="#0b0f1c" stroke-width="3"/>
      <rect x="-15" y="-25" width="32" height="20" fill="#0f172a"/>
      <rect x="-13" y="-23" width="28" height="16" fill="#38bdf8"/>
      <circle cx="1" cy="-15" r="4" fill="#ffffff"/>
      <polygon points="-22,0 22,0 26,6 -26,6" fill="#cbd5e1" stroke="#0b0f1c" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="-14" y="1" width="28" height="2.5" fill="#475569"/>
    </g>
  `;
}

function buildMateSvg(x, y, scale = 1.0) {
  return `
    <g transform="translate(${x} ${y}) scale(${scale})">
      <line x1="2" y1="-2" x2="11" y2="-20" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>
      <line x1="2" y1="-2" x2="11" y2="-20" stroke="#e2e8f0" stroke-width="2.5" stroke-linecap="round"/>
      <ellipse cx="0" cy="-2" rx="10" ry="3.5" fill="#65a30d" stroke="#14280a" stroke-width="2"/>
      <rect x="-11" y="-1" width="22" height="5" rx="2" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
      <path d="M-10,4 C-14,12 -13,22 0,23 C13,22 14,12 10,4 Z" fill="#166534" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M-5,8 C-7,12 -6,16 -3,18" fill="none" stroke="#4ade80" stroke-width="2" stroke-linecap="round"/>
    </g>
  `;
}

function buildThermosSvg(x, y) {
  return `
    <g transform="translate(${x} ${y})">
      <rect x="-11" y="-12" width="5" height="22" rx="1" fill="#0f172a" stroke="#090612" stroke-width="1.5"/>
      <rect x="-7" y="-18" width="16" height="36" rx="2" fill="#1e293b" stroke="#090612" stroke-width="2.5"/>
      <rect x="-5" y="-12" width="12" height="5" fill="#cbd5e1"/>
      <rect x="-4" y="-23" width="10" height="6" rx="1" fill="#334155" stroke="#090612" stroke-width="2"/>
      <rect x="-3" y="-20" width="8" height="2" fill="#fbbf24"/>
    </g>
  `;
}

function styleBodyFrame(srcFrame, fighterId, poseIdx, anchor) {
  const buf = Buffer.from(srcFrame);
  const w = FRAME_SIZE;
  const h = FRAME_SIZE;
  const waistY = anchor.waistY;
  const ankleY = poseIdx === 4 ? 204 : 226;

  // Measure actual top pixel inside head zone and erase Facundo's original head cleanly
  let dynMinY = h;
  for (let y = 30; y < 120; y++) {
    for (let x = anchor.eraseMinX; x <= anchor.eraseMaxX; x++) {
      if (buf[(y * w + x) * 4 + 3] > 128 && y < dynMinY) dynMinY = y;
    }
  }
  const eraseTop = Math.max(0, dynMinY - 4);
  for (let y = eraseTop; y <= anchor.eraseMaxY; y++) {
    for (let x = anchor.eraseMinX; x <= anchor.eraseMaxX; x++) {
      const i = (y * w + x) * 4;
      if (buf[i + 3] === 0) continue;
      if (poseIdx === 2 && x > 158 && y > 86) continue;
      if (poseIdx === 4 && x > 160 && y > 88) continue;
      buf[i + 3] = 0;
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (buf[i + 3] < 128) continue;
      const r = buf[i], g = buf[i + 1], b = buf[i + 2];
      if (isOutline(r, g, b)) continue;

      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const shade = Math.max(0.45, Math.min(1.55, lum / 0.24));

      // Exclude center chest DC emblem oval strictly from fist skin protection!
      const inPureEmblem =
        x > anchor.cx - 26 &&
        x < anchor.cx + 22 &&
        y > anchor.neckY + 12 &&
        y < waistY - 12 &&
        !(poseIdx === 0 && (x > 136 || x < 118)) &&
        !(poseIdx === 1 && (x > 138 || x < 120)) &&
        !(poseIdx === 3 && x > 118);

      const isFist =
        !inPureEmblem &&
        ((r > 154 && g > 104 && b > 62 && r > g + 14 && r - b > 34) ||
          (fighterId === 'franquito' && (poseIdx === 2 || poseIdx === 5) && x > 156 && r > 120 && r > g + 8));
      if (isFist) continue;

      const inTorsoBand = y >= anchor.neckY - 4 && y < waistY && x > anchor.cx - 52 && x < anchor.cx + 52;

      if (fighterId === 'franco') {
        if (inTorsoBand && isBrownEmblemPixel(r, g, b)) {
          const base = clamp(50 * Math.min(1.2, shade * 0.72));
          buf[i] = base; buf[i + 1] = base + 2; buf[i + 2] = base + 7;
        } else if (y < waistY) {
          buf[i] = clamp(r * 1.08 + 5); buf[i + 1] = clamp(g * 1.08 + 5); buf[i + 2] = clamp(b * 1.1 + 7);
        }
      } else if (fighterId === 'franquito') {
        if (y >= anchor.neckY - 6 && y < waistY) {
          if (inTorsoBand && isBrownEmblemPixel(r, g, b)) {
            buf[i] = clamp(72 * Math.min(1.15, shade * 0.72));
            buf[i + 1] = clamp(104 * Math.min(1.15, shade * 0.72));
            buf[i + 2] = clamp(152 * Math.min(1.15, shade * 0.72));
          } else {
            buf[i] = clamp(78 * shade); buf[i + 1] = clamp(114 * shade); buf[i + 2] = clamp(164 * shade);
          }
        } else if (y >= waistY && y < ankleY) {
          // Light blue denim jeans cleanly starting below poncho waist hem!
          buf[i] = clamp(116 * shade); buf[i + 1] = clamp(158 * shade); buf[i + 2] = clamp(206 * shade);
        } else if (y >= ankleY && lum > 0.09 && lum < 0.65) {
          buf[i] = clamp(36 * shade); buf[i + 1] = clamp(50 * shade); buf[i + 2] = clamp(92 * shade);
        }
      } else if (fighterId === 'chane') {
        if (inTorsoBand && isBrownEmblemPixel(r, g, b)) {
          const base = clamp(26 * Math.min(1.1, shade * 0.62));
          buf[i] = base; buf[i + 1] = base + 2; buf[i + 2] = base + 8;
        } else if (y < ankleY) {
          buf[i] = clamp(r * 0.78); buf[i + 1] = clamp(g * 0.80); buf[i + 2] = clamp(b * 0.92 + 4);
        } else if (y >= ankleY && lum > 0.14) {
          buf[i] = clamp(r * 1.48 + 30); buf[i + 1] = clamp(g * 1.50 + 32); buf[i + 2] = clamp(b * 1.58 + 36);
        }
      } else if (fighterId === 'eze') {
        if (y >= anchor.neckY - 6 && y < waistY) {
          // Convert forearms on outer sides into warm peach bare arms (short-sleeve t-shirt look!)
          const isOuterArm =
            (poseIdx === 2 && x > anchor.cx + 30 && y < waistY - 18) ||
            (poseIdx === 5 && x > anchor.cx + 34 && y < waistY - 12);
          if (isOuterArm) {
            buf[i] = clamp(216 * Math.min(1.12, shade * 0.86));
            buf[i + 1] = clamp(160 * Math.min(1.12, shade * 0.86));
            buf[i + 2] = clamp(122 * Math.min(1.12, shade * 0.86));
          } else if (inTorsoBand && isBrownEmblemPixel(r, g, b)) {
            const base = clamp(25 * Math.min(1.1, shade * 0.6));
            buf[i] = base; buf[i + 1] = base + 1; buf[i + 2] = base + 5;
          } else {
            // Jet-black short-sleeve t-shirt — ZERO blue bleed!
            buf[i] = clamp(r * 0.76); buf[i + 1] = clamp(g * 0.78); buf[i + 2] = clamp(b * 0.84);
          }
        } else if (y >= waistY && y < ankleY) {
          // Clean medium-blue denim jeans strictly BELOW waistY!
          buf[i] = clamp(72 * shade); buf[i + 1] = clamp(114 * shade); buf[i + 2] = clamp(172 * shade);
        }
      }
    }
  }

  const overlays = [];
  const chestX = anchor.cx + (poseIdx === 2 ? -6 : poseIdx === 3 ? 2 : 0);
  const chestY = anchor.neckY + 28;

  if (fighterId === 'franco') {
    // Crisp metallic silver zipper visible right below Franco's flowing beard
    overlays.push(
      `<line x1="${chestX}" y1="${anchor.neckY + 14}" x2="${chestX}" y2="${waistY - 3}" stroke="#cbd5e1" stroke-width="3.5"/>`
    );
    overlays.push(
      `<line x1="${chestX + 2}" y1="${anchor.neckY + 14}" x2="${chestX + 2}" y2="${waistY - 3}" stroke="#0f172a" stroke-width="1"/>`
    );
  } else if (fighterId === 'franquito') {
    overlays.push(buildPonchoSvg(anchor.cx, anchor.neckY, poseIdx));
    // Blue electrolytic capacitor held ready on idle, walk, special & jump!
    if (poseIdx === 0) overlays.push(buildCapacitorSvg(176, 108, -14, true));
    else if (poseIdx === 1) overlays.push(buildCapacitorSvg(180, 108, -8, true));
    else if (poseIdx === 3) overlays.push(buildCapacitorSvg(148, 86, 18, true));
    else if (poseIdx === 4) overlays.push(buildCapacitorSvg(182, 100, -18, true));
  } else if (fighterId === 'chane') {
    // White drawstrings + sleek integrated Converse hoop emblem
    overlays.push(`<line x1="${chestX - 6}" y1="${anchor.neckY + 4}" x2="${chestX - 6}" y2="${anchor.neckY + 18}" stroke="#e2e8f0" stroke-width="2"/>`);
    overlays.push(`<line x1="${chestX + 6}" y1="${anchor.neckY + 4}" x2="${chestX + 6}" y2="${anchor.neckY + 16}" stroke="#e2e8f0" stroke-width="2"/>`);
    const lx = chestX - 10;
    const ly = chestY - 6;
    overlays.push(`<rect x="${lx}" y="${ly}" width="20" height="20" rx="2" fill="#cbd5e1" stroke="#0b0f1c" stroke-width="2"/>`);
    overlays.push(`<rect x="${lx + 2}" y="${ly + 2}" width="16" height="8" fill="#38bdf8"/>`);
    overlays.push(`<polygon points="${lx + 11},${ly + 4} ${lx + 18},${ly + 10} ${lx + 11},${ly + 16} ${lx + 8},${ly + 16} ${lx + 14},${ly + 10} ${lx + 8},${ly + 4}" fill="#0f172a"/>`);
    overlays.push(`<circle cx="${lx + 6}" cy="${ly + 10}" r="2.4" fill="#0f172a"/>`);
    // Silver open MacBook held in Chañe's hands across ALL combat poses!
    if (poseIdx === 0) overlays.push(buildMacbookSvg(178, 122, -8, 0.92));
    else if (poseIdx === 1) overlays.push(buildMacbookSvg(182, 122, -6, 0.92));
    else if (poseIdx === 2) overlays.push(buildMacbookSvg(216, 118, 12, 1.0));
    else if (poseIdx === 3) overlays.push(buildMacbookSvg(156, 86, -18, 1.08));
    else if (poseIdx === 4) overlays.push(buildMacbookSvg(182, 92, -16, 0.96));
  } else if (fighterId === 'eze') {
    // Clean dark waist belt with metallic buckle right at waistY
    const bw = poseIdx === 3 ? 52 : 58;
    const bx = anchor.cx - Math.round(bw / 2) + (poseIdx === 2 ? -6 : poseIdx === 5 ? 6 : -6);
    overlays.push(`<rect x="${bx}" y="${waistY - 3}" width="${bw}" height="6" fill="#18181b" stroke="#090612" stroke-width="1.5"/>`);
    overlays.push(`<rect x="${bx + Math.round(bw * 0.45)}" y="${waistY - 3}" width="10" height="6" fill="#94a3b8" stroke="#090612" stroke-width="1"/>`);
    // Warm shaded neck connector tucked smoothly right inside the crew-neck collar!
    overlays.push(`<rect x="${anchor.cx - 8}" y="${anchor.neckY - 8}" width="16" height="14" rx="4" fill="#c98e6e"/>`);
    // Green mate gourd with bombilla + black Contigo thermos!
    if (poseIdx === 0) {
      overlays.push(buildThermosSvg(86, 126));
      overlays.push(buildMateSvg(176, 108, 0.92));
    } else if (poseIdx === 1) {
      overlays.push(buildThermosSvg(88, 126));
      overlays.push(buildMateSvg(180, 108, 0.92));
    } else if (poseIdx === 3) {
      overlays.push(buildMateSvg(146, 88, 1.05));
    } else if (poseIdx === 4) {
      overlays.push(buildThermosSvg(90, 114));
    } else if (poseIdx === 5) {
      overlays.push(buildThermosSvg(72, 120));
    }
  }

  return { buf, overlays };
}

async function buildFighterStrip(fighterId, baseStripBuf, head, styleOpts) {
  const frameComps = [];

  for (let i = 0; i < 6; i++) {
    const anchor = FRAME_ANCHORS[i];
    const { data: rawFrame } = await sharp(baseStripBuf)
      .extract({ left: i * FRAME_SIZE, top: 0, width: FRAME_SIZE, height: FRAME_SIZE })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { buf, overlays } = styleBodyFrame(rawFrame, fighterId, i, anchor);

    let framePng = await sharp(buf, {
      raw: { width: FRAME_SIZE, height: FRAME_SIZE, channels: 4 },
    })
      .png()
      .toBuffer();

    if (overlays.length > 0) {
      const svg = Buffer.from(
        `<svg width="${FRAME_SIZE}" height="${FRAME_SIZE}" xmlns="http://www.w3.org/2000/svg">${overlays.join('')}</svg>`
      );
      framePng = await sharp(framePng).composite([{ input: svg, left: 0, top: 0 }]).png().toBuffer();
    }

    const bodyW = Math.round(FRAME_SIZE * styleOpts.scaleX);
    const bodyH = Math.round(FRAME_SIZE * styleOpts.scaleY);
    const resizedBody = await sharp(framePng)
      .resize(bodyW, bodyH, { kernel: sharp.kernel.nearest })
      .png()
      .toBuffer();

    const bodyLeft = Math.round((FRAME_SIZE - bodyW) / 2);
    const footAnchor = i === 4 ? FOOT_Y - 14 : FOOT_Y;
    const origFootDist = i === 4 ? 14 : 10;
    const bodyTop = Math.round(footAnchor - (FRAME_SIZE - origFootDist) * styleOpts.scaleY);

    const hcx = bodyLeft + Math.round(anchor.cx * styleOpts.scaleX);
    const hNeckY = bodyTop + Math.round(anchor.neckY * styleOpts.scaleY);

    let headPng = await sharp(head.buffer, {
      raw: { width: head.width, height: head.height, channels: 4 },
    })
      .png()
      .toBuffer();

    let hw = head.width;
    let hh = head.height;
    if (anchor.tilt !== 0) {
      const rot = await sharp(headPng)
        .rotate(anchor.tilt, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer({ resolveWithObject: true });
      headPng = rot.data;
      hw = rot.info.width;
      hh = rot.info.height;
    }

    const headDrop = head.cfg.headDrop ?? 10;
    const hx = Math.max(0, Math.min(FRAME_SIZE - hw, Math.round(hcx - hw / 2 + (head.cfg.neckShiftX || 0))));
    const hy = Math.max(0, Math.min(FRAME_SIZE - hh, Math.round(hNeckY - hh + headDrop)));

    const bodyCrop = {
      left: Math.max(0, -bodyLeft),
      top: Math.max(0, -bodyTop),
      width: Math.min(bodyW - Math.max(0, -bodyLeft), FRAME_SIZE - Math.max(0, bodyLeft)),
      height: Math.min(bodyH - Math.max(0, -bodyTop), FRAME_SIZE - Math.max(0, bodyTop)),
    };
    const safeBody = await sharp(resizedBody).extract(bodyCrop).png().toBuffer();

    const finalFrame = await sharp({
      create: {
        width: FRAME_SIZE,
        height: FRAME_SIZE,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([
        { input: safeBody, left: Math.max(0, bodyLeft), top: Math.max(0, bodyTop) },
        { input: headPng, left: hx, top: hy },
      ])
      .png()
      .toBuffer();

    frameComps.push({ input: finalFrame, left: i * FRAME_SIZE, top: 0 });
  }

  const outPath = path.join(SPRITES_DIR, `${fighterId}.png`);
  await sharp({
    create: {
      width: FRAME_SIZE * 6,
      height: FRAME_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(frameComps)
    .png()
    .toFile(outPath);

  console.log(`[OK] Clean personalized sprite strip -> ${outPath}`);
}

async function buildVerifySheets() {
  // 1. 5x6 full contact sheet
  const fw = 128, fh = 128, cw = fw * 6, ch = fh * ALL_FIGHTERS.length;
  const bgBuf = Buffer.alloc(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const dark = ((Math.floor(x / 16) + Math.floor(y / 16)) & 1) === 0;
      const v = dark ? 30 : 46;
      const i = (y * cw + x) * 4;
      bgBuf[i] = v; bgBuf[i + 1] = v; bgBuf[i + 2] = v + 14; bgBuf[i + 3] = 255;
    }
  }
  const comps = [];
  const lines = [];
  for (let r = 0; r < ALL_FIGHTERS.length; r++) {
    const id = ALL_FIGHTERS[r];
    const resized = await sharp(path.join(SPRITES_DIR, `${id}.png`))
      .resize(cw, fh, { kernel: sharp.kernel.nearest })
      .png()
      .toBuffer();
    comps.push({ input: resized, left: 0, top: r * fh });
    if (r > 0) lines.push(`<line x1="0" y1="${r * fh}" x2="${cw}" y2="${r * fh}" stroke="#38e8ff" stroke-width="1.5" opacity="0.75"/>`);
    lines.push(`<text x="8" y="${r * fh + 18}" fill="#ffd166" font-family="sans-serif" font-size="14" font-weight="bold">${id.toUpperCase()}</text>`);
  }
  for (let c = 1; c < 6; c++) {
    lines.push(`<line x1="${c * fw}" y1="0" x2="${c * fw}" y2="${ch}" stroke="#ffd166" stroke-width="1" opacity="0.45"/>`);
  }
  comps.push({ input: Buffer.from(`<svg width="${cw}" height="${ch}" xmlns="http://www.w3.org/2000/svg">${lines.join('')}</svg>`), left: 0, top: 0 });
  await sharp(bgBuf, { raw: { width: cw, height: ch, channels: 4 } }).composite(comps).png().toFile(path.join(RAW_DIR, 'verify-contact.png'));

  // 2. Full 256x256 Zoomed Close-Up Sheet (Idle + Special side by side on dark navy bg!)
  const zw = FRAME_SIZE * 2;
  const zh = FRAME_SIZE * ALL_FIGHTERS.length;
  const zComps = [];
  const zLabels = [];
  for (let r = 0; r < ALL_FIGHTERS.length; r++) {
    const id = ALL_FIGHTERS[r];
    const p = path.join(SPRITES_DIR, `${id}.png`);
    const f0 = await sharp(p).extract({ left: 0, top: 0, width: FRAME_SIZE, height: FRAME_SIZE }).png().toBuffer();
    const f3 = await sharp(p).extract({ left: FRAME_SIZE * 3, top: 0, width: FRAME_SIZE, height: FRAME_SIZE }).png().toBuffer();
    zComps.push({ input: f0, left: 0, top: r * FRAME_SIZE });
    zComps.push({ input: f3, left: FRAME_SIZE, top: r * FRAME_SIZE });
    if (r > 0) zLabels.push(`<line x1="0" y1="${r * FRAME_SIZE}" x2="${zw}" y2="${r * FRAME_SIZE}" stroke="#38e8ff" stroke-width="2" opacity="0.6"/>`);
    zLabels.push(`<text x="12" y="${r * FRAME_SIZE + 26}" fill="#ffd166" font-family="sans-serif" font-size="18" font-weight="bold">${id.toUpperCase()} — IDLE</text>`);
    zLabels.push(`<text x="${FRAME_SIZE + 12}" y="${r * FRAME_SIZE + 26}" fill="#38e8ff" font-family="sans-serif" font-size="18" font-weight="bold">${id.toUpperCase()} — SPECIAL</text>`);
  }
  zLabels.push(`<line x1="${FRAME_SIZE}" y1="0" x2="${FRAME_SIZE}" y2="${zh}" stroke="#ffd166" stroke-width="2" opacity="0.4"/>`);
  zComps.push({ input: Buffer.from(`<svg width="${zw}" height="${zh}" xmlns="http://www.w3.org/2000/svg">${zLabels.join('')}</svg>`), left: 0, top: 0 });
  await sharp({ create: { width: zw, height: zh, channels: 4, background: { r: 16, g: 10, b: 34, alpha: 255 } } })
    .composite(zComps)
    .png()
    .toFile(path.join(RAW_DIR, 'verify-zoom.png'));
  console.log('[OK] Updated verify-contact.png and verify-zoom.png');
}

async function main() {
  const baseStripBuf = await fs.readFile(BASE_SPRITE);

  const francoHead = await extractCleanHead('franco');
  await buildFighterStrip('franco', baseStripBuf, francoHead, { scaleX: 1.21, scaleY: 1.04 });

  const franquitoHead = await extractCleanHead('franquito');
  await buildFighterStrip('franquito', baseStripBuf, franquitoHead, { scaleX: 1.05, scaleY: 0.98 });

  const chaneHead = await extractCleanHead('chane');
  await buildFighterStrip('chane', baseStripBuf, chaneHead, { scaleX: 0.96, scaleY: 1.03 });

  const ezeHead = await extractCleanHead('eze');
  await buildFighterStrip('eze', baseStripBuf, ezeHead, { scaleX: 1.02, scaleY: 1.0 });

  await buildVerifySheets();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
