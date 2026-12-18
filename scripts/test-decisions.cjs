// Local interaction and provenance checks. The two lanes have independent step IDs.
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = (process.env.PROJECT_URL || 'http://127.0.0.1:8766').replace(/\/$/,'');
const scenarios = [
  ['evening_errands', 1, ['other_refund','target_cancelled','target_refunded'], [[68,133],[92,175]]],
  ['airport_coordination', 0, ['establish_c58','return_cancelled'], [[70,270]]],
  ['home_repair', 1, ['helper_still_working','helper_finished'], [[112,351]]],
  ['cross_district_course', 0, ['official_course_cancelled','late_b_confirmation'], [[65,185],[null,201]]],
];
(async()=>{
  const browser = await chromium.launch({headless:true, args:['--no-sandbox'],
    ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  try {
    const context = await browser.newContext({reducedMotion:'reduce'});
    const page = await context.newPage();
    const errors = [], links = new Map();
    page.on('pageerror', e => errors.push(e.message));
    await page.context().route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ?
      route.continue() : route.abort());
    await page.goto(base + '/', {waitUntil:'networkidle'});
    const flight = page.locator('.trip-run');
    await flight.click();
    assert.equal(await page.locator('#flight').textContent(), 'CA1234');
    await page.locator('.trip-controls button').nth(1).click();
    assert.equal(await flight.getAttribute('aria-pressed'), 'false');
    await flight.click();
    await page.locator('.trip-art[data-phase="1"]').waitFor({timeout:10000});
    await page.locator('.trip-art[data-phase="2"]').waitFor({timeout:10000});
    assert.equal(await page.locator('#flight').textContent(), 'CA5678');
    assert.equal(await flight.getAttribute('aria-pressed'), 'false');
    await page.locator('.actions a.primary').click();
    const checkFit = async (width, id) => {
      assert(await page.locator('.decision').evaluate(el =>
        el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth &&
        [...el.querySelectorAll('.update-note,.choice')].every(x=>x.scrollWidth <= x.clientWidth)), width + ' overflow in ' + id);
    };
    const scenes = await Promise.all(scenarios.map(async ([id]) => (await page.request.get(base + '/data/' + id + '.json')).json()));
    for (const width of [320,390,768,901,1024,1440]) {
      await page.setViewportSize({width,height:844});
      for (const [i,[id,right,stages,steps]] of scenarios.entries()) {
        const times = stages.map(key => scenes[i].stages.find(s => s.id === key).at.slice(11,16));
        await page.locator('#story-tab-' + id).click();
        await page.locator('.back-to-case').click();
        assert(await page.locator('.decision').isVisible());
        assert(!await page.locator('.story-task').isVisible());
        assert(!await page.locator('.verdict').isVisible());
        assert.deepEqual(await page.locator('.update time').allTextContents(),times.slice(0,2));
        await checkFit(width,id);
        await page.locator('.choice').nth(1-right).click();
        assert.equal(await page.locator('.verdict').getAttribute('data-correct'),'false');
        await page.locator('.reset-choice').click();
        assert.deepEqual(await page.locator('.update time').allTextContents(),times.slice(0,2));
        await page.locator('.choice').nth(right).press('Enter');
        assert.equal(await page.locator('.verdict').getAttribute('data-correct'),'true');
        assert.deepEqual(await page.locator('.update time').allTextContents(),times);
        await checkFit(width,id);
        const targets = await page.locator('.decision-links a').evaluateAll(nodes => nodes.map(a=>a.href));
        assert.equal(targets.length,steps.length);
        targets.forEach((url, j) => links.set(url,[id,steps[j]]));
        await page.locator('.reveal').click();
        assert(await page.locator('.story-visual').isVisible());
        await page.locator('.back-to-case').click();
        assert(await page.locator('.verdict').isVisible());
        assert.equal(new URL(page.url()).hash, '#showcase/' + id);
      }
    }
    await page.reload({waitUntil:'networkidle'});
    assert(await page.locator('#story-showcase[data-view=question][data-scene=cross_district_course]').isVisible());
    const viewer = await page.context().newPage();
    assert.equal(links.size,6);
    for (const [url,[id,indices]] of links) {
      await viewer.goto(url);
      const expected = new URLSearchParams(new URL(url).hash.slice(1)).get('stage');
      await viewer.waitForFunction(([id,stage])=>state.data?.id===id && state.stage===stage,[id,expected],{timeout:5000});
      const actual = await viewer.evaluate(()=>['native','claw'].map(key=>filtered(key)[state.positions[key]]?.index ?? null));
      assert.deepEqual(actual,indices,url);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS: flight playback, 4 choices with both outcomes at 6 widths, recorded times, 6 bilateral links and question permalinks.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
