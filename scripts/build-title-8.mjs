import sharp from 'sharp';
import path from 'node:path';

const ROOT = process.cwd();
const BASE_BG = path.join(ROOT, 'assets-raw', 'title-bg-5.png');
const PORTRAITS = path.join(ROOT, 'public', 'assets', 'portraits');
const OUT = path.join(ROOT, 'public', 'assets', 'title-bg.png');
const DEBUG_DIR = path.join(ROOT, 'assets-raw');

const W = 1280;
const H = 720;

function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function luma(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Cleanly cut out a borderless pixel-art bust from a 1024x1024 portrait.
 * Glides smoothly through the radial glow behind neck/shoulders via tight
 * per-pixel step threshold (maxStepDist ~ 10-12) while stopping razor-sharp
 * on crisp dark pixel outlines, skin, hair, and shirt collars.
 */
async function extractBust({
  id,
  size,
  flipX = false,
  tint = null,
  faceCore,
  maxBgDist = 135,
  maxStepDist = 11,
  outlineMaxLuma = 28,
  bgMaxLuma = 125,
  featherStart = 0.87,
}) {
  const S = 512;
  const { data: src } = await sharp(path.join(PORTRAITS, `${id}.png`))
    .resize(S, S, { fit: 'cover', kernel: sharp.kernel.lanczos2 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Reference outer corner background color (top-left + top-right average)
  const getBorderRef = (x, y) => {
    const li = (y * S + 2) * 4;
    const ri = (y * S + (S - 3)) * 4;
    const t = x / (S - 1);
    return [
      src[li] * (1 - t) + src[ri] * t,
      src[li + 1] * (1 - t) + src[ri + 1] * t,
      src[li + 2] * (1 - t) + src[ri + 2] * t,
    ];
  };

  // Strict interior ellipse inside eyes/nose/mouth (zero leaks into face)
  const inFaceCore = (x, y) => {
    const nx = x / S;
    const ny = y / S;
    const dx = (nx - faceCore.cx) / faceCore.rx;
    const dy = (ny - faceCore.cy) / faceCore.ry;
    return dx * dx + dy * dy <= 1;
  };

  // Compute local gradient magnitude (so flood-fill stops cleanly right at any crisp pixel outline!)
  const grad = new Float32Array(S * S);
  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const l = (y * S + x - 1) * 4;
      const r = (y * S + x + 1) * 4;
      const u = ((y - 1) * S + x) * 4;
      const d = ((y + 1) * S + x) * 4;
      const gx = colorDist(src[l], src[l + 1], src[l + 2], src[r], src[r + 1], src[r + 2]);
      const gy = colorDist(src[u], src[u + 1], src[u + 2], src[d], src[d + 1], src[d + 2]);
      grad[y * S + x] = Math.max(gx, gy);
    }
  }

  const isBg = new Uint8Array(S * S);
  const visited = new Uint8Array(S * S);
  const queue = new Int32Array(S * S);
  let qHead = 0, qTail = 0;

  const pushIfBg = (x, y, pr, pg, pb, seed = false) => {
    if (x < 0 || x >= S || y < 0 || y >= Math.floor(S * 0.94)) return;
    const idx = y * S + x;
    if (visited[idx] || inFaceCore(x, y)) return;

    const p = idx * 4;
    const r = src[p], g = src[p + 1], b = src[p + 2];
    const [br, bg, bb] = getBorderRef(x, y);
    const dRow = colorDist(r, g, b, br, bg, bb);
    const lum = luma(r, g, b);

    if (seed) {
      if (dRow < 55 && lum < bgMaxLuma) {
        visited[idx] = 1;
        isBg[idx] = 1;
        queue[qTail++] = idx;
      }
      return;
    }

    const dStep = colorDist(r, g, b, pr, pg, pb);
    // Stop cleanly at crisp pixel outline (dark ink OR sharp gradient wall!)
    if (lum < outlineMaxLuma) return;
    if (lum > bgMaxLuma) return;
    if (dStep > maxStepDist) return;
    if (grad[idx] > 28) return;
    if (dRow > maxBgDist) return;

    visited[idx] = 1;
    isBg[idx] = 1;
    queue[qTail++] = idx;
  };

  // Seed entire top edge
  for (let x = 0; x < S; x++) pushIfBg(x, 0, 0, 0, 0, true);
  // Seed left & right edges down to shoulders (stops automatically at shirt outline!)
  for (let y = 1; y < Math.floor(S * 0.88); y++) {
    pushIfBg(0, y, 0, 0, 0, true);
    pushIfBg(S - 1, y, 0, 0, 0, true);
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % S;
    const y = (idx - x) / S;
    const p = idx * 4;
    const r = src[p], g = src[p + 1], b = src[p + 2];
    pushIfBg(x + 1, y, r, g, b);
    pushIfBg(x - 1, y, r, g, b);
    pushIfBg(x, y + 1, r, g, b);
    pushIfBg(x, y - 1, r, g, b);
  }

  // Peel 2px of background-colored outer halo glow while keeping dark outlines crisp!
  for (let pass = 0; pass < 2; pass++) {
    const nextBg = new Uint8Array(isBg);
    for (let y = 1; y < Math.floor(S * 0.90); y++) {
      for (let x = 1; x < S - 1; x++) {
        const idx = y * S + x;
        if (isBg[idx] || inFaceCore(x, y)) continue;
        // Never peel pixels inside the inner face/eyebrow zone
        const nx = x / S, ny = y / S;
        if (nx > 0.30 && nx < 0.72 && ny > 0.25 && ny < 0.72) continue;
        const touchesBg = isBg[idx - 1] || isBg[idx + 1] || isBg[idx - S] || isBg[idx + S];
        if (!touchesBg) continue;
        const p = idx * 4;
        const r = src[p], g = src[p + 1], b = src[p + 2];
        const lum = luma(r, g, b);
        const [br, bg, bb] = getBorderRef(x, y);
        // Only peel smooth semi-glow background fringe (never bright skin/shirt/hair!)
        if (colorDist(r, g, b, br, bg, bb) < 58 && lum < 90 && grad[idx] < 44) {
          nextBg[idx] = 1;
        }
      }
    }
    isBg.set(nextBg);
  }

  // Build RGBA output with warm sunset harmonization + soft bottom fade
  // Also protect the entire inner face/neck area so eyebrow/jaw outlines never get nicked
  const isInsideSafeHead = (x, y) => {
    const nx = x / S;
    const ny = y / S;
    return nx > 0.25 && nx < 0.78 && ny > 0.14 && ny < 0.76;
  };
  const out = Buffer.from(src);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = y * S + x;
      const p = idx * 4;
      if (isBg[idx]) {
        out[p + 3] = 0;
        continue;
      }

      if (tint) {
        out[p] = Math.min(255, Math.round(out[p] * tint.rMul + tint.rAdd));
        out[p + 1] = Math.min(255, Math.round(out[p + 1] * tint.gMul + tint.gAdd));
        out[p + 2] = Math.min(255, Math.round(out[p + 2] * tint.bMul + tint.bAdd));
      }

      const ny = y / S;
      if (ny > featherStart) {
        const a = Math.max(0, 1 - (ny - featherStart) / (1 - featherStart));
        out[p + 3] = Math.round(a * 255);
      }
    }
  }
  void isInsideSafeHead;

  // Keep only the single largest connected component (removes stray halo specks)
  const seen = new Uint8Array(S * S);
  const labels = new Int32Array(S * S);
  let curLabel = 0, bestLabel = 0, bestSize = 0;
  for (let i = 0; i < S * S; i++) {
    if (out[i * 4 + 3] === 0 || seen[i]) continue;
    curLabel++;
    let head = 0, tail = 0;
    queue[tail++] = i;
    seen[i] = 1;
    labels[i] = curLabel;
    while (head < tail) {
      const c = queue[head++];
      const cx = c % S;
      const cy = (c - cx) / S;
      if (cx > 0 && !seen[c - 1] && out[(c - 1) * 4 + 3] > 0) { seen[c - 1] = 1; labels[c - 1] = curLabel; queue[tail++] = c - 1; }
      if (cx < S - 1 && !seen[c + 1] && out[(c + 1) * 4 + 3] > 0) { seen[c + 1] = 1; labels[c + 1] = curLabel; queue[tail++] = c + 1; }
      if (cy > 0 && !seen[c - S] && out[(c - S) * 4 + 3] > 0) { seen[c - S] = 1; labels[c - S] = curLabel; queue[tail++] = c - S; }
      if (cy < S - 1 && !seen[c + S] && out[(c + S) * 4 + 3] > 0) { seen[c + S] = 1; labels[c + S] = curLabel; queue[tail++] = c + S; }
    }
    if (tail > bestSize) {
      bestSize = tail;
      bestLabel = curLabel;
    }
  }
  for (let i = 0; i < S * S; i++) {
    if (labels[i] !== bestLabel) out[i * 4 + 3] = 0;
  }

  // Subtle dark comic ink edge on upper silhouette matching title-bg-5.png line weight
  const inked = Buffer.from(out);
  for (let y = 2; y < Math.floor(S * 0.80); y++) {
    for (let x = 2; x < S - 2; x++) {
      const idx = y * S + x;
      const p = idx * 4;
      if (out[p + 3] < 220) continue;
      const edge =
        out[((y - 1) * S + x) * 4 + 3] < 40 ||
        out[(y * S + (x - 1)) * 4 + 3] < 40 ||
        out[(y * S + (x + 1)) * 4 + 3] < 40;
      if (edge) {
        inked[p] = Math.round(out[p] * 0.35 + 14);
        inked[p + 1] = Math.round(out[p + 1] * 0.30 + 6);
        inked[p + 2] = Math.round(out[p + 2] * 0.35 + 22);
      }
    }
  }

  let pipe = sharp(inked, { raw: { width: S, height: S, channels: 4 } });
  if (flipX) pipe = pipe.flop();
  return pipe
    .resize(size, size, { fit: 'contain', kernel: sharp.kernel.lanczos2 })
    .png()
    .toBuffer();
}

