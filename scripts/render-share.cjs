// Generate the link preview from the same Figure 1 artwork as the homepage.
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.PROJECT_URL || 'http://127.0.0.1:8766/';

(async () => {
  const browser = await chromium.launch({
    headless: true, ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {}),
  });
  try {
    const page = await browser.newPage({viewport:{width:1200, height:630}});
    await page.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
    await page.goto(base, {waitUntil:'networkidle'});
    await page.locator('#story-showcase[data-view="question"]').waitFor();
    const layout = await page.addStyleTag({content:`
      .body-sections{width:1200px;max-width:none}
      .decision{--pad:44px;min-height:398px;grid-template-columns:48% 52%}
      .decision-title{font-size:38px}
      .decision-label{font-size:14px}
      .decision-request{font-size:19px;line-height:1.5}
      .response{padding-top:22px}
      .decision-actions{display:none}
      .choice{font-size:17px}
      .update-note{padding-block:25px}
      .update-item strong,.update-state strong{font-size:20px}
      .update-note svg{width:68px;height:68px}
      .update-state span,.update-item small{font-size:14px}
      .site-header{position:static}
    `});
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#story-panel').screenshot({path:path.resolve(__dirname,'../assets/figures/refund-decision.png')});
    await layout.evaluate(style => style.remove());
    await page.evaluate(() => {
      window.scrollTo(0,0);
      const brand = document.querySelector('.wordmark');
      const chip = document.querySelector('.preprint');
      chip.replaceChildren(brand.querySelector('img'), 'DynamicWorld', chip.querySelector('span'));
      document.querySelector('.abstract').textContent = 'Delegate once. Stay on track.';
    });
    await page.addStyleTag({content:`
      .site-header,.authors,.affiliations,.actions,.trip figcaption,.summary-band,.body-sections,.footer{display:none}
      .hero{width:1100px;height:630px;padding:0;grid-template-columns:55% 45%}
      .preprint{font-size:16px;letter-spacing:2px;margin-bottom:36px}
      .preprint:before{display:none}.preprint img{margin-right:5px;width:40px}
      h1{font-size:80px}
      .subtitle{font-size:38px;margin-top:30px}
      .abstract{font-weight:620;font-size:29px;letter-spacing:-.035em;color:var(--teal);margin:34px 0 0}
    `});
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({path:path.resolve(__dirname,'../assets/figures/os-native-agents.png')});
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
