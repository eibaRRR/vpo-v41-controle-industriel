// Export PowerPoint du deck V41 : une image 2560×1440 par slide (capture
// Chromium en mouvement réduit, donc à l'état final) + notes orales.
//
// Prérequis : le serveur de prévisualisation tourne (`npm run preview`,
// http://127.0.0.1:4180/). Usage :
//   npm run export:pptx
//   DECK_URL=http://127.0.0.1:4179/ npm run export:pptx   (serveur de dev)
//   PPTX_OUT=chemin/sortie.pptx npm run export:pptx
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pptxgen from 'pptxgenjs';
import { NOTES } from '../src/slides/notes.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const BASE = process.env.DECK_URL || 'http://127.0.0.1:4180/';
const OUT = process.env.PPTX_OUT || path.join(ROOT, 'V41_soutenance.pptx');

// Même résolution que les audits Playwright : Playwright est installé
// globalement (paquet @playwright/mcp) et Chromium dans le cache ms-playwright.
function loadPlaywright() {
  const local = createRequire(path.join(ROOT, 'package.json'));
  try {
    return local('playwright');
  } catch {
    // Playwright n'est pas une dépendance du deck : repli sur l'installation globale.
  }
  const global = createRequire(
    path.join(
      os.homedir(),
      'AppData',
      'Roaming',
      'npm',
      'node_modules',
      '@playwright',
      'mcp',
      'node_modules',
      'playwright',
      'package.json',
    ),
  );
  return global('playwright');
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    path.join(
      os.homedir(),
      'AppData',
      'Local',
      'ms-playwright',
      'chromium-1259',
      'chrome-win64',
      'chrome.exe',
    ),
  ].filter(Boolean);
  return candidates.find((candidate) => fs.existsSync(candidate));
}

async function reachable(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
    return response.ok;
  } catch {
    return false;
  }
}

if (!(await reachable(BASE))) {
  console.error(`Serveur injoignable sur ${BASE}. Lancez « npm run preview » dans un autre terminal.`);
  process.exit(1);
}

const { chromium } = loadPlaywright();
const executablePath = findChrome();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vpo-deck-pptx-'));
const shots = [];

const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
try {
  const context = await browser.newContext({
    viewport: { width: 1336, height: 806 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();

  for (let index = 0; index < NOTES.length; index += 1) {
    const number = index + 1;
    await page.goto(`${BASE}#slide-${number}`, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images].map((img) =>
          img.complete && img.naturalWidth > 0
            ? null
            : new Promise((resolve) => {
                img.addEventListener('load', resolve, { once: true });
                img.addEventListener('error', resolve, { once: true });
              }),
        ),
      );
    });
    await page.waitForFunction(
      (expected) => {
        const slide = document.querySelector('.slide-frame [aria-roledescription="slide"]');
        return Boolean(slide) && slide.getAttribute('aria-label')?.startsWith(`Slide ${expected} `);
      },
      number,
      { timeout: 10000 },
    );
    const canvas = page.locator('.slide-frame .slide-canvas');
    const box = await canvas.boundingBox();
    if (!box || Math.round(box.width) !== 1280 || Math.round(box.height) !== 720) {
      throw new Error(`Slide ${number} : canvas inattendu ${JSON.stringify(box)}`);
    }
    const file = path.join(tmp, `slide-${String(number).padStart(2, '0')}.png`);
    await canvas.screenshot({ path: file, type: 'png' });
    shots.push(file);
    console.log(`capture ${String(number).padStart(2, '0')}/${NOTES.length} → ${path.basename(file)}`);
  }
  await context.close();
} finally {
  await browser.close();
}

const pptx = new pptxgen();
pptx.layout = 'LAYOUT_WIDE'; // 13,333 × 7,5 in = 1280 × 720 px à 96 ppp
pptx.title = 'V41 · Le coût des erreurs de contrôle';
pptx.subject = 'Soutenance · Maaroufi Rabie, EMSI Tanger';
pptx.author = 'Maaroufi Rabie';
pptx.company = 'EMSI Tanger';
pptx.lang = 'fr-FR';

NOTES.forEach((note, index) => {
  const slide = pptx.addSlide();
  slide.background = { color: 'FBFBFA' };
  slide.addImage({ path: shots[index], x: 0, y: 0, w: 13.333, h: 7.5 });
  slide.addNotes(`Slide ${index + 1} / ${NOTES.length} · ${note.title}\n\n${note.text}`);
});

await pptx.writeFile({ fileName: OUT });
fs.rmSync(tmp, { recursive: true, force: true });
const size = fs.statSync(OUT).size;
console.log(`PPTX écrit : ${OUT} (${NOTES.length} slides, ${(size / 1024 / 1024).toFixed(2)} Mio)`);
