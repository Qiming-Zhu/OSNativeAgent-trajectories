'use strict';

// Keep existing trajectory deep links usable after adding the paper homepage.
if (new URLSearchParams(location.hash.slice(1)).has('scene')) {
  location.replace(new URL(`demo/${location.hash}`, location.href));
} else {
  const systems = ['OS-native', 'MobileClaw', 'MobileWorld'];
  const tabs = [...document.querySelectorAll('[data-model]')];
  const models = tabs.map(tab => tab.dataset.model);
  let results;
  let selected = models[0];
  const render = model => {
    selected = model;
    if (!results) return;
    const rows = systems.map(name => ({name, ...results.models[model][name]}));
    tabs.forEach(tab => {
      const active = tab.dataset.model === model;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    document.querySelector('#result-panel').setAttribute('aria-labelledby', tabs.find(tab => tab.dataset.model === model).id);
    document.querySelectorAll('#challenge-rows tr').forEach((row, i) => {
      const scores = [rows[i].success, ...rows[i].challenge_success];
      row.querySelectorAll('td').forEach((cell, column) => {
        cell.querySelector('.score-number').textContent = scores[column].toFixed(1);
        cell.querySelector('.score-track i').style.width = `${scores[column]}%`;
      });
      row.querySelector('.score-sd').textContent = `± ${rows[i].success_sample_sd.toFixed(1)}`;
    });
    const body = document.querySelector('#result-rows');
    body.replaceChildren(...rows.map(row => {
      const tr = document.createElement('tr');
      if (row.name === systems[0]) tr.className = 'native';
      [row.name, row.calls_per_scenario.toFixed(2), row.reported_tokens_per_scenario, row.user_requests_per_scenario.toFixed(2)].forEach((value, i) => {
        const cell = document.createElement(i === 0 ? 'th' : 'td');
        if (i === 0) cell.scope = 'row';
        cell.textContent = value; tr.append(cell);
      });
      return tr;
    }));
    document.querySelector('#success-gain').textContent = `+${(rows[0].success - rows[1].success).toFixed(1)} percentage points`;
    document.querySelector('#call-reduction').textContent = `${((1 - rows[0].calls_per_scenario / rows[1].calls_per_scenario) * 100).toFixed(1)}% fewer`;
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => render(tab.dataset.model));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].focus(); render(tabs[next].dataset.model);
    });
  });
  window.paperResults = fetch('data/dynamicworld-results.json', {cache: 'no-cache'}).then(response => {
    if (!response.ok) throw new Error(`Result data: HTTP ${response.status}`);
    return response.json();
  });
  window.paperResults.then(data => { results = data; render(selected); }).catch(() => {
    const error = document.querySelector('#result-error');
    error.hidden = false;
    error.textContent = 'The interactive result data could not load. The GPT-5.4 results remain available below and all three models are listed in the result data.';
    tabs.forEach(tab => { tab.disabled = true; });
  });
  document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
    const original = button.textContent;
    const value = document.getElementById(button.dataset.copy).textContent;
    try { await navigator.clipboard.writeText(value); button.textContent = 'Copied'; }
    catch {
      const range = document.createRange(); range.selectNodeContents(document.getElementById(button.dataset.copy));
      const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
      button.textContent = 'Text selected';
    }
    setTimeout(() => { button.textContent = original; }, 2000);
  }));
}

