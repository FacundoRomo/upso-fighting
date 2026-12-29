import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, 'assets-raw');
const SPRITES_DIR = path.join(ROOT, 'public', 'assets', 'sprites');
const PORTRAITS_DIR = path.join(ROOT, 'public', 'assets', 'portraits');

const FIGHTERS = ['facundo', 'franco', 'franquito', 'chane', 'eze', 'julito', 'alfre', 'luquitas'];
const FRAME_SIZE = 256;
const TARGET_IDLE_HEIGHT = 198;
const FOOT_Y = 246;

/**
 * Determine if an RGB pixel is part of the magenta chroma-key background.
 */
function isMagentaStrict(r, g, b) {
  return r > 165 && b > 145 && g < 135 && r - g > 50 && b - g > 45;
}

function isMagentaLoose(r, g, b) {
  const maxRG = Math.max(r, b);
  const magentaScore = Math.min(r, b) - g;
  // Strong magenta or pinkish purple fringe connected to border
  return (
    (magentaScore > 32 && maxRG > 120 && g < 165) ||
    (r > 190 && b > 170 && g < 160 && Math.abs(r - b) < 85)
  );
}

/**
 * Remove magenta chroma key background using border flood-fill + global strict magenta sweep,
 * plus 1-pass edge despill so pixel outlines look crisp on dark stages.
 */
function chromaKey(data, width, height) {
  const total = width * height;
  const bg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  // Sample average corner color to also handle slightly off-#FF00FF backgrounds
  const samplePoints = [
    [2, 2],
    [width - 3, 2],
    [2, height - 3],
    [width - 3, height - 3],
    [Math.floor(width / 2), 2],
    [Math.floor(width / 2), height - 3],
  ];
  let sr = 0;
  let sg = 0;
  let sb = 0;
  for (const [sx, sy] of samplePoints) {
    const idx = (sy * width + sx) * 4;
    sr += data[idx];
    sg += data[idx + 1];
    sb += data[idx + 2];
  }
  sr /= samplePoints.length;
  sg /= samplePoints.length;
  sb /= samplePoints.length;

  const isBgPixel = (idx, loose) => {
    const i = idx * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 20) return true;
    const dist = Math.hypot(r - sr, g - sg, b - sb);
    if (loose) {
      return dist < 105 || isMagentaLoose(r, g, b);
    }
    return dist < 68 || isMagentaStrict(r, g, b);
  };

  // Seed flood fill from all 4 borders
  const pushIfBg = (x, y) => {
    const p = y * width + x;
    if (bg[p]) return;
    if (isBgPixel(p, true)) {
      bg[p] = 1;
      queue[qTail++] = p;
    }
  };
  for (let x = 0; x < width; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    pushIfBg(0, y);
    pushIfBg(width - 1, y);
  }

  // BFS flood fill for connected background
  while (qHead < qTail) {
    const p = queue[qHead++];
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0 && !bg[p - 1] && isBgPixel(p - 1, true)) {
      bg[p - 1] = 1;
      queue[qTail++] = p - 1;
    }
    if (x + 1 < width && !bg[p + 1] && isBgPixel(p + 1, true)) {
      bg[p + 1] = 1;
      queue[qTail++] = p + 1;
    }
    if (y > 0 && !bg[p - width] && isBgPixel(p - width, true)) {
      bg[p - width] = 1;
      queue[qTail++] = p - width;
    }
    if (y + 1 < height && !bg[p + width] && isBgPixel(p + width, true)) {
      bg[p + width] = 1;
      queue[qTail++] = p + width;
    }
  }

  // Global sweep for enclosed magenta holes (between legs, under arms, inside beard gaps)
  for (let p = 0; p < total; p++) {
    if (!bg[p] && isBgPixel(p, false)) {
      bg[p] = 1;
    }
  }

  // Apply transparency
  for (let p = 0; p < total; p++) {
    if (bg[p]) {
      data[p * 4 + 3] = 0;
    }
  }

  // 2-pass fringe despill for opaque pixels touching transparent background
  for (let pass = 0; pass < 2; pass++) {
    const toClear = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const p = y * width + x;
        const i = p * 4;
        if (data[i + 3] === 0) continue;
        const touchesBg =
          data[(p - 1) * 4 + 3] === 0 ||
          data[(p + 1) * 4 + 3] === 0 ||
          data[(p - width) * 4 + 3] === 0 ||
          data[(p + width) * 4 + 3] === 0;
        if (!touchesBg) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const magentaExcess = Math.min(r, b) - g;
        if (magentaExcess > 48 && pass === 0) {
          toClear.push(i);
        } else if (magentaExcess > 14) {
          const target = g + 6;
          data[i] = Math.min(r, target);
          data[i + 2] = Math.min(b, target);
        }
      }
    }
    for (const i of toClear) {
      data[i + 3] = 0;
    }
  }
}

