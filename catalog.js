'use strict';

// The catalog carries only public task metadata. The selected runs live in demo/.
(() => {
  const root = document.getElementById('catalog');
  const get = id => document.getElementById(id);
  const q = get('task-search'), scenario = get('scenario'), app = get('application'), challenge = get('challenge');
  const names = {
    event_timing: 'Timely action', adaptation_replanning: 'Plan adaptation',
    intent_clarification: 'Intent clarification', information_integration: 'Information integration',
    risk_privacy_decision: 'Authorized execution', basic_execution_control: 'Routine execution'
  };
  const source = 'https://github.com/FreedomIntelligence/OSNativeAgent/tree/paper-release/benchmark/scenarios/';
  const replay = get('only-replays'), chinese = get('chinese');
  const batch = 6;
  const available = new Set([...document.querySelectorAll('p.story-fallback a')].map(a => new URLSearchParams(a.hash.slice(1)).get('scene')));
  let page = 0, tasks = [];
  const element = (tag, text, cls) => {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  function taskRow(task) {
    const line = element('div', '', 'task-line');
    const row = element('a', '', 'task-row');
    row.href = source + task.scene.id + '/tasks/' + task.id + '/';
    const description = element('span', '', 'task-title');
    const heading = element('b', chinese.checked ? task.original : task.title);
    heading.lang = chinese.checked ? 'zh-CN' : 'en';
    description.append(heading, element('small', task.scene.name + '  ·  ' + task.apps.join(' / ')));
    row.title = chinese.checked ? task.title : task.original;
    const arrow = element('span', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    row.append(element('span', task.id, 'task-id'), description, element('span', names[task.challenge], 'task-type'), arrow);
    line.append(row);
    if (available.has(task.scene.id)) {
      const jump = element('a', 'Replay ↗', 'task-replay');
      jump.href = 'demo/#scene=' + task.scene.id + '&task=v4_' + task.id.toLowerCase();
      jump.setAttribute('aria-label', 'Replay ' + task.id);
      line.append(jump);
    }
    return line;
  }
  function render() {
    const tokens = q.value.toLowerCase().trim().split(/\s+/);
    const filtered = tasks.filter(task =>
      (!replay.checked || available.has(task.scene.id)) &&
      (!scenario.value || task.scene.id === scenario.value) &&
      (!app.value || task.apps.includes(app.value)) &&
      (!challenge.value || task.challenge === challenge.value) &&
      tokens.every(word => task.text.includes(word)));
    const total = filtered.length;
    get('task-count').textContent = total === tasks.length ? 'All ' + total + ' tasks' : total + ' of ' + tasks.length + ' tasks';
    get('reset-catalog').hidden = !replay.checked && ![q, scenario, app, challenge].some(el => el.value);
    get('tasks').replaceChildren(...filtered.slice(page * batch, (page + 1) * batch).map(taskRow));
    if (!total) get('tasks').append(element('p', 'No matching tasks. Try a different search or clear the filters.', 'no-tasks'));
    get('paging').hidden = total <= batch;
    get('page-count').textContent = (page + 1) + ' / ' + Math.ceil(total / batch);
    get('back').disabled = page === 0;
    get('next').disabled = (page + 1) * batch >= total;
  }
  fetch('data/tasks.json', {cache:'no-cache'}).then(r => {
    if (!r.ok) throw new Error('Missing catalog');
    return r.json();
  }).then(data => {
    tasks = data.scenarios.flatMap(scene => scene.tasks.map(task => ({
      ...task, scene, text: [task.id, task.title, task.original, scene.id, scene.name, names[task.challenge], ...task.apps].join(' ').toLowerCase()
    })));
    for (const scene of [...data.scenarios].sort((a,b) => a.name.localeCompare(b.name))) scenario.add(new Option(scene.name, scene.id));
    for (const name of [...new Set(tasks.flatMap(task => task.apps))].sort()) app.add(new Option(name, name));
    for (const [id, label] of Object.entries(names)) challenge.add(new Option(label, id));
    for (const control of [q, scenario, app, challenge, replay]) {
      control.addEventListener('input', () => { page = 0; render(); });
    }
    chinese.addEventListener('input', render);
    get('reset-catalog').onclick = () => {
      replay.checked = false;
      q.value = scenario.value = app.value = challenge.value = '';
      page = 0; render(); q.focus();
    };
    const move = change => {
      page += change;
      render();
      if (root.getBoundingClientRect().top < 65) get('task-count').scrollIntoView({block:'start'});
    };
    get('back').onclick = () => move(-1);
    get('next').onclick = () => move(1);
    render(); root.hidden = false;
  }).catch(() => { root.hidden = true; }); // Static benchmark and JSON links always remain available.
})();
