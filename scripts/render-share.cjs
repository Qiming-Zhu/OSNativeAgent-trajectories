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
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({content: '.site-header{position:static}'});
    await page.locator('.timeline').screenshot({path:path.resolve(__dirname,'../assets/figures/task-timeline.png')});
    await page.evaluate(() => {
      window.scrollTo(0,0);
      const brand = document.querySelector('.wordmark');
      const chip = document.querySelector('.venue');
      chip.replaceChildren(brand.querySelector('img'), chip.querySelector('span'));
      document.querySelector('.why-os').remove();
      document.querySelector('.abstract').textContent = 'Why does the agent need the OS?';
    });
    await page.addStyleTag({content:`
      .site-header,.authors,.affiliations,.actions,.trip figcaption,.summary-band,.body-sections,.footer{display:none}
      .hero{width:1100px;height:630px;padding:0;grid-template-columns:55% 45%}
      .venue{font-size:16px;letter-spacing:2px;margin-bottom:36px}
      .venue:before{display:none}.venue img{margin-right:5px;width:40px}
      h1{font-size:80px}
      .subtitle{font-size:38px;margin-top:30px}
      .abstract{font-weight:620;font-size:29px;letter-spacing:-.035em;color:var(--teal);margin:34px 0 0}
    `});
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({path:path.resolve(__dirname,'../assets/figures/os-native-agents.png')});
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