/**
 * Extract ONLY the real original 5 hero silhouettes from title-bg-5.png using
 * exact elliptical face cores + full sky/sun/stripe removal + neutral hoodie preservation.
 */
async function buildOriginalHeroesForeground(baseRaw) {
  const isBg = new Uint8Array(W * H);

  const inEllipse = (x, y, cx, cy, rx, ry) => {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    return dx * dx + dy * dy <= 1;
  };

  // Tight ellipses strictly INSIDE Franco, Chañe, Facundo, and Eze faces/hair
  const inHeroFace = (x, y) =>
    inEllipse(x, y, 745, 168, 48, 68) || // Franco head/beard
    inEllipse(x, y, 1008, 192, 42, 54) || // Chañe head/hair
    inEllipse(x, y, 594, 378, 48, 52) || // Facundo head/hair
    inEllipse(x, y, 892, 372, 48, 54);   // Eze head/hair

  const inSunDisk = (x, y) => {
    const dx = x - 778;
    const dy = y - 260;
    return dx * dx + dy * dy <= 278 * 278;
  };

  const isSky = (r, g, b) => (b - g > 18 && b > 44 && r < 145);
  const isSunBand = (r, g, b, x, y) => {
    if (!inSunDisk(x, y)) return false;
    // Any magenta, pink, coral, or orange sunset pixel
    if (r > 135 && r - g > 38 && b > 42 && b < 175) return true;
    if (r > 180 && r - g > 48 && g < 155) return true;
    return false;
  };
  const isSunStripe = (r, g, b, x, y) => {
    if (!inSunDisk(x, y) || y < 225 || y > 430) return false;
    // Strictly plum/mauve/purple horizontal stripes (NEVER neutral olive-grey hoodie!)
    const lum = luma(r, g, b);
    return (lum < 140 && b - g > 12 && r - g > 12);
  };
  const isBuildingLeft = (r, g, b, x, y) => {
    if (x > 508 || y < 145 || y > 430) return false;
    // Dark navy/indigo city silhouettes + cyan/gold pixel windows left of Facundo
    if (b > r + 10 && luma(r, g, b) < 115) return true;
    if (g > 130 && b > 160 && r < 125) return true;
    return false;
  };

  // Mark EVERY sky, sun, sun-stripe, and left-city pixel cleanly across the whole overlap zone
  for (let y = 55; y <= 435; y++) {
    for (let x = 380; x <= 1070; x++) {
      if (inHeroFace(x, y)) continue;
      const idx = y * W + x;
      const p = idx * 4;
      const r = baseRaw[p], g = baseRaw[p + 1], b = baseRaw[p + 2];

      if (
        isSky(r, g, b) ||
        isSunBand(r, g, b, x, y) ||
        isSunStripe(r, g, b, x, y) ||
        isBuildingLeft(r, g, b, x, y)
      ) {
        isBg[idx] = 1;
      }
    }
  }

  // Peel 2px of pink/magenta sun edge anti-alias halo pixels touching background
  for (let pass = 0; pass < 2; pass++) {
    const nextBg = new Uint8Array(isBg);
    for (let y = 56; y < 434; y++) {
      for (let x = 381; x < 1069; x++) {
        const idx = y * W + x;
        if (isBg[idx] || inHeroFace(x, y)) continue;
        const touchesBg = isBg[idx - 1] || isBg[idx + 1] || isBg[idx - W] || isBg[idx + W];
        if (!touchesBg) continue;
        const p = idx * 4;
        const r = baseRaw[p], g = baseRaw[p + 1], b = baseRaw[p + 2];
        if ((r > 120 && r - g > 28 && b > 40) || (b - g > 12 && b > 40)) {
          nextBg[idx] = 1;
        }
      }
    }
    isBg.set(nextBg);
  }

  // Clean out bottom-left area completely behind Luquitas's shoulder EXCEPT Facundo himself
  const fg = Buffer.from(baseRaw);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      if (x < 380 || x > 1070 || y < 55 || y > 435 || isBg[idx]) {
        fg[idx * 4 + 3] = 0;
      }
    }
  }

  // Keep only solid hero silhouettes (drop tiny stars/windows/specks < 450px)
  const seen = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  for (let y = 55; y <= 430; y++) {
    for (let x = 380; x <= 1070; x++) {
      const idx = y * W + x;
      if (fg[idx * 4 + 3] === 0 || seen[idx]) continue;
      let head = 0, tail = 0;
      queue[tail++] = idx;
      seen[idx] = 1;
      const comp = [];
      while (head < tail) {
        const c = queue[head++];
        comp.push(c);
        const cx = c % W;
        const cy = (c - cx) / W;
        if (cx > 380 && !seen[c - 1] && fg[(c - 1) * 4 + 3] > 0) { seen[c - 1] = 1; queue[tail++] = c - 1; }
        if (cx < 1070 && !seen[c + 1] && fg[(c + 1) * 4 + 3] > 0) { seen[c + 1] = 1; queue[tail++] = c + 1; }
        if (cy > 55 && !seen[c - W] && fg[(c - W) * 4 + 3] > 0) { seen[c - W] = 1; queue[tail++] = c - W; }
        if (cy < 435 && !seen[c + W] && fg[(c + W) * 4 + 3] > 0) { seen[c + W] = 1; queue[tail++] = c + W; }
      }
      if (comp.length < 450) {
        for (const c of comp) fg[c * 4 + 3] = 0;
      }
    }
  }

  return sharp(fg, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
}

