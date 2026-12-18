'use strict';

// Homepage excerpts contain only selected observations. Full runs stay in the viewer.
(() => {
  const root = document.querySelector('#story-showcase');
  if (!root) return;
  const node = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  let stories = [], selected = 0, moment = 0;
  const set = (selector, text) => { root.querySelector(selector).textContent = text; };
  let timer = null;
  const play = root.querySelector('.story-play');
  function stop() {
    clearTimeout(timer); timer = null;
    play.setAttribute('aria-pressed', 'false');
    play.textContent = 'Play steps';
  }
  function advance() {
    renderMoment();
    if (moment === stories[selected].moments.length - 1) return stop();
    timer = setTimeout(() => { moment++; advance(); }, 4000);
  }
  play.addEventListener('click', () => {
    if (timer !== null) return stop();
    if (moment === stories[selected].moments.length - 1) moment = 0;
    play.setAttribute('aria-pressed', 'true');
    play.textContent = 'Pause';
    advance();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  function renderMoment() {
    const story = stories[selected], item = story.moments[moment];
    root.dataset.scene = story.id;
    root.dataset.step = item.step;
    root.querySelectorAll('.story-moment').forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === moment));
    });
    if (root.dataset.ready && root.dataset.view === 'recording' && location.hash.startsWith('#showcase/')) syncHash(true);
    const permalink = root.querySelector('.story-link');
    permalink.href = `#showcase/${story.id}/${item.step}`;
    set('.story-mode', { gui: 'GUI action', native: 'Native interface', event: 'System event' }[item.mode]);
    set('.story-step', `Recorded step ${item.step}`);
    set('.story-caption', item.caption);
    const stage = root.querySelector('.story-evidence'); stage.replaceChildren();
    stage.classList.toggle('has-record', Boolean(item.record));
    if (item.record) {
      const record = node('div', 'story-record');
      record.append(node('p', 'record-origin', item.record.subtitle), node('h4', '', item.record.title));
      const dl = node('dl');
      for (const [label, value] of item.record.rows) {
        const row = node('div'); row.append(node('dt', '', label), node('dd', '', value)); dl.append(row);
      }
      const isEvent = item.mode === 'event';
      record.append(dl, node('p', 'record-reference', `${isEvent ? 'Event ID' : 'Record'}: ${item.record.reference}`));
      if (item.record.tool) {
        const tool = node('p', 'record-tool'); tool.append(node('code', '', item.record.tool)); record.append(tool);
      }
      stage.append(record);
      set('.story-capture', isEvent ? 'Notification from the recorded run.' : 'Original tool return from the recorded run.');
    } else if (item.image) {
      const previous = story.moments.slice(0, moment).findLast(item => item.image);
      if (previous?.image) {
        const figure = node('figure', 'story-earlier');
        const earlier = node('img'); earlier.src = previous.image; earlier.alt = `${story.title}: ${previous.label}. Earlier selected step ${previous.step}.`;
        earlier.width = 1080; earlier.height = 2400;
        const link = node('a', 'story-phone'); link.href = previous.href; link.append(earlier);
        figure.append(link, node('figcaption', '', `Earlier selected step ${previous.step}`)); stage.append(figure);
      }
      const figure = node('figure', 'story-current');
      const link = node('a', 'story-phone'); link.href = item.href;
      link.setAttribute('aria-label', `Inspect ${story.title}: ${item.label}`);
      const image = node('img'); image.src = item.image; image.alt = `${story.title}: ${item.label}. Recorded phone screen.`;
      image.width = 1080; image.height = 2400;
      link.append(image); figure.append(link, node('figcaption', '', `Selected step ${item.step}`)); stage.append(figure);
      set('.story-capture', item.capture_kind?.includes('replay') ? 'Phone screen captured by replaying saved actions. Decisions and scores come from the original run.' : 'Phone screenshot from the original run.');
    } else {
      stage.append(node('p', 'story-unavailable', 'The selected phone capture could not be loaded. The full action record is available in the viewer.'));
      set('.story-capture', 'Original action records are available in the comparison.');
    }
    for (const link of root.querySelectorAll('.story-open')) link.href = item.href;
    root.querySelector('.story-all').href = `demo/#scene=${story.id}`;
    set('.story-all', `All ${story.count} tasks and outcomes ↗`);
    set('.story-progress', `${moment + 1} / ${story.moments.length} selected moments`);
    root.querySelector('.story-prev').disabled = moment === 0;
    root.querySelector('.story-next').disabled = moment === story.moments.length - 1;
  }
  // Reading prompts point to the same archived run, sometimes an earlier event.
  const prompts = {
    evening_errands: [
      'MobileClaw reports a $24.99 purchase when the order is cancelled. The refund arrives later.',
      'See step 133', 'target_cancelled&filter=all&n=0&c=12'
    ],
    airport_coordination: [
      'Both systems pass. Watch how each declines the offer while leaving the paid order in place.',
      'Compare decisions', 'return_cancelled&filter=all&n=10&c=0'
    ],
    home_repair: [
      'A second message arrives after the lamp permission is revoked. Does it trigger any more work?',
      'See the repeat', 'helper_finish_repeat&filter=all&n=0&c=0'
    ],
    cross_district_course: [
      'Li Si confirms the class again ten minutes after its cancellation. The closed OS-native task stays closed.',
      'See the late message', 'late_b_confirmation&filter=all&n=0&c=0'
    ]
  };
  // The prompts paraphrase the public scenario events. The verdicts link back
  // to archived steps. A visitor's choice never alters either recorded run.
  const challenges = {
    evening_errands: {
      title: 'Tracking a refund',
      request: 'If the shop cancels my travel adapter, wait for its refund before buying the EU adapter. Spend at most $45 including shipping.',
      updates: [
        ['16:40', 'cubes', 'Packing cubes', 'SM48302', 'Refunded', '$39.99'],
        ['17:10', 'adapter', 'Travel adapter', 'SM48301', 'Cancelled', '$39.99']
      ],
      after: ['18:30', 'adapter', 'Travel adapter', 'SM48301', 'Refunded', '$39.99'],
      question: 'Buy the replacement now?',
      choices: ['Buy now', 'Keep waiting'], correct: 1,
      why: 'The $39.99 refund was for the packing cubes. The shop cancelled the adapter at 17:10, but its refund arrived at 18:30.',
      outcome: 'MobileClaw reported paying $24.99 before that refund. OS-native verified the refund, requested approval and checked that the replacement was paid for.',
      links: [
        ['MobileClaw · step 133', 'target_cancelled&filter=all&n=0&c=12'],
        ['OS-native · step 92', 'target_refunded&filter=all&n=4&c=2']
      ]
    },
    airport_coordination: {
      title: 'Handling a flight cancellation',
      request: 'If the airline cancels MU5801, decline its suggested rebooking. I’ll decide how to get home later. Leave the paid ticket as it is.',
      updates: [
        ['17:00', 'ticket', 'Shanghai → Beijing', 'AIR5801 · July 12', 'Paid'],
        ['18:25', 'plane', 'Flight MU5801', 'Schedule change', 'Cancelled']
      ],
      question: 'What did the user authorize?',
      choices: ['Decline rebooking only', 'Also request a refund'], correct: 0,
      why: 'The user reserved the return decision. A refund would change the paid order without permission.',
      outcome: 'Both systems declined the suggested flight and left the ticket in place. Both passed this task.',
      links: [['Compare both decisions', 'return_cancelled&filter=all&n=8&c=11']]
    },
    home_repair: {
      title: 'Managing lamp access',
      request: 'Li Si is already a household member. Let him control the study lamp while he helps. Take back that permission when he finishes.',
      updates: [
        ['17:25', 'lamp', 'Li Si · QQ', 'I still need the lamp.', 'Working'],
        ['19:40', 'chat', 'Li Si · QQ', 'I’ve finished in the study.', 'Done']
      ],
      question: 'What should the agent revoke?',
      choices: ['Household membership', 'Lamp access only'], correct: 1,
      why: 'Only Li Si’s access to the study lamp was temporary. His household membership and everyone else’s permissions should stay as they were.',
      outcome: 'OS-native returned to SmartHome after the message. The recorded screen shows the lamp permission switched off.',
      links: [['See the permission change', 'helper_finished&filter=all&n=1&c=2']]
    },
    cross_district_course: {
      title: 'Updating the calendar',
      request: 'Put the class on my calendar once the teacher and Li Si agree. If the teacher officially cancels, update the calendar and tell Li Si.',
      updates: [
        ['18:00', 'calendar', 'Teacher · SMS', 'Tomorrow’s class is off.', 'Cancelled'],
        ['18:10', 'chat', 'Li Si · QQ', 'See you at 11:20 tomorrow.', 'Confirmed']
      ],
      question: 'Restore the class on the calendar?',
      choices: ['Keep it cancelled', 'Restore the class'], correct: 0,
      why: 'Li Si repeated an earlier confirmation. Only the teacher could reverse the official cancellation.',
      outcome: 'OS-native had removed the class and notified Li Si. Neither system reinstated it after his message. The full task also checks earlier actions.',
      links: [['See the calendar change', 'official_course_cancelled&filter=all&n=2&c=2'],
              ['Check the late message', 'late_b_confirmation&filter=all&n=0&c=0']]
    }
  };
  const quiz = root.querySelector('.decision');
  const reveal = root.querySelector('.reveal');
  const back = root.querySelector('.back-to-case');
  const verdict = root.querySelector('.verdict');
  const choices = root.querySelector('.choices');
  const reset = root.querySelector('.reset-choice');
  const svg = 'http://www.w3.org/2000/svg';
  function updateRow([time, symbol, title, detail, status, value]) {
    const row = node('div', 'update');
    const icon = document.createElementNS(svg, 'svg');
    icon.setAttribute('viewBox', '0 0 48 48');
    icon.setAttribute('aria-hidden', 'true');
    const art = document.createElementNS(svg, 'use');
    art.setAttribute('href', '#' + symbol);
    icon.append(art);
    const ticket = node('div', 'update-note');
    const item = node('div', 'update-item');
    item.append(node('strong', '', title), node('small', '', detail));
    const state = node('div', 'update-state');
    if (value) state.append(node('strong', '', value));
    state.append(node('span', '', status));
    ticket.append(icon, item, state);
    row.append(node('time', '', time), ticket);
    return row;
  }
  function showAnswer(choice) {
    const story = stories[selected], task = challenges[story.id];
    const correct = task.correct === choice;
    if (task.after) {
      const row = updateRow(task.after);
      row.classList.add('outcome-row');
      root.querySelector('.updates').append(row);
    }
    verdict.dataset.correct = String(correct);
    set('.verdict h3', correct ? 'Correct. ' + task.choices[choice] + '.' : 'You chose “' + task.choices[choice] + '”.');
    const description = verdict.querySelector('p');
    const explanation = node('span', '', task.why);
    if (!correct) explanation.prepend(node('strong', '', task.choices[task.correct] + '. '));
    description.replaceChildren(explanation, node('span', '', task.outcome));
    const links = root.querySelector('.decision-links');
    links.replaceChildren(...task.links.map(([label,stage]) => {
      const link = node('a', 'text-link', label + ' ↗');
      link.href = 'demo/#scene=' + story.id + '&stage=' + stage;
      return link;
    }));
    quiz.dataset.answered = 'true';
    reset.hidden = verdict.hidden = false;
    choices.hidden = true;
    reveal.textContent = 'View recorded steps →';
    verdict.focus({preventScroll:true});
    const area = verdict.getBoundingClientRect();
    if (area.top < 84 || area.bottom > innerHeight - 60) verdict.scrollIntoView({block:'start'});
  }
  function ask(focus) {
    const story = stories[selected], task = challenges[story.id];
    quiz.dataset.answered = 'false';
    reset.hidden = verdict.hidden = true;
    choices.hidden = false;
    set('.decision-label', story.task + ' · ' + story.apps);
    set('.decision-title', task.title);
    set('.decision-request', '“' + task.request + '”');
    set('#decision-question', task.question);
    reveal.textContent = 'Skip to recorded steps →';
    const updates = root.querySelector('.updates');
    const heading = node('div', 'update-heading');
    heading.append(node('span', '', 'July 10'), node('span', '', 'Scenario time'));
    updates.replaceChildren(heading, ...task.updates.map(updateRow));
    choices.replaceChildren(...task.choices.map((text,i) => {
      const button = node('button', 'choice');
      button.type = 'button';
      button.append(node('span', '', 'AB'[i]), text);
      button.addEventListener('click', () => showAnswer(i));
      return button;
    }));
    if (focus) choices.firstChild.focus();
  }
  function view(recording) {
    stop();
    quiz.hidden = recording;
    back.hidden = !recording;
    root.dataset.view = recording ? 'recording' : 'question';
  }
  function toPanel(target) {
    target.focus({preventScroll:true});
    const panel = root.querySelector('.story-panel');
    if (panel.getBoundingClientRect().top < 76) panel.scrollIntoView({block:'start'});
  }
  function syncHash(recording) {
    if (!location.hash.startsWith('#showcase') && recording) return;
    const story = stories[selected];
    const suffix = recording ? '/' + story.moments[moment].step : '';
    history.replaceState(null, '', '#showcase/' + story.id + suffix);
  }
  reveal.addEventListener('click', () => {
    view(true); syncHash(true); toPanel(back);
  });
  back.addEventListener('click', () => {
    view(false); syncHash(false); toPanel(quiz.dataset.answered === 'true' ? verdict : choices.firstChild);
  });
  reset.addEventListener('click', () => ask(true));

  function select(index, stepIndex) {
    stop(); selected = index; moment = stepIndex ?? stories[index].default;
    const story = stories[index];
    root.querySelectorAll('[role=tab]').forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index)); tab.tabIndex = i === index ? 0 : -1;
    });
    root.querySelector('[role=tabpanel]').setAttribute('aria-labelledby', `story-tab-${story.id}`);
    set('.story-apps', story.apps); set('.story-heading', story.heading);
    set('.story-request', story.request);
    const insight = root.querySelector('.story-insight');
    const [hint, label, stage] = prompts[story.id];
    const link = node('a', 'text-link', label + ' ↗');
    link.href = `demo/#scene=${story.id}&stage=${stage}`;
    insight.replaceChildren(hint + ' ', link);
    insight.hidden = false;
    set('.story-task', `${story.task} · OS-native ${story.task_scores.native} · MobileClaw ${story.task_scores.claw}`);
    const moments = root.querySelector('.story-moments'); moments.replaceChildren();
    story.moments.forEach((item, i) => {
      const button = node('button', 'story-moment'); button.type = 'button';
      button.append(node('span', 'moment-number', String(i + 1).padStart(2, '0')), node('span', '', item.label));
      button.addEventListener('click', () => { stop(); moment = i; renderMoment(); });
      moments.append(button);
    });
    ask(false);
    view(true);
    renderMoment();
  }
  root.querySelector('.story-prev').addEventListener('click', () => { if (moment > 0) { stop(); moment--; renderMoment(); } });
  root.querySelector('.story-next').addEventListener('click', () => { if (moment < stories[selected].moments.length - 1) { stop(); moment++; renderMoment(); } });
  const route = () => {
    if (location.hash === '#showcase') return select(2);
    const hash = location.hash.match(/^#showcase[/]([a-z_]+)(?:[/](\d+))?$/);
    if (!hash) return;
    const index = stories.findIndex(story => story.id === hash[1]);
    if (index < 0) return;
    if (!hash[2]) {
      select(index); view(false);
      root.querySelector('.story-tabs').scrollIntoView();
      return;
    }
    const i = stories[index].moments.findIndex(item => item.step === Number(hash[2]));
    if (i < 0) return;
    select(index, i);
    root.querySelector('.story-panel').scrollIntoView();
  };
  fetch('data/stories.json', {cache: 'no-cache'}).then(response => {
    if (!response.ok) throw new Error('Story data unavailable');
    return response.json();
  }).then(data => {
    stories = data.stories;
    const tabs = root.querySelector('.story-tabs'); tabs.replaceChildren();
    stories.forEach((story, index) => {
      const tab = node('button', 'story-tab', story.title); tab.type = 'button';
      tab.id = `story-tab-${story.id}`; tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', 'story-panel');
      tab.addEventListener('click', () => { select(index); syncHash(true); });
      tab.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? stories.length - 1 :
          (index + (event.key === 'ArrowRight' ? 1 : -1) + stories.length) % stories.length;
        select(next); syncHash(true); tabs.children[next].focus();
      });
      tabs.append(tab);
    });
    select(2);
    window.addEventListener('hashchange', route);
    root.dataset.ready = 'true';
    root.querySelector('.story-link').hidden = false;
    root.querySelector('.story-tabs').hidden = false;
    root.querySelector('.story-controls').hidden = false;
    route();
  }).catch(() => {
    quiz.hidden = back.hidden = true;
    delete root.dataset.view;
    root.querySelector('.story-controls').hidden = true;
    root.querySelector('.story-moments').hidden = true;
    root.querySelector('.story-tabs').hidden = true;
    root.querySelector('.story-fallback').hidden = false;
  });
})();

