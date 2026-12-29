import sharp from 'sharp';
import path from 'node:path';

const ROOT = process.cwd();
const PORTRAITS = path.join(ROOT, 'public', 'assets', 'portraits');
const OUT = path.join(ROOT, 'public', 'assets', 'title-bg.png');

const W = 1280;
const H = 720;

// Clean retro synthwave sky + striped hot-pink/orange sun + Bahía Blanca pixel skyline
// Keeps LEFT 38% (x < 480) spotless for UPSO FIGHTING logo & menu!
function buildSynthwaveBgSvg() {
  // Striped retro sun centered behind the 8 fighters on the right side
  const sunCx = 875;
  const sunCy = 320;
  const sunR = 250;
  const stripes = [];
  for (let y = sunCy + 20; y < sunCy + sunR; y += 26) {
    const sh = Math.max(4, Math.round((y - sunCy) * 0.085));
    stripes.push(`<rect x="${sunCx - sunR}" y="${y}" width="${sunR * 2}" height="${sh}" fill="#14072b"/>`);
  }

  // Pixel city skyline silhouette across bottom
  const buildings = [];
  const bHeights = [140, 210, 120, 260, 175, 290, 145, 230, 190, 310, 160, 240, 130, 270, 200, 155, 250, 180, 220, 140, 280, 195, 165, 235, 150, 205];
  bHeights.forEach((bh, idx) => {
    const bx = idx * 52 - 8;
    const bw = 46;
    const by = H - bh;
    buildings.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="#0c0520"/>`);
    for (let wy = by + 16; wy < H - 14; wy += 20) {
      if ((idx * 7 + wy) % 3 === 0) {
        buildings.push(`<rect x="${bx + 8}" y="${wy}" width="6" height="8" fill="#38e8ff" opacity="0.55"/>`);
      }
      if ((idx * 5 + wy) % 4 === 0) {
        buildings.push(`<rect x="${bx + 26}" y="${wy}" width="6" height="8" fill="${idx % 3 === 0 ? '#ffd166' : '#f472b6'}" opacity="0.45"/>`);
      }
    }
  });

  // Crisp stars in upper dark sky
  const stars = [];
  for (let i = 0; i < 65; i++) {
    const sx = (i * 197 + 31) % W;
    const sy = (i * 97 + 19) % 420;
    const sz = i % 5 === 0 ? 4 : i % 3 === 0 ? 3 : 2;
    const col = i % 4 === 0 ? '#ffd166' : '#ffffff';
    stars.push(`<rect x="${sx}" y="${sy}" width="${sz}" height="${sz}" fill="${col}" opacity="${(0.35 + (i % 5) * 0.14).toFixed(2)}"/>`);
  }

  // Festive colorful string lights across top edge
  const bulbs = [];
  const bulbCols = ['#ff3b6b', '#ffd166', '#38e8ff', '#4ade80', '#ff922b'];
  let wire = `M 0,20`;
  for (let x = 0; x <= W; x += 320) {
    wire += ` Q ${x + 160},62 ${x + 320},20`;
  }
  for (let i = 0; i <= 24; i++) {
    const bx = (i / 24) * W;
    const t = (bx % 320) / 320;
    const by = 20 + Math.sin(t * Math.PI) * 24 + 5;
    const col = bulbCols[i % bulbCols.length];
    bulbs.push(`<rect x="${Math.round(bx - 11)}" y="${Math.round(by - 5)}" width="22" height="22" fill="${col}" opacity="0.28"/>`);
    bulbs.push(`<rect x="${Math.round(bx - 5)}" y="${Math.round(by)}" width="10" height="12" fill="${col}"/>`);
    bulbs.push(`<rect x="${Math.round(bx - 2)}" y="${Math.round(by + 2)}" width="4" height="4" fill="#ffffff" opacity="0.9"/>`);
  }

  return Buffer.from(`
    <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#07021a"/>
          <stop offset="55%" stop-color="#18083a"/>
          <stop offset="85%" stop-color="#310d4e"/>
          <stop offset="100%" stop-color="#120624"/>
        </linearGradient>
        <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ff2e7a"/>
          <stop offset="48%" stop-color="#ff7838"/>
          <stop offset="100%" stop-color="#ffd166"/>
        </linearGradient>
        <clipPath id="sunClip">
          <circle cx="${sunCx}" cy="${sunCy}" r="${sunR}"/>
        </clipPath>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#sky)"/>
      ${stars.join('')}
      <g clip-path="url(#sunClip)">
        <rect x="${sunCx - sunR}" y="${sunCy - sunR}" width="${sunR * 2}" height="${sunR * 2}" fill="url(#sun)"/>
        ${stripes.join('')}
      </g>
      ${buildings.join('')}
      <!-- Faint glowing synthwave horizon grid accent -->
      <line x1="0" y1="${H - 4}" x2="${W}" y2="${H - 4}" stroke="#ff2e7a" stroke-width="3" opacity="0.45"/>
      <path d="${wire}" fill="none" stroke="#110820" stroke-width="4"/>
      ${bulbs.join('')}
    </svg>
  `);
}

// Crisp arcade diamond/square skewed portrait cards for ALL 8 fighters arranged in 2 balanced rows
// Left 38% (x < 480) stays 100% open for UPSO FIGHTING logo & menu!
const CARDS = [
  // Row 1 (Back row: Franco center-boss vibe, Alfre, Julito, Luquitas)
  { id: 'alfre',     name: 'ALFRE',     x: 500, y: 122, s: 174, border: '#ffd166', tag: 'JEFE' },
  { id: 'franco',    name: 'FRANCO',    x: 688, y: 102, s: 186, border: '#ff6b35' },
  { id: 'julito',    name: 'JULITO',    x: 888, y: 118, s: 174, border: '#fb923c' },
  { id: 'luquitas',  name: 'LUQUITAS',  x: 1076, y: 104, s: 178, border: '#38e8ff' },
  // Row 2 (Front row: Facundo, Franquito, Chañe, Eze)
  { id: 'facundo',   name: 'FACUNDO',   x: 492, y: 374, s: 182, border: '#38e8ff' },
  { id: 'franquito', name: 'FRANQUITO', x: 686, y: 392, s: 178, border: '#ff3b6b' },
  { id: 'chane',     name: 'CHAÑE',     x: 878, y: 376, s: 182, border: '#56ccf2' },
  { id: 'eze',       name: 'EZE',       x: 1074, y: 390, s: 180, border: '#4ade80' },
];

async function main() {
  const bgBuf = await sharp(buildSynthwaveBgSvg()).png().toBuffer();
  const comps = [];

  for (const c of CARDS) {
    const pBuf = await sharp(path.join(PORTRAITS, `${c.id}.png`))
      .resize(c.s, c.s, { fit: 'cover', kernel: sharp.kernel.nearest })
      .png()
      .toBuffer();

    const frameW = c.s + 14;
    const frameH = c.s + 14;
    const nameBarSvg = Buffer.from(`
      <svg width="${frameW}" height="${frameH + 28}" xmlns="http://www.w3.org/2000/svg">
        <!-- Drop shadow -->
        <rect x="4" y="6" width="${frameW - 4}" height="${frameH - 2}" fill="#05020d" opacity="0.72"/>
        <!-- Main crisp arcade border -->
        <rect x="2" y="2" width="${frameW - 4}" height="${frameH - 4}" fill="#0e0620" stroke="${c.border}" stroke-width="5"/>
        <!-- Inner corner highlight -->
        <rect x="5" y="5" width="12" height="4" fill="#ffffff" opacity="0.7"/>
        <!-- Nameplate ribbon -->
        <polygon points="8,${frameH - 6} ${frameW - 4},${frameH - 6} ${frameW - 14},${frameH + 22} 0,${frameH + 22}" fill="#0d061d" stroke="${c.border}" stroke-width="3"/>
        <text x="${frameW / 2 - 2}" y="${frameH + 14}" font-family="Arial Black, Impact, sans-serif" font-style="italic" font-size="16" font-weight="900" fill="#ffffff" text-anchor="middle">${c.name}</text>
      </svg>
    `);

    const badgeSvg = c.tag
      ? Buffer.from(`
        <svg width="${frameW}" height="28" xmlns="http://www.w3.org/2000/svg">
          <rect x="${frameW - 62}" y="0" width="58" height="22" fill="#ffd166" stroke="#0d061d" stroke-width="2.5"/>
          <text x="${frameW - 33}" y="16" font-family="Arial Black, sans-serif" font-size="12" font-weight="900" fill="#120624" text-anchor="middle">${c.tag}</text>
        </svg>
      `)
      : null;

    const layers = [
      { input: nameBarSvg, left: 0, top: 0 },
      { input: pBuf, left: 7, top: 7 },
    ];
    if (badgeSvg) layers.push({ input: badgeSvg, left: 0, top: 0 });

    const cardBuf = await sharp({
      create: {
        width: frameW,
        height: frameH + 28,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite(layers)
      .png()
      .toBuffer();

    comps.push({ input: cardBuf, left: c.x, top: c.y });
  }

  await sharp(bgBuf).composite(comps).png().toFile(OUT);
  console.log('[OK] Built clean 8-fighter arcade title poster ->', OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