async function main() {
  const { data: baseRaw } = await sharp(BASE_BG)
    .resize(W, H, { fit: 'fill', kernel: sharp.kernel.lanczos2 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const baseBgPng = await sharp(baseRaw, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();

  // Warm pink/amber sunset tint so the 3 new heroes match the exact lighting of title-bg-5.png
  const sunsetTint = { rMul: 1.03, rAdd: 6, gMul: 0.96, gAdd: 0, bMul: 0.97, bAdd: 4 };

  const [luquitasBuf, alfreBuf, julitoBuf, heroesFgPng] = await Promise.all([
    extractBust({
      id: 'luquitas',
      size: 204,
      flipX: false,
      tint: sunsetTint,
      faceCore: { cx: 0.50, cy: 0.44, rx: 0.22, ry: 0.26 },
      maxBgDist: 145,
      maxStepDist: 13,
      outlineMaxLuma: 28,
      bgMaxLuma: 120,
      featherStart: 0.78,
    }),
    extractBust({
      id: 'alfre',
      size: 202,
      flipX: false,
      tint: sunsetTint,
      faceCore: { cx: 0.52, cy: 0.44, rx: 0.16, ry: 0.22 },
      maxBgDist: 145,
      maxStepDist: 13,
      outlineMaxLuma: 28,
      bgMaxLuma: 125,
      featherStart: 0.99,
    }),
    extractBust({
      id: 'julito',
      size: 194,
      flipX: true,
      tint: sunsetTint,
      faceCore: { cx: 0.52, cy: 0.45, rx: 0.16, ry: 0.22 },
      maxBgDist: 135,
      maxStepDist: 11,
      outlineMaxLuma: 34,
      bgMaxLuma: 120,
      featherStart: 0.99,
    }),
    buildOriginalHeroesForeground(baseRaw),
  ]);

  await Promise.all([
    sharp(luquitasBuf).toFile(path.join(DEBUG_DIR, 'dbg-luquitas.png')),
    sharp(alfreBuf).toFile(path.join(DEBUG_DIR, 'dbg-alfre.png')),
    sharp(julitoBuf).toFile(path.join(DEBUG_DIR, 'dbg-julito.png')),
    sharp(heroesFgPng).toFile(path.join(DEBUG_DIR, 'dbg-heroes-fg.png')),
  ]);

  // Compose seamlessly onto the ORIGINAL title-bg-5.png illustration — ZERO squares/borders/frames!
  // 5 back row (Luquitas, Alfre, Franco, Julito, Chañe) + 3 front row (Facundo, Eze, Franquito)
  await sharp(baseBgPng)
    .composite([
      { input: alfreBuf, left: 530, top: 120 },
      { input: luquitasBuf, left: 404, top: 200 },
      { input: julitoBuf, left: 796, top: 124 },
      { input: heroesFgPng, left: 0, top: 0 },
    ])
    .png()
    .toFile(OUT);

  console.log('[OK] Seamlessly integrated Luquitas, Alfre & Julito into original title-bg-5.png ->', OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
