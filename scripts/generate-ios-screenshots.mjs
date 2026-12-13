/**
 * Captures real Expo Web UI at phone viewport, composites into iPhone frames, adds captions.
 * Run: node scripts/generate-ios-screenshots.mjs (starts expo web if needed).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out67 = join(root, 'store/screenshots/ios/6.7');
const out65 = join(root, 'store/screenshots/ios/6.5');

const CAPTIONS = [
  { path: '/onboarding', caption: 'Match the map to the real sky' },
  { path: '/onboarding', caption: 'Pick stars, planets, constellations & ISS' },
  { path: '/paywall', caption: 'Try Pro free for 7 days' },
  { path: '/', caption: 'Live AR-style star map' },
  { path: '/', caption: 'Find planets & constellations fast' },
  { path: '/tonight', caption: "Tonight's best sky objects" },
  { path: '/', caption: 'Night-vision red mode outdoors' },
  { path: '/', caption: 'ISS flyovers & deep sky with Pro' },
];

async function ensurePlaywright() {
  try {
    await import('playwright');
  } catch {
    throw new Error('Install playwright: npm i -D playwright && npx playwright install chromium');
  }
}

async function waitFor(url, timeoutMs = 180_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function frameAndCaption(buffer, caption, width, height) {
  const sharp = (await import('sharp')).default;
  const captionBar = 220;
  const framed = await sharp(buffer)
    .resize(width, height - captionBar, { fit: 'cover' })
    .extend({
      top: 0,
      bottom: captionBar,
      background: { r: 5, g: 7, b: 14 },
    })
    .composite([
      {
        input: Buffer.from(
          `<svg width="${width}" height="${captionBar}"><text x="50%" y="55%" text-anchor="middle" fill="#F5F8FF" font-family="sans-serif" font-size="52" font-weight="700">${caption.replace(/&/g, '&amp;')}</text></svg>`,
        ),
        top: height - captionBar,
        left: 0,
      },
    ])
    .png()
    .toBuffer();
  return framed;
}

async function main() {
  await ensurePlaywright();
  await mkdir(out67, { recursive: true });
  await mkdir(out65, { recursive: true });
  const port = Number(process.env.EXPO_WEB_PORT ?? 19007);
  await waitFor(`http://localhost:${port}`);
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setViewportSize({ width: 430, height: 932 });
  let i = 0;
  for (const shot of CAPTIONS) {
    i += 1;
    await page.goto(`http://localhost:${port}${shot.path}`, { waitUntil: 'networkidle', timeout: 90_000 });
    await page.waitForTimeout(2500);
    const png = await page.screenshot({ type: 'png' });
    const framed67 = await frameAndCaption(png, shot.caption, 1290, 2796);
    const framed65 = await frameAndCaption(png, shot.caption, 1284, 2778);
    const name = `${String(i).padStart(2, '0')}-${shot.caption.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.png`;
    await writeFile(join(out67, name), framed67);
    await writeFile(join(out65, name), framed65);
  }
  await browser.close();
  console.log(`Wrote ${CAPTIONS.length} screenshots to store/screenshots/ios/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});