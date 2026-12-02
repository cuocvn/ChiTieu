import { accessSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DEFAULT_SOURCE = path.join(ROOT, 'public', 'favicon.svg');
const OUT_DIR = path.join(ROOT, 'public', 'icons');
const BG_COLOR = '#0f172a';

async function loadSharp() {
  try {
    const mod = await import('sharp');
    return mod.default;
  } catch {
    console.error(
      [
        '[generate-icons] Chưa cài thư viện "sharp".',
        'Hãy cài devDependency trước rồi chạy lại:',
        '  npm install -D sharp',
        '  npm run generate:icons -- public/favicon.svg',
        '',
        'Hoặc dùng pwa-asset-generator không cần viết code:',
        '  npx pwa-asset-generator public/favicon.svg public/icons --background "#0f172a" --padding "16%" --maskable',
      ].join('\n'),
    );
    process.exit(1);
  }
}

async function main() {
  const inputArg = process.argv[2];
  const sourcePath = inputArg ? path.resolve(ROOT, inputArg) : DEFAULT_SOURCE;

  try {
    accessSync(sourcePath);
  } catch {
    console.error(`[generate-icons] Không tìm thấy file logo nguồn: ${sourcePath}`);
    process.exit(1);
  }

  const sharp = await loadSharp();
  mkdirSync(OUT_DIR, { recursive: true });

  // 1. Standard icons ("purpose": "any") & Apple Touch Icon
  const standardTargets = [
    { name: 'icon-192.png', size: 192 },
    { name: 'icon-512.png', size: 512 },
    { name: 'apple-touch-icon.png', size: 180 },
  ];

  for (const target of standardTargets) {
    const dest = path.join(OUT_DIR, target.name);
    await sharp(sourcePath, { density: 384 })
      .resize(target.size, target.size, {
        fit: 'contain',
        background: BG_COLOR,
      })
      .png()
      .toFile(dest);
    console.log(`✓ Đã tạo ${path.relative(ROOT, dest)} (${target.size}x${target.size})`);
  }

  // 2. Maskable 512x512 icon (logo thu gọn ~72% ở tâm để vòng tròn/squircle Android không cắt góc)
  const maskableSize = 512;
  const safeInnerSize = Math.round(maskableSize * 0.72);
  const logoBuffer = await sharp(sourcePath, { density: 384 })
    .resize(safeInnerSize, safeInnerSize, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  const maskableDest = path.join(OUT_DIR, 'icon-maskable-512.png');
  await sharp({
    create: {
      width: maskableSize,
      height: maskableSize,
      channels: 4,
      background: BG_COLOR,
    },
  })
    .composite([{ input: logoBuffer, gravity: 'center' }])
    .png()
    .toFile(maskableDest);

  console.log(`✓ Đã tạo ${path.relative(ROOT, maskableDest)} (512x512 maskable, vùng an toàn 72%)`);
}

main().catch((err) => {
  console.error('[generate-icons] Lỗi:', err);
  process.exit(1);
});
