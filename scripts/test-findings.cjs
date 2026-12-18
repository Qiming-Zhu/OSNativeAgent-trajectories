const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = (process.env.PROJECT_URL || 'http://127.0.0.1:8766').replace(/\/$/, '');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    args: ['--no-sandbox']
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    let fetches = 0;
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/data/dynamicworld-results.json')) fetches++;
      return url.origin === new URL(base).origin ? route.continue() : route.abort();
    });
    await page.goto(base + '/#scene=home_repair&task=v4_t036');
    await page.waitForURL('**/demo/#scene=home_repair&task=v4_t036');
    assert.equal(fetches, 0);
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    const panel = page.locator('#findings');
    await panel.waitFor();
    assert.equal(fetches, 1);
    assert.equal(await panel.getByRole('link').getAttribute('href'), 'data/dynamicworld-results.json');
    assert.deepEqual(await panel.locator('label small').allTextContents(),
      ['19 tasks', '22 tasks', '23 tasks', '24 tasks']);
    const choices = panel.getByRole('radio');
    const rates = () => panel.locator('dd').allTextContents();
    const systems = [
      ['82.5%', '59.6%', '49.1%'], ['78.8%', '43.9%', '24.2%'],
      ['76.8%', '55.1%', '13.0%'], ['76.4%', '31.9%', '4.2%']
    ];
    const ablations = [
      ['82.5%', '78.9%', '78.9%', '84.2%'], ['78.8%', '68.2%', '68.2%', '68.2%'],
      ['76.8%', '43.5%', '65.2%', '73.9%'], ['76.4%', '54.2%', '75.0%', '54.2%']
    ];
    assert.deepEqual(await rates(), systems[3]);
    await choices.nth(3).press('ArrowLeft');
    assert.deepEqual(await rates(), systems[2]);
    await page.locator('#tab-mini').click();
    assert.deepEqual(await rates(), systems[2]);
    for (const [mode, scores] of [['Ablations', ablations], ['Systems', systems]]) {
      await panel.getByRole('button', { name: mode }).click();
      if (mode === 'Ablations') assert.match(await panel.innerText(), /three-run mean.*ran once/);
      for (const width of [320, 390, 768, 810, 1024, 1440]) {
        await page.setViewportSize({ width, height: 920 });
        for (const [i, values] of scores.entries()) {
          await choices.nth(i).check();
          assert.deepEqual(await rates(), values);
          assert(await panel.evaluate(el => el.scrollWidth <= el.clientWidth), mode + ' overflow at ' + width);
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log('PASS Table 3 results, ablations, keyboard, six widths and shared data loading');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
