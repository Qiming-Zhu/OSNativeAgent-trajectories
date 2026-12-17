/* Run against an exported bundle; never touches a phone, model or source trace. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = (process.env.SHOWCASE_URL || 'http://127.0.0.1:8766/demo').replace(/\/$/, '');
const output = path.join(__dirname, '..', 'preview');
const assetBase = new URL('../', base.replace(/\/$/, '') + '/').href.replace(/\/$/, '');

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true,
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
  const errors = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => requests.push(r.url()));
  try {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(base + '/');
    await page.locator('#native .step-title').waitFor();
    const featured = await (await page.request.get(`${assetBase}/data/stories.json`)).json();
    const first = featured.stories[0];
    assert.equal(await page.locator('#native .kind').textContent(), `STEP ${first.moments[first.default].step}`);
    assert.equal(await page.locator('#native .moment-caption').textContent(), first.moments[first.default].caption);
    await page.getByRole('button', {name:'Copy link'}).click();
    await page.waitForSelector('#copy-link:has-text("Copied")');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), page.url());
    await page.locator('#outcomes-toggle').click();
    assert(await page.locator('#outcomes').isVisible());
    await page.locator('#score-table .task-jump').first().click();
    assert.equal(await page.evaluate(() => state.task), 'v4_t072');
    assert(await page.locator('#outcomes').isHidden());
    for (const key of ['native', 'claw']) {
      const pass = await page.evaluate(k => state.data.lanes[k].scores.find(s => s.task_id === 'v4_t072').score, key);
      assert.equal(await page.locator(`#${key} .score-pill`).textContent(), `T072 · ${pass ? 'Pass' : 'Fail'} ↗`);
    }
    await page.goto(base + "/#scene=home_repair");
    await page.waitForFunction(() => state.data?.id === 'home_repair');
    await page.locator('#native .step-title').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const catalog = await (await page.request.get(`${assetBase}/data/catalog.json`)).json();
    assert.equal(await page.locator('.case-button').count(), catalog.length);
    assert.equal(await page.locator('#score-table tbody tr').count(), 6);
    assert.equal(await page.locator('#stages [data-stage="maya_ambiguous_lamp"]').count(), 0);
    assert.equal(await page.locator('.empty').count(), 0);
    assert.match(await page.locator('#stage-tag').innerText(), /16:01–16:02/);
    await page.locator('#event-source > summary').click();
    assert.match(await page.locator('#stage-context').innerText(), /短信背景[\s\S]*床头灯一直闪[\s\S]*用户委托[\s\S]*亮度恢复到修之前/);
    await page.getByRole('button', { name: 'Guide' }).click();
    assert(await page.locator('#about').isVisible());
    assert.match(await page.locator('#about').textContent(), /这是精选案例，不代表完整基准/);
    await page.getByRole('button', { name: 'Guide' }).click();

    // Independent controls must not advance the other agent.
    const nativeBefore = await page.locator('#native .step-count').innerText();
    await page.getByRole('button', { name: 'MobileClaw next step', exact: true }).click();
    assert.equal(await page.locator('#native .step-count').innerText(), nativeBefore);
    assert.match(await page.locator('#claw .step-count').innerText(), /^2 /);

    // Dragging the slider must preserve pointer capture and keyboard focus.
    const range = page.locator('#native input[type=range]');
    await range.focus();
    await page.keyboard.press('ArrowRight');
    assert(await range.evaluate(el => document.activeElement === el));
    assert.equal(await range.inputValue(), '1');
    await page.locator('#next-event').click();
    assert.equal(await page.evaluate(() => state.stage), 'establish_c26');
    await page.keyboard.press('[');
    assert.equal(await page.evaluate(() => state.stage), 'establish_c25');
    // Go directly to a source-bound GUI step; verify both native result and real image.
    const data = await (await page.request.get(`${assetBase}/data/home_repair.json`)).json();
    assert.equal(data.tasks.length, 6);
    assert.match(await page.locator('#task-count').innerText(), /6 tasks/);
    await page.locator('[data-task="v4_t031"]').click();
    assert(page.url().includes('task=v4_t031'));
    assert.match(await page.locator('#task-request').innerText(), /亮度恢复到修之前/);
    assert(await page.locator('#stages [data-stage="maya_repair_complete"]').count());
    assert.equal(await page.locator('#stages [data-stage="helper_finished"]').count(), 0);
    await page.locator('#stages [data-stage="maya_repair_complete"]').click();
    assert(await page.locator('#native .task-badge:not(.contextual)').count());
    assert(await page.locator('#claw .task-badge.contextual').count());
    await page.reload();
    await page.locator('#native .step-title').waitFor();
    assert.equal(await page.locator('[data-task="v4_t031"]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-task="all"]').click();
    const stories = (await (await page.request.get(`${assetBase}/data/stories.json`)).json()).stories;
    const home = stories.find(s => s.id === 'home_repair');
    const focus = home.moments[home.default];
    await page.goto(`${assetBase}/${focus.href}`);
    await page.waitForFunction(index => filtered('native')[state.positions.native]?.index === index, focus.step);
    await page.locator('#claw .screen-wrap img').waitFor();
    await page.waitForFunction(() => document.querySelector('#claw .screen-wrap img')?.naturalWidth > 0);
    await page.evaluate(() => document.fonts.ready);
    const left = await page.locator('#native').boundingBox();
    const right = await page.locator('#claw').boundingBox();
    assert(Math.abs(left.y - right.y) < 2 && right.x >= left.x + left.width, 'Agents must be side by side');
    assert.equal(await page.locator('.visual-stage').count(), 2);
    for (const key of ['native', 'claw']) {
      const step = await page.evaluate(key => filtered(key)[state.positions[key]], key);
      const src = await page.locator(`#${key} .screen-wrap img`).getAttribute('src');
      assert.equal(src, step.image);
      const bytes = await (await page.request.get(`${assetBase}/${src}`)).body();
      assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'), step.image_sha256);
      assert.equal(step.image_capture_kind, key === 'native' ? 'archived_tool_screenshot' : 'archived_after_action');
    }
    await page.screenshot({ path: path.join(output, 'comparison-desktop.png'), fullPage: true });
    const deepLink = page.url();
    await page.reload();
    await page.locator('#claw .screen-wrap img').waitFor();
    const hashParams = url => [...new URLSearchParams(new URL(url).hash.slice(1))].sort();
    assert.deepEqual(hashParams(page.url()), hashParams(deepLink));
    await page.locator('#claw').getByRole('button', { name: 'Enlarge screenshot' }).click();
    assert(await page.locator('#image-dialog').isVisible());
    await page.keyboard.press('Escape');
    assert(!(await page.locator('#image-dialog').isVisible()));

    // Hostile trace strings must stay text (no script/HTML execution).
    await page.evaluate(() => {
      const step = state.data.lanes.native.steps.find(s => s.stage === state.stage);
      step.message = '<img src=x onerror="window.traceExecuted=true">';
      state.positions.native = 0;
      renderLane('native');
    });
    assert.equal(await page.locator('#native .step-message img').count(), 0);
    assert.equal(await page.evaluate(() => window.traceExecuted), undefined);
    await page.reload();
    await page.locator('#claw .screen-wrap img').waitFor();

    // Filtering resets cursors; changing the case resets the stage and scores.
    await page.locator('#filter').selectOption('actions');
    assert.match(await page.locator('#native .kind').innerText(), /^STEP \d+$/);
    for (const {id} of catalog) {
      if (catalog.length > 1) await page.locator(`.case-button[data-id="${id}"]`).click();
      else await page.goto(base);
      await page.waitForFunction(id => state.data?.id === id, id);
      assert.equal(await page.locator('#score-table tbody tr').count(), await page.evaluate(() => state.data.tasks.length));
      assert.equal(await page.locator('#filter').inputValue(), 'all');
      assert(await page.evaluate(() => state.data.stages.every(s => eventGuides[s.id]?.length === 2)));
      assert(await page.evaluate(() => state.data.tasks.every(t => taskNames[t.task_id])));
    }
    await page.locator('#speed').selectOption('500');
    await page.getByRole('button', { name: 'Play both trajectories', exact: true }).click();
    await page.waitForFunction(() => state.positions.claw > 0);
    await page.getByRole('button', { name: 'Pause playback', exact: true }).click();

    // Continue into the next event, preserving each lane's own action sequence.
    const nextStage = await page.evaluate(() => {
      state.positions.native = filtered('native').length - 1;
      state.positions.claw = filtered('claw').length - 1;
      renderLane('native'); renderLane('claw');
      return state.data.stages[state.data.stages.findIndex(s => s.id === state.stage) + 1].id;
    });
    await page.getByRole('button', { name: 'Play both trajectories', exact: true }).click();
    await page.waitForFunction(id => state.stage === id, nextStage);
    assert(await page.evaluate(() => state.timer !== null));
    await page.getByRole('button', { name: 'Pause playback', exact: true }).click();
    // Stop at the scene's real end, including an event with no subject steps.
    await page.evaluate(() => {
      selectStage(state.data.stages.at(-1).id);
      for (const key of ['native','claw']) state.positions[key] = Math.max(0, filtered(key).length - 1);
    });
    await page.getByRole('button', { name: 'Play both trajectories', exact: true }).click();
    await page.waitForFunction(() => state.timer === null);

    await page.goto(`${base}/#scene=home_repair&stage=maya_ambiguous_lamp&n=0&c=0`);
    await page.waitForFunction(() => state.stage === 'establish_c25');
    assert.equal(await page.locator('.empty').count(), 0);
    assert.match(await page.locator('#stage-raw').textContent(), /maya_ambiguous_lamp[\s\S]*establish_c25/);
    await page.goto(deepLink);
    await page.locator('#claw .screen-wrap img').waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(output, 'comparison-mobile.png'), fullPage: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.equal(await page.locator('.lanes .lane').count(), 2);
    await page.locator('#lane-switch [data-lane=claw]').click();
    assert(await page.locator('#native').isHidden());
    assert(await page.locator('#claw').isVisible());
    await page.locator('#lane-switch [data-lane=both]').click();
    assert(await page.locator('#native').isVisible());
    await page.locator('#task-select').selectOption('v4_t031');
    assert.equal(await page.evaluate(() => state.task), 'v4_t031');
    await page.locator('#stage-select').selectOption('maya_repair_complete');
    assert.equal(await page.evaluate(() => state.stage), 'maya_repair_complete');
    // The guide must open the recorded purchase screen.
    await page.locator('.case-button[data-id="evening_errands"]').click();
    await page.waitForFunction(() => state.data?.id === 'evening_errands');
    const evening = stories.find(s => s.id === 'evening_errands');
    const purchase = evening.moments[evening.default];
    await page.getByRole('button', {name:purchase.label,exact:true}).click();
    assert.equal(await page.locator('#native .visual-stage img').getAttribute('src'), purchase.image);
    assert.equal(await page.locator('#stage-title').textContent(), '目标订单退款到账');
    assert.match(await page.locator('#stage-context').textContent(), /目标转换头订单/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    assert(requests.every(url => url.startsWith('data:') || new URL(url).origin === new URL(base).origin), 'No runtime CDN or external requests');
    const result = { passed: true, cases: catalog.length, desktop: '1600 × 1100', mobile: '390 × 844',
      checks: ['featured entry', 'clipboard link', 'score navigation', 'keyboard scrubbing', 'English event summaries',
        'mobile lane focus and event navigation', 'six task selectors', 'task-scoped timeline', 'exact vs context badges', 'task deep-link reload',
        'both original screenshot hashes', 'source screenshot', 'independent step navigation', 'deep-link reload', 'image dialog',
        'untrusted trace rendered as text', 'case switching', 'filters', 'play/pause/end', 'merged opening and legacy link',
        'purchase guide and screenshot', 'readable event context',
        'no horizontal overflow', 'zero browser errors', 'no external requests'] };
    fs.writeFileSync(path.join(output, 'browser-validation.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
