const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = (process.env.PROJECT_URL || 'http://127.0.0.1:8766').replace(/\/$/, '');
const output = path.join(__dirname, '..', 'preview');

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true,
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 },
    permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  const errors = [], failures = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
  // Browser QA uses the supplied local server; external links are never opened.
  await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
  try {
    await page.goto(`${base}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.title(), 'OS-Native Agents: Autonomous Task Management in the Dynamic Mobile World');
    const pdf = await page.request.get(base + '/paper.pdf');
    assert(pdf.ok() && (await pdf.body()).toString('ascii',0,5) === '%PDF-');
    assert.equal(await page.locator('.actions a[href="paper.pdf"]').count(), 1);
    assert.equal(await page.locator('meta[name="citation_author"]').count(), 7);
    for (const [i, arrival] of ['12:30','13:00','13:30'].entries()) {
      await page.locator('.trip-controls button').nth(i).click();
      assert.deepEqual(await page.locator('[data-arrival]').allTextContents(), [arrival, arrival]);
      assert.equal(await page.locator('#flight').textContent(), i < 2 ? 'CA1234' : 'CA5678');
    }
    for (const [index, label] of ['Flight update', 'Travel task', 'Native capabilities', 'Native trust'].entries()) {
      const control = page.locator('.framework-controls button').nth(index);
      await control.click();
      assert.equal(await control.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.architecture-caption strong').textContent(),label + '. ');
      const box = await page.locator('.focus-box').boundingBox();
      const image = await page.locator('.architecture-link img').boundingBox();
      assert(box.width > 0 && box.height > 0 && box.x >= image.x && box.y >= image.y &&
        box.x + box.width <= image.x + image.width && box.y + box.height <= image.y + image.height);
    }
    await page.locator('.framework-controls button').first().click();
    await page.locator('#catalog').waitFor();
    await page.locator('#task-search').fill('refund payment');
    assert(await page.locator('#tasks').getByText('T072', {exact:true}).isVisible());
    await page.locator('#task-search').fill('退款 T072');
    assert.equal(await page.locator('.task-row').count(), 1);
    await page.locator('#chinese').check();
    assert.match(await page.locator('.task-title b').textContent(), /退款/);
    await page.locator('#chinese').uncheck();
    await page.locator('#application').selectOption('Health');
    assert.equal(await page.locator('.no-tasks').count(), 1);
    await page.locator('#reset-catalog').click();
    await page.locator('#only-replays').check();
    assert.equal(await page.locator('#task-count').textContent(), '21 of 88 tasks');
    const jumps = [];
    for (;;) {
      jumps.push(...await page.locator('a.task-replay').evaluateAll(links => links.map(l => l.href)));
      if (await page.locator('#next').isDisabled()) break;
      await page.locator('#next').click();
    }
    assert.equal(new Set(jumps).size, 21);
    await page.locator('#reset-catalog').click();
    await page.locator('#scenario').selectOption('home_repair');
    await page.locator('#challenge').selectOption('risk_privacy_decision');
    assert(await page.getByRole('link', {name:'Replay T036'}).isVisible());
    await page.locator('#reset-catalog').click();
    assert.equal(await page.locator('#task-count').textContent(), 'All 88 tasks');
    await page.locator('main details>summary').evaluateAll(s => s.forEach(item => item.parentElement.open = true));
    for (const image of await page.locator('main img:visible').all()) await image.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('main img')].every(image => image.complete && image.naturalWidth > 0));
    await page.locator('main details>summary').evaluateAll(s => s.forEach(item => item.parentElement.open = false));
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: path.join(output, 'project-desktop.png'), fullPage: true });
    const results = await (await page.request.get(`${base}/data/dynamicworld-results.json`)).json();
    for (const model of ['GPT-5.4-mini', 'Gemini 3.5 Flash', 'GPT-5.4']) {
      await page.getByRole('tab', { name: model, exact: true }).click();
      const expected = results.models[model];
      assert.equal(await page.locator('#challenge-rows .overall .score-number').first().textContent(), expected['OS-native'].success.toFixed(1));
      assert.equal(await page.locator('#result-rows tr').count(), 3);
      assert.equal(await page.locator('#success-gain').textContent(), `+${(expected['OS-native'].success - expected.MobileClaw.success).toFixed(1)} percentage points`);
      for (const name of ['OS-native', 'MobileClaw', 'MobileWorld']) {
        const row = page.locator(`#challenge-rows [data-system="${name}"]`);
        const scores = [expected[name].success, ...expected[name].challenge_success];
        assert.deepEqual(await row.locator('.score-number').allTextContents(), scores.map(value => value.toFixed(1)));
        assert.deepEqual(await row.locator('.score-track i').evaluateAll(bars => bars.map(bar => bar.style.width)), scores.map(value => `${value}%`));
        assert.equal(await row.locator('.score-sd').textContent(), `± ${expected[name].success_sample_sd.toFixed(1)}`);
      }
      // Both analyses use GPT-5.4 for every selected model tab.
      assert.deepEqual(await page.locator('.event-table tbody tr').evaluateAll(rows => rows.map(row => [...row.cells].map(cell => cell.textContent))),
        results.event_success.groups.map(row => [row.events, String(row.tasks), ...['OS-native', 'MobileClaw', 'MobileWorld'].map(system => row[system].toFixed(1))]));
      assert.deepEqual(await page.locator('.continuation-table tbody tr').evaluateAll(rows => rows.map(row => [...row.cells].map(cell => cell.textContent))),
        ['OS-native', 'MobileClaw', 'MobileWorld'].map(system => [system, ...['initial', 'full', 'kept'].map(phase => results.continuation_success.systems[system][phase].toFixed(1))]));
    }
    await page.getByRole('tab', { name: 'GPT-5.4', exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#tab-mini').getAttribute('aria-selected'), 'true');
    await page.keyboard.press('End');
    assert.equal(await page.locator('#tab-gemini').getAttribute('aria-selected'), 'true');
    await page.keyboard.press('Home');
    assert.equal(await page.locator('#tab-full').getAttribute('aria-selected'), 'true');
    await page.getByRole('button', { name: 'Copy BibTeX citation' }).click();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /@misc\{zhu2026osnative/);
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => scrollTo(0, 0));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width}px page overflow`);
      if (width === 390) await page.screenshot({ path: path.join(output, 'project-mobile.png'), fullPage: true });
    }
    await page.setViewportSize({width:1440,height:1000});
    const stories = await (await page.request.get(`${base}/data/stories.json`)).json();
    assert.equal(stories.stories.length, 4);
    await page.locator('#story-showcase[data-ready=true]').waitFor();
    assert.equal(await page.locator('[role="tab"][aria-controls="story-panel"][aria-selected="true"]').textContent(), 'Refund and replacement');
    await page.locator('.reveal').click();
    await page.locator('.story-play').click();
    assert.equal(await page.locator('#story-showcase').getAttribute('data-step'), '92');
    await page.locator('.story-play').click();
    assert.equal(await page.locator('.story-play').getAttribute('aria-pressed'), 'false');
    await page.goto(base + '/#showcase/home_repair/112');
    await page.locator('#story-showcase[data-step="112"]').waitFor();
    assert.match(await page.locator('.story-link').getAttribute('href'), /home_repair\/112/);
    const deepLinks = [], insights = [];
    for (const story of stories.stories) {
      await page.getByRole('tab', {name:story.title,exact:true}).click();
      await page.locator('.reveal').click();
      insights.push(await page.locator('.story-insight a').getAttribute('href'));
      const scene = await (await page.request.get(`${base}/data/${story.id}.json`)).json();
      const taskIds = story.task.split('–').map(id => id.replace('T', 'v4_t'));
      const score = lane => `${scene.lanes[lane].scores.filter(item => taskIds.includes(item.task_id) && item.score === 1).length}/${taskIds.length}`;
      assert.equal(await page.locator('.story-task').textContent(), `${story.task} · OS-native ${score('native')} · MobileClaw ${score('claw')}`);
      for (const [i, moment] of story.moments.entries()) {
        await page.locator('.story-moment').nth(i).click();
        assert.equal(await page.locator('#story-showcase').getAttribute('data-step'), String(moment.step));
        assert.equal(await page.locator('.story-mode').textContent(), { gui: 'GUI action', native: 'Native interface', event: 'System event' }[moment.mode]);
        if (moment.mode === 'gui') {
          assert(moment.image && moment.image_sha256);
          const step = scene.lanes.native.steps.find(s => s.index === moment.step);
          assert.equal(moment.capture_kind, 'archived_tool_screenshot');
          assert.equal(moment.image_sha256, step.image_sha256);
          assert.equal(await page.locator('.story-current img').getAttribute('src'), step.image);
          await page.waitForFunction(() => [...document.querySelectorAll('.story-evidence img')].every(img => img.complete && img.naturalWidth > 0));
          assert.match(await page.locator('.story-capture').textContent(), /Phone screenshot from the original run/);
        } else {
          assert.equal(await page.locator('.story-record').count(), 1);
          assert.equal(await page.locator('.story-phone').count(), 0);
          if (moment.mode === 'event') {
            const step = scene.lanes.native.steps.find(step => step.index === moment.step);
            assert.equal(step.details.source, 'notification');
            assert.deepEqual(moment.source, step.source);
            assert.equal(await page.locator('.record-reference').textContent(), `Event ID: ${step.details.event_id}`);
            assert.match(await page.locator('.story-capture').textContent(), /Notification from the recorded run/);
          } else {
            assert.match(await page.locator('.story-capture').textContent(), /Original tool return/);
          }
        }
        deepLinks.push({href:await page.locator('.story-open').getAttribute('href'),scene:story.id,native:moment.step});
      }
    }
    await page.getByRole('tab', {name:'Home repair',exact:true}).focus();
    await page.keyboard.press('End');
    assert.equal(await page.locator('#story-tab-cross_district_course').getAttribute('aria-selected'), 'true');
    await page.keyboard.press('Home');
    assert.equal(await page.locator('#story-tab-evening_errands').getAttribute('aria-selected'), 'true');
    for (const href of insights) {
      const params = new URL(href, base).hash.slice(1);
      const stage = new URLSearchParams(params).get('stage');
      await page.goto(base + '/' + href);
      await page.waitForFunction(stage => state.stage === stage, stage, {timeout: 6000});
      if (stage === 'target_cancelled') {
        assert.equal(await page.evaluate(() => filtered('claw')[state.positions.claw].index), 133);
      }
    }
    for (const link of deepLinks) {
      await page.goto(`${base}/${link.href}`);
      await page.waitForFunction(link => state.data?.id === link.scene && filtered('native')[state.positions.native]?.index === link.native, link);
      assert.equal(await page.evaluate(() => filtered('native')[state.positions.native].index), link.native);
      assert.match(await page.locator('#native .lane-model').textContent(), /gpt-5.4/);
    }
    await page.setViewportSize({ width: 1600, height: 1100 });
    await page.goto(`${base}/demo/#scene=home_repair&stage=maya_repair_complete&filter=all`);
    await page.locator('#native .step-title').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(output, 'demo-desktop.png'), fullPage: true });
    await page.goto(`${base}/#scene=home_repair&task=v4_t036`);
    await page.waitForURL('**/demo/#scene=home_repair&task=v4_t036');
    await page.locator('#native .step-title').waitFor();
    assert.equal(await page.locator('[data-task="v4_t036"]').getAttribute('aria-pressed'), 'true');
    for (const href of jumps) {
      const id = new URLSearchParams(new URL(href).hash.slice(1)).get('task');
      await page.goto(href);
      await page.waitForFunction(id => state.task === id, id, {timeout: 5000});
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(failures, []);
    console.log(`PASS: paper results, three model tabs, four scenarios and ${deepLinks.length} source-bound moments, keyboard navigation, citation copy, 320/390px layouts, preprint, task search, 21 task replays and old deep links.`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