/**
 * Find the cleanest seam row or column near expected center.
 */
function findMinRowSeam(data, width, height, center, radius) {
  const start = Math.max(10, Math.floor(center - radius));
  const end = Math.min(height - 10, Math.ceil(center + radius));
  let bestY = Math.round(center);
  let bestCount = Infinity;
  for (let y = start; y <= end; y++) {
    let count = 0;
    const rowOff = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[rowOff + x * 4 + 3] > 20) count++;
    }
    // Slight preference for closer to center on ties
    const penalty = Math.abs(y - center) * 0.05;
    if (count + penalty < bestCount) {
      bestCount = count + penalty;
      bestY = y;
    }
  }
  return bestY;
}

function findMinColSeam(data, width, y0, y1, center, radius) {
  const start = Math.max(10, Math.floor(center - radius));
  const end = Math.min(width - 10, Math.ceil(center + radius));
  let bestX = Math.round(center);
  let bestCount = Infinity;
  for (let x = start; x <= end; x++) {
    let count = 0;
    for (let y = y0; y < y1; y++) {
      if (data[(y * width + x) * 4 + 3] > 20) count++;
    }
    const penalty = Math.abs(x - center) * 0.05;
    if (count + penalty < bestCount) {
      bestCount = count + penalty;
      bestX = x;
    }
  }
  return bestX;
}

/**
 * Remove tiny isolated noise specks (< minSize px) inside a cell and return tight bbox.
 */
