import sharp from 'sharp';
import path from 'node:path';

const SRC = 'C:\\Users\\Facundo\\.gemini\\antigravity\\brain\\5be6a940-3951-4227-8c43-4929a0cec49a\\stage_upso_pixel_art_v2_1798557333026.jpg';
const OUT = path.join(process.cwd(), 'public', 'assets', 'stage-upso.png');

async function main() {
  const { data } = await sharp(SRC)
    .resize(1280, 720, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Sample actual plaque background color around (452, 424)
  const sample = (x, y) => {
    const i = (y * 1280 + x) * 3;
    return `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`;
  };
  // Sample actual light-beige stone plaque right above the brick-wall text
  const bgCol = 'rgb(205,193,174)';
  const plaqueSvg = Buffer.from(
    `<svg width="1280" height="720" xmlns="http://www.w3.org/2000/svg">` +
      `<rect x="441" y="424" width="44" height="12" fill="${bgCol}"/>` +
      `<text x="463" y="434" font-family="sans-serif" font-size="10.5" font-weight="900" text-anchor="middle" fill="#1e1518">CIUDAD</text>` +
    `</svg>`
  );

  // Clean chunky 16-bit pixel quantization (640x360 -> 1280x720 nearest-neighbor = crisp 2x2 arcade pixels!)
  await sharp(SRC)
    .resize(1280, 720, { fit: 'fill' })
    .composite([{ input: plaqueSvg, left: 0, top: 0 }])
    .resize(640, 360, { kernel: sharp.kernel.nearest })
    .resize(1280, 720, { kernel: sharp.kernel.nearest })
    .png()
    .toFile(OUT);

  console.log('[OK] Wrote chunky pixel-art stage ->', OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