// Figure 1 is an illustration. Each phase pairs the incoming update with the
// agent's resulting itinerary, not a synthetic trajectory or a live session.
(() => {
  const phases = [
    ['Booked', 'CA1234', '12:30', 'Booking confirmed', 'Pays through the app without a separate approval check.', 'Android asks you to approve payment before booking.'],
    ['Delayed 30 min', 'CA1234', '13:00', 'Still on schedule', 'Opens several screens to check the flight and send an update.', 'Calls the messaging app directly to share the new arrival time.'],
    ['Delayed 4 hours', 'CA5678', '13:30', 'Rebooked in time', 'Misses the delay between checks. Arrival slips to 16:30.', 'Android alerts the agent in time to rebook for 13:30.']
  ];
  const art = document.querySelector('.trip-art');
  const buttons = [...document.querySelectorAll('.trip-controls button')];
  function showPhase(i) {
    const [message, flight, arrival, decision, gui, note] = phases[i];
    buttons.forEach((tab, j) => tab.setAttribute('aria-pressed', String(j === i)));
    art.dataset.phase = i;
    document.getElementById('change').textContent = message;
    document.getElementById('flight').textContent = flight;
    document.querySelectorAll('[data-arrival]').forEach(span => { span.textContent = arrival; });
    document.getElementById('decision').textContent = decision;
    document.getElementById('gui-note').textContent = gui;
    document.getElementById('trip-note').textContent = note;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ['.flight', '.boarding', '.ok', '.message'].forEach((selector, index) => {
        const node = art.querySelector(selector);
        node.getAnimations().forEach(animation => animation.cancel());
        node.animate([{opacity:.35, translate:'0 6px'}, {opacity:1, translate:'0 0'}],
          {duration:320, delay:index * 150, fill:'backwards'});
      });
    }
  }
  const run = document.querySelector('.trip-run');
  let timer;
  function stop() {
    clearTimeout(timer);
    run.setAttribute('aria-pressed', 'false');
    run.title = 'Play the flight example';
  }
  function advance(i) {
    showPhase(i);
    if (i === phases.length - 1) return stop();
    timer = setTimeout(() => advance(i + 1), 6500);
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    stop(); showPhase(i);
  }));
  run.addEventListener('click', () => {
    if (run.getAttribute('aria-pressed') === 'true') return stop();
    run.setAttribute('aria-pressed', 'true');
    run.title = 'Stop the flight example';
    advance(0);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  const menu = document.querySelector('.menu-toggle');
  const open = value => menu.setAttribute('aria-expanded', String(value));
  menu.onclick = () => open(menu.getAttribute('aria-expanded') !== 'true');
  document.addEventListener('click', event => { if (!menu.contains(event.target)) open(false); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      open(false); menu.focus();
    }
  });
  const links = [...document.querySelectorAll('#navigation a[href^="#"]')];
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const link = links.find(el => el.hash === '#' + entry.target.id);
        if (entry.isIntersecting) {
          links.forEach(el => el.removeAttribute('aria-current'));
          link.setAttribute('aria-current', 'location');
        } else link.removeAttribute('aria-current');
      }
    }, { rootMargin:'-15% 0px -55% 0px' });
    links.forEach(link => observer.observe(document.querySelector(link.hash)));
  }
})();
// Use coordinates in the original 1606 × 734 figure. The outline is a
// separate overlay so the full-resolution paper asset remains unchanged.
(() => {
  const controls = document.querySelector('.framework-controls');
  if (!controls) return;
  const box = document.querySelector('.focus-box');
  const caption = document.querySelector('.architecture-caption');
  const tabs = [...controls.querySelectorAll('button')];
  const notes = [
    [62,137,322,242,'Flight update', 'Android delivers a delay to the monitor. It checks whether the travel task needs attention.'],
    [509,137,328,242,'Travel task', 'The agent resumes the travel session with its 15:00 deadline. Home and health tasks keep separate histories.'],
    [1029,488,514,117,'Native capabilities', 'The agent can call AppFunctions to rebook and use the GUI when an app lacks a native operation.'],
    [63,439,1480,37,'Native trust', 'Android can mask a card number and ask the user to approve payment before the action goes through.']
  ];
  function highlight(i) {
    const [x, y, width, height, title, note] = notes[i];
    Object.assign(box.style, {left:100*x/1606+'%',top:100*y/734+'%',width:100*width/1606+'%',height:100*height/734+'%'});
    const label = document.createElement('strong');
    label.textContent = title + '. ';
    caption.replaceChildren(label, note);
    tabs.forEach((tab, j) => tab.setAttribute('aria-pressed', String(i === j)));
    box.hidden = false;
  }
  tabs.forEach((tab, i) => tab.addEventListener('click', () => highlight(i)));
  highlight(0);
  controls.hidden = false;
})();

// A direct link can arrive before results, stories and the catalog take up
// space. Keep that initial destination aligned until the visitor takes over.
(() => {
  const target = document.getElementById(location.hash.slice(1));
  if (!target?.matches('main section') || !('ResizeObserver' in window)) return;
  const controller = new AbortController();
  const observer = new ResizeObserver(() => target.scrollIntoView({block:'start'}));
  function release() {
    observer.disconnect();
    controller.abort();
  }
  for (const type of ['pointerdown','touchstart','keydown','wheel','hashchange','pagehide']) {
    window.addEventListener(type, release, {once:true, passive:true, signal:controller.signal});
  }
  observer.observe(document.querySelector('#main'));
})();