function cleanCellAndGetBBox(data, imgWidth, x0, y0, x1, y1, minComponent = 30) {
  const cw = x1 - x0;
  const ch = y1 - y0;
  const visited = new Uint8Array(cw * ch);
  const queue = new Int32Array(cw * ch);

  let minX = cw;
  let minY = ch;
  let maxX = -1;
  let maxY = -1;

  for (let cy = 0; cy < ch; cy++) {
    for (let cx = 0; cx < cw; cx++) {
      const lp = cy * cw + cx;
      if (visited[lp]) continue;
      const gi = ((y0 + cy) * imgWidth + (x0 + cx)) * 4;
      if (data[gi + 3] <= 20) {
        visited[lp] = 1;
        continue;
      }
      // BFS connected component
      let qHead = 0;
      let qTail = 0;
      visited[lp] = 1;
      queue[qTail++] = lp;
      let cMinX = cx;
      let cMaxX = cx;
      let cMinY = cy;
      let cMaxY = cy;

      while (qHead < qTail) {
        const cur = queue[qHead++];
        const ux = cur % cw;
        const uy = (cur - ux) / cw;
        if (ux < cMinX) cMinX = ux;
        if (ux > cMaxX) cMaxX = ux;
        if (uy < cMinY) cMinY = uy;
        if (uy > cMaxY) cMaxY = uy;

        const neighbors = [];
        if (ux > 0) neighbors.push(cur - 1);
        if (ux + 1 < cw) neighbors.push(cur + 1);
        if (uy > 0) neighbors.push(cur - cw);
        if (uy + 1 < ch) neighbors.push(cur + cw);

        for (const n of neighbors) {
          if (visited[n]) continue;
          visited[n] = 1;
          const nx = n % cw;
          const ny = (n - nx) / cw;
          const ni = ((y0 + ny) * imgWidth + (x0 + nx)) * 4;
          if (data[ni + 3] > 20) {
            queue[qTail++] = n;
          }
        }
      }

      if (qTail < minComponent) {
        for (let k = 0; k < qTail; k++) {
          const cur = queue[k];
          const ux = cur % cw;
          const uy = (cur - ux) / cw;
          data[((y0 + uy) * imgWidth + (x0 + ux)) * 4 + 3] = 0;
        }
      } else {
        if (cMinX < minX) minX = cMinX;
        if (cMaxX > maxX) maxX = cMaxX;
        if (cMinY < minY) minY = cMinY;
        if (cMaxY > maxY) maxY = cMaxY;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  return {
    left: x0 + minX,
    top: y0 + minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

async function processFighterSheet(id) {
  const inputPath = path.join(RAW_DIR, `sheet-${id}.png`);
  const outPath = path.join(SPRITES_DIR, `${id}.png`);

  try {
    await fs.access(inputPath);
  } catch {
    console.warn(`[SKIP] Missing raw sheet: ${inputPath}`);
    return null;
  }

  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  chromaKey(data, width, height);

  // Locate 2x3 grid seams robustly
  const midY = findMinRowSeam(data, width, height, height * 0.5, height * 0.14);
  const rows = [
    [0, midY],
    [midY, height],
  ];

  const cells = [];
  for (let r = 0; r < 2; r++) {
    const [y0, y1] = rows[r];
    const c1 = findMinColSeam(data, width, y0, y1, width * 0.333, width * 0.11);
    const c2 = findMinColSeam(data, width, y0, y1, width * 0.667, width * 0.11);
    cells.push({ x0: 0, y0, x1: c1, y1 });
    cells.push({ x0: c1, y0, x1: c2, y1 });
    cells.push({ x0: c2, y0, x1: width, y1 });
  }

  const cleanedPng = await sharp(data, {
    raw: { width, height, channels: 4 },
  })
    .png()
    .toBuffer();

  // Compute tight bounding boxes on the live data buffer
  const bboxes = cells.map((cell) =>
    cleanCellAndGetBBox(data, width, cell.x0, cell.y0, cell.x1, cell.y1, 45)
  );

  // Re-create cleaned buffer after noise speck removal
  const cleanBuffer = await sharp(data, {
    raw: { width, height, channels: 4 },
  })
    .png()
    .toBuffer();

  const idleBox = bboxes[0];
  if (!idleBox) {
    throw new Error(`Pose 0 (idle) is empty for ${id}`);
  }

  // Uniform scale anchored to idle pose height
  const baseScale = TARGET_IDLE_HEIGHT / idleBox.height;

  const composites = [];
  const report = [];

  for (let i = 0; i < 6; i++) {
    const box = bboxes[i];
    if (!box) {
      console.warn(`[WARN] ${id} pose ${i} is empty!`);
      report.push(`pose${i}:EMPTY`);
      continue;
    }

    let scale = baseScale;
    // Clamp only if pose exceeds frame bounds
    if (box.width * scale > FRAME_SIZE - 8) {
      scale = (FRAME_SIZE - 8) / box.width;
    }
    if (box.height * scale > FRAME_SIZE - 12) {
      scale = Math.min(scale, (FRAME_SIZE - 12) / box.height);
    }

    const tw = Math.max(1, Math.round(box.width * scale));
    const th = Math.max(1, Math.round(box.height * scale));

    const cropped = await sharp(cleanBuffer)
      .extract(box)
      .resize(tw, th, { kernel: sharp.kernel.nearest })
      .png()
      .toBuffer();

    const destX = Math.max(0, Math.min(FRAME_SIZE - tw, Math.round((FRAME_SIZE - tw) / 2)));
    // Jump pose (index 4) lifted slightly less so feet still sit cleanly in frame
    const footAnchor = i === 4 ? FOOT_Y - 14 : FOOT_Y;
    const destY = Math.max(0, Math.min(FRAME_SIZE - th, footAnchor - th));

    composites.push({
      input: cropped,
      left: i * FRAME_SIZE + destX,
      top: destY,
    });
    report.push(`p${i}:${box.width}x${box.height}->${tw}x${th}`);
  }

  await sharp({
    create: {
      width: FRAME_SIZE * 6,
      height: FRAME_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .png()
    .toFile(outPath);

  console.log(`[OK] ${id} -> ${outPath} | seamY=${midY} | ${report.join(' ')}`);
  return outPath;
}

async function buildCheckerBg(width, height, cell = 16) {
  const buf = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dark = ((Math.floor(x / cell) + Math.floor(y / cell)) & 1) === 0;
      const v = dark ? 34 : 52;
      const i = (y * width + x) * 4;
      buf[i] = v;
      buf[i + 1] = v;
      buf[i + 2] = v + 14;
      buf[i + 3] = 255;
    }
  }
  return buf;
}

async function buildVerifyContacts(stripPaths) {
  const valid = stripPaths.filter(Boolean);
  if (valid.length > 0) {
    const thumbScale = 0.5;
    const fw = Math.round(FRAME_SIZE * thumbScale);
    const fh = Math.round(FRAME_SIZE * thumbScale);
    const cw = fw * 6;
    const ch = fh * valid.length;
    const bgBuf = await buildCheckerBg(cw, ch, 16);

    const comps = [];
    for (let r = 0; r < valid.length; r++) {
      const resized = await sharp(valid[r])
        .resize(cw, fh, { kernel: sharp.kernel.nearest })
        .png()
        .toBuffer();
      comps.push({ input: resized, left: 0, top: r * fh });
    }

    // Subtle divider lines between frames
    const svgLines = [];
    for (let c = 1; c < 6; c++) {
      svgLines.push(
        `<line x1="${c * fw}" y1="0" x2="${c * fw}" y2="${ch}" stroke="#ffd166" stroke-width="1" opacity="0.5"/>`
      );
    }
    for (let r = 1; r < valid.length; r++) {
      svgLines.push(
        `<line x1="0" y1="${r * fh}" x2="${cw}" y2="${r * fh}" stroke="#38e8ff" stroke-width="1" opacity="0.7"/>`
      );
    }
    comps.push({
      input: Buffer.from(`<svg width="${cw}" height="${ch}">${svgLines.join('')}</svg>`),
      left: 0,
      top: 0,
    });

    await sharp(bgBuf, { raw: { width: cw, height: ch, channels: 4 } })
      .composite(comps)
      .png()
      .toFile(path.join(RAW_DIR, 'verify-contact.png'));
    console.log(`[OK] Wrote verify-contact.png (${cw}x${ch})`);

    // Full 256x256 zoomed close-up sheet (Idle + Special side by side on dark navy bg)
    const zw = FRAME_SIZE * 2;
    const zh = FRAME_SIZE * valid.length;
    const zComps = [];
    const zLabels = [];
    for (let r = 0; r < valid.length; r++) {
      const id = path.basename(valid[r], '.png').toUpperCase();
      const f0 = await sharp(valid[r]).extract({ left: 0, top: 0, width: FRAME_SIZE, height: FRAME_SIZE }).png().toBuffer();
      const f3 = await sharp(valid[r]).extract({ left: FRAME_SIZE * 3, top: 0, width: FRAME_SIZE, height: FRAME_SIZE }).png().toBuffer();
      zComps.push({ input: f0, left: 0, top: r * FRAME_SIZE });
      zComps.push({ input: f3, left: FRAME_SIZE, top: r * FRAME_SIZE });
      if (r > 0) zLabels.push(`<line x1="0" y1="${r * FRAME_SIZE}" x2="${zw}" y2="${r * FRAME_SIZE}" stroke="#38e8ff" stroke-width="2" opacity="0.6"/>`);
      zLabels.push(`<text x="12" y="${r * FRAME_SIZE + 26}" fill="#ffd166" font-family="sans-serif" font-size="18" font-weight="bold">${id} — IDLE</text>`);
      zLabels.push(`<text x="${FRAME_SIZE + 12}" y="${r * FRAME_SIZE + 26}" fill="#38e8ff" font-family="sans-serif" font-size="18" font-weight="bold">${id} — SPECIAL</text>`);
    }
    zLabels.push(`<line x1="${FRAME_SIZE}" y1="0" x2="${FRAME_SIZE}" y2="${zh}" stroke="#ffd166" stroke-width="2" opacity="0.4"/>`);
    zComps.push({ input: Buffer.from(`<svg width="${zw}" height="${zh}" xmlns="http://www.w3.org/2000/svg">${zLabels.join('')}</svg>`), left: 0, top: 0 });
    await sharp({
      create: { width: zw, height: zh, channels: 4, background: { r: 16, g: 10, b: 34, alpha: 255 } },
    })
      .composite(zComps)
      .png()
      .toFile(path.join(RAW_DIR, 'verify-zoom.png'));
    console.log(`[OK] Wrote verify-zoom.png (${zw}x${zh})`);
  }

  // Portraits contact strip
  const pComps = [];
  const pSize = 180;
  let count = 0;
  for (const id of FIGHTERS) {
    const pPath = path.join(PORTRAITS_DIR, `${id}.png`);
    try {
      await fs.access(pPath);
      const buf = await sharp(pPath)
        .resize(pSize, pSize, { fit: 'cover', kernel: sharp.kernel.nearest })
        .png()
        .toBuffer();
      pComps.push({ input: buf, left: count * pSize, top: 0 });
      count++;
    } catch {
      console.warn(`[SKIP] Missing portrait: ${pPath}`);
    }
  }
  if (count > 0) {
    await sharp({
      create: {
        width: count * pSize,
        height: pSize,
        channels: 4,
        background: { r: 20, g: 16, b: 36, alpha: 255 },
      },
    })
      .composite(pComps)
      .png()
      .toFile(path.join(RAW_DIR, 'verify-portraits.png'));
    console.log(`[OK] Wrote verify-portraits.png (${count} portraits)`);
  }
}

async function main() {
  await fs.mkdir(SPRITES_DIR, { recursive: true });
  const results = [];
  for (const id of FIGHTERS) {
    results.push(await processFighterSheet(id));
  }
  await buildVerifyContacts(results);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
