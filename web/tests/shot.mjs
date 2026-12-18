// Take screenshots of the game driven by simulated players. usage: node tests/shot.mjs <outdir> <script.json>
// (helper used while building; the real playthrough tests are in tests/play.mjs)
import puppeteer from 'puppeteer-core';
export async function open(url, { w = 1280, h = 720 } = {}) {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--mute-audio', `--window-size=${w},${h}`] });
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.evaluateOnNewDocument(() => { window.__bdManual = true; });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.app && window.__bdStep', { timeout: 15000 });
  const step = (sec, st) => page.evaluate((s, q) => window.__bdStep(s, q), sec, st || 1 / 30);
  const press = id => page.evaluate(i => window.__bdPress(i), id);
  const settle = async () => { await page.evaluate(() => new Promise(r => setTimeout(r, 250))); };
  return { browser, page, errors, step, press, settle };
}