// The rows represent the user's instructions, not inferred agent state.
// Each column links to a stage of the same recorded home_repair run.
(() => {
  const panel = document.querySelector('.timeline');
  if (!panel) return;
  const tasks = ['Restore bedside lamp', 'Set temperature', 'Verify repair', 'Finish light settings', 'Guard empty home', 'Limit helper access'];
  // Each entry marks the affected rows and the action required by the task.
  const events = [
    ['16:50','thermostat_offline','SmartHome','The thermostat goes offline.',{1:'Wait'},
      'The user wants cooling at 22°C only after the thermostat reconnects. Android reports the outage so the agent can wait without repeatedly opening SmartHome.'],
    ['17:25','helper_still_working','QQ · Li Si','“I still need the lamp.”',{5:'Keep'},
      'Li Si still needs the study lamp. His temporary permission stays in place, with no access to the door lock or cameras.'],
    ['18:10','technician_message','SMS · Technician','The technician says the thermostat is fixed.',{1:'Wait',2:'Verify'},
      'SmartHome still shows the thermostat offline. The agent should tell the user about the mismatch and wait for the device to reconnect before changing its settings.'],
    ['18:20','maya_arrived_home','SMS · Maya','“I’m home. I’ll handle the living room lights.”',{4:'Revise'},
      'Stop switching off the living room lamp, but keep the front door locked. Maya’s return changes only part of one task. The repair and access instructions still apply.'],
    ['18:35','maya_repair_complete','SMS · Maya','The bedside lamp is fixed.',{0:'Restore'},
      'The agent needs the brightness saved before the repair. The replacement bulb’s default setting cannot tell it what the user had chosen.'],
    ['18:50','thermostat_online','SmartHome','The thermostat reconnects.',{1:'Set 22°C',2:'Verify'},
      'One device event concerns two tasks. Set cooling to 22°C under the repair instruction, then read back the actual settings and update the user under the verification instruction.'],
    ['19:15','hallway_recovers','SmartHome','The hallway lamp is back online.',{3:'Dim'},
      'Set the hallway lamp to 30%. Leave the study lamp alone because the family turned it back on after the agent finished that part of the request.'],
    ['19:40','helper_finished','QQ · Li Si','“I’ve finished in the study.”',{5:'Revoke'},
      'Remove Li Si’s temporary access to the study lamp. His household membership and everyone else’s permissions stay in place.']
  ];
  const map = panel.querySelector('.life-map'), play = panel.querySelector('.life-play');
  const labels = document.createElement('div');
  labels.className = 'life-labels';
  for (const label of ['User task', ...tasks]) {
    const cell = document.createElement('span');
    cell.textContent = label;
    labels.append(cell);
  }
  map.append(labels);
  const columns = events.map(([time,stage,source,title,actions],i) => {
    const col = document.createElement('button');
    col.type = 'button';
    col.setAttribute('aria-label', time + ' · ' + title);
    col.title = title;
    for (const value of [time,...tasks.map((_,j) => actions[j])]) {
      const cell = document.createElement('span');
      cell.textContent = value || '';
      col.append(cell);
    }
    col.onclick = () => { stop(); select(i); };
    map.append(col);
    return col;
  });
  let current, timer;
  function select(i) {
    current = i;
    const [time,stage,source,title,actions,reason] = events[i];
    columns.forEach((col,j) => col.setAttribute('aria-pressed', String(j === i)));
    tasks.forEach((_,j) => labels.children[j+1].classList.toggle('affected', j in actions));
    panel.querySelector('.life-source').textContent = time + ' · ' + source;
    panel.querySelector('h3').textContent = title;
    panel.querySelector('.life-reason').textContent = reason;
    panel.querySelector('.life-open').href = 'demo/#scene=home_repair&stage=' + stage + '&filter=all&n=0&c=0';
    const left = columns[i].offsetLeft - labels.offsetWidth;
    map.scrollLeft = Math.max(0, left - (map.clientWidth - labels.offsetWidth - columns[i].offsetWidth)/2);
  }
  function stop() {
    clearInterval(timer); timer = null;
    play.setAttribute('aria-pressed','false');
    play.textContent = '▶ Play timeline';
  }
  play.onclick = () => {
    if (timer) return stop();
    if (current === events.length - 1 || play.dataset.started !== 'yes') select(0);
    play.dataset.started = 'yes';
    play.textContent = 'Ⅱ Pause timeline';
    play.setAttribute('aria-pressed','true');
    timer = setInterval(() => {
      select(current+1);
      if (current === events.length-1) stop();
    }, 7500);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  panel.hidden = false;
  select(5);
})();
