'use strict';

// The four points represent distinct groups of tasks, not a sequence of trials.
(() => {
  const root = document.getElementById('findings');
  if (!root || new URLSearchParams(location.hash.slice(1)).has('scene')) return;
  const systems = ['OS-native', 'MobileClaw', 'MobileWorld'];
  // Preprint, Table 3 (page 9). One run per removal, ordered by number of changes.
  const variants = [
    { name: 'No event delivery', rates: [78.9, 68.2, 43.5, 54.2] },
    { name: 'No native operations', rates: [78.9, 68.2, 65.2, 75.0] },
    { name: 'No task records', rates: [84.2, 68.2, 73.9, 54.2] }
  ];

  function mount({event_success: {model, groups}}) {
    if (model !== 'GPT-5.4' || groups.map(g => g.events).join() !== '0,1,2,≥3') return;
    if (!groups.every(g => Number.isInteger(g.tasks) && systems.every(name => Number.isFinite(g[name])))) return;
    const complete = systems.map(name => ({ name, rates: groups.map(g => g[name]) }));
    root.innerHTML = `
      <div class="f-top">
        <div>
          <span class="model-badge">GPT-5.4 · <a href="data/dynamicworld-results.json">Data ↗</a></span>
          <h3>Task success by changes after delegation</h3>
        </div>
        <div class="f-tabs" role="group" aria-label="Compare GPT-5.4 results">
          <button type="button" aria-pressed="true">Systems</button>
          <button type="button" aria-pressed="false">Ablations</button>
        </div>
      </div>
      <div class="f-grid">
        <div class="f-plot" role="radiogroup" aria-label="Changes after delegation">
          <div class="f-lines" aria-hidden="true">
            ${[100,75,50,25,0].map(t => `<span style="bottom:${t}%">${t}%</span>`).join('')}
            <div class="f-data"></div>
          </div>
          ${groups.map((group, i) => `
            <label>
              <input type="radio" name="later-changes" value="${i}" ${i === 3 ? 'checked' : ''}>
              <span>${group.events}<small>${group.tasks} tasks</small></span>
            </label>`).join('')}
        </div>
        <div class="f-readout" aria-live="polite" aria-atomic="true">
          <h4></h4>
          <dl></dl>
          <p></p>
        </div>
      </div>
      <p class="f-note"></p>`;

    const tab = root.querySelectorAll('.f-tabs button');
    const panel = root.querySelector('.f-readout');
    const lines = root.querySelector('.f-data');
    const plot = root.querySelector('.f-plot');
    let selected = 3, series;
    function selectGroup(i) {
      selected = i;
      const label = ['No later changes', 'One later change', 'Two later changes', 'Three or more later changes'][i];
      panel.querySelector('h4').textContent = label;
      plot.style.setProperty('--active', i);
      lines.querySelectorAll('.f-point').forEach(point => {
        point.classList.toggle('current', point.dataset.group === String(i));
      });
      panel.querySelectorAll('dd').forEach((dd, j) => {
        dd.textContent = series[j].rates[i].toFixed(1) + '%';
      });
    }
    function compare(ablations) {
      tab.forEach((button,i) => button.setAttribute('aria-pressed', String(i === Number(ablations))));
      series = ablations ? [complete[0], ...variants] : complete;
      // Scale the paths with the plot. Non-scaling strokes and CSS points keep
      // weights and marker sizes constant across desktop and mobile layouts.
      lines.replaceChildren();
      const keys = panel.querySelector('dl');
      keys.replaceChildren();
      series.forEach(({name, rates}, i) => {
        const row = document.createElement('div');
        row.className = 'f-series f-line-' + i;
        row.innerHTML = '<dt><svg width="24" height="8" aria-hidden="true"><polyline points="0,4 24,4"/></svg></dt><dd></dd>';
        row.firstChild.append(name);
        keys.append(row);

        const track = document.createElement('div');
        track.className = row.className;
        const points = rates.map((value,j) => `${j * 100 + 50},${100 - value}`).join(' ');
        track.innerHTML = `<svg viewBox="0 0 400 100" preserveAspectRatio="none">
          <polyline points="${points}" vector-effect="non-scaling-stroke"/></svg>`;
        rates.forEach((value,j) => {
          const dot = document.createElement('i');
          dot.className = 'f-point';
          dot.dataset.group = j;
          dot.style.left = (j * 25 + 12.5) + '%';
          dot.style.bottom = value + '%';
          track.append(dot);
        });
        lines.append(track);
      });
      panel.querySelector('p').textContent = ablations
        ? 'OS-native shows a three-run mean. Each ablation ran once.'
        : 'Mean full-task success over three runs per system.';
      root.querySelector('.f-note').textContent = ablations
        ? 'Across all 88 tasks, removing event delivery produced the largest drop in success, from 78.4% to 60.2%.'
        : 'OS-native averaged over 76% success in all four groups. Each group contains different tasks.';
      selectGroup(selected);
    }
    tab.forEach((button,i) => button.addEventListener('click', () => compare(i === 1)));
    plot.addEventListener('change', event => selectGroup(Number(event.target.value)));
    compare(false);
    root.hidden = false;
  }

  const results = window.paperResults || fetch('data/dynamicworld-results.json').then(r => r.json());
  results.then(mount).catch(() => { root.hidden = true; }); // Static paper tables remain available.
})();
