// shared helpers for the canvas-film CLI: Chromium lookup and a page-error collector.
const fs = require('fs'), path = require('path');

function loadPlaywright() {
  try { return require('playwright-core'); }
  catch (e) { throw new Error('playwright-core is not installed. Run `npm i` in the canvas-film folder.'); }
}
// Chromium path: --chrome flag, then CHROME_PATH env, then the one `npx playwright install chromium` downloaded.
function chromePath(pw, flag) {
  const p = flag || process.env.CHROME_PATH || (() => { try { return pw.chromium.executablePath(); } catch { return ''; } })();
  if (!p || !fs.existsSync(p)) throw new Error('No Chromium found. Set CHROME_PATH to a chrome/chromium executable, or run `npx playwright install chromium`.');
  return p;
}
function parseArgs(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; opt[k] = v; } else pos.push(a);
  }
  return { pos, opt };
}
function parseSize(s) {
  const m = /^(\d+)x(\d+)$/.exec(String(s || '1920x1040'));
  if (!m) throw new Error('--size must look like 1920x1040');
  return [+m[1], +m[2]];
}
async function openPage(pw, file, opt) {
  const [w, h] = parseSize(opt.size);
  const browser = await pw.chromium.launch({ executablePath: chromePath(pw, opt.chrome), args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message + ' @ ' + ((e.stack || '').split('\n')[1] || '').trim()));
  page.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await page.addInitScript('window.CF_SIZE=' + JSON.stringify([w, h]));
  // optional hook: a JSON file your film reads from window.DATA (art, text, numbers)
  if (opt.data) await page.addInitScript('window.DATA=' + fs.readFileSync(opt.data, 'utf8'));
  await page.goto('file:///' + path.resolve(file).replace(/\\/g, '/'));
  await page.waitForFunction(() => window.ready, null, { timeout: +(opt.timeout || 20000) }).catch(() => errs.push('ready timeout: the page never set window.ready'));
  return { browser, page, errs, w, h };
}
module.exports = { loadPlaywright, chromePath, parseArgs, parseSize, openPage };
