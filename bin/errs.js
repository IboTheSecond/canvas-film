#!/usr/bin/env node
// canvas-film errs film.html [--at 1,5,10]  : load the page, render a few frames, print every page error. Exit 1 if any.
const { loadPlaywright, parseArgs, openPage } = require('./_shared.js');
const argv = process.argv.slice(2); if (argv[0] === 'errs') argv.shift();
const { pos, opt } = parseArgs(argv);
if (!pos[0]) { console.error('usage: canvas-film errs film.html [--at 1,5,10]'); process.exit(2); }
(async () => {
  const { browser, page, errs } = await openPage(loadPlaywright(), pos[0], opt);
  for (const t of String(opt.at || '0,1,3').split(',').map(Number)) {
    try { await page.evaluate(t => window.render(t), t); } catch (e) { errs.push('render(' + t + '): ' + e.message.split('\n')[0]); }
  }
  console.log(JSON.stringify(errs, null, 1)); await browser.close(); process.exit(errs.length ? 1 : 0);
})().catch(e => { console.error(e.message || e); process.exit(1); });
