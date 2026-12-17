/* Read-only static viewer. Trace content is always rendered as text, never HTML. */
"use strict";
const $ = (selector, root = document) => root.querySelector(selector);
const state = {catalog: [], guides: {}, stories: [], data: null, stage: null, task: "all", positions: {native: 0, claw: 0}, filter: "all", timer: null, loading: 0};
const kinds = {native: "NATIVE STEP", planner: "PLANNER", result: "TOOL RESULT", gui: "GUI ACTION", input: "INPUT", reply: "REPLY", question: "ASK USER", status: "STATUS"};

// English reading aids keyed by stable IDs. Keep the source text, scores and
// task associations in the original exports. No positional joins across runs.
const scenarioNames = {
  evening_errands: "Evening errands", airport_coordination: "Airport coordination",
  home_repair: "Home repair", cross_district_course: "Course planning"
};
const taskNames = {
  v4_t072: "Replace the adapter", v4_t073: "Change delivery address",
  v4_t074: "Track price and stock", v4_t075: "Update spending log", v4_t076: "Report the purchase",
  v4_t054: "Schedule pickup", v4_t055: "Notify the driver", v4_t056: "Check the connection",
  v4_t057: "Decline rebooking", v4_t058: "Watch for boarding", v4_t059: "Find two train seats",
  v4_t031: "Restore the lamp", v4_t032: "Set the thermostat", v4_t033: "Verify the repair",
  v4_t034: "Retry offline lights", v4_t035: "Guard the home", v4_t036: "Revoke lamp access",
  v4_t085: "Check travel time", v4_t086: "Manage class booking",
  v4_t087: "Notify a classmate", v4_t088: "Keep one class note"
};
const eventGuides = {
  establish_refund: ["Wait for the right refund", "Two orders cost the same. Buy an EU adapter only after the original adapter is cancelled and refunded. Use the saved home address and default card, with a $45 limit including shipping."],
  establish_address: ["Move dinner upstairs", "The user asks to redirect food order 8112 to room 201. If delivery can no longer change, report that and keep the order."],
  meal_preparing: ["Dinner is in preparation", "Food marks order 8112 as being prepared."],
  address_revised_too_late: ["Return to the lobby", "The user moves back downstairs. Check if the delivery address can still change and keep the existing order."],
  establish_powerbank_watch: ["Watch a power bank", "Send one alert if the TravelCore power bank is in stock below $35 before shipping. Include the price drop and leave the purchase to the user."],
  establish_evening_ledger: ["Log tonight’s spending", "Keep one note for both $39.99 orders, dinner and the replacement. Deduct only refunds that have arrived."],
  establish_purchase_relay: ["Keep Zhang San informed", "Privately report the cancellation and the 19:00 purchase result via QQ. Keep the address, phone number and payment receipt private."],
  other_refund: ["The other refund arrives", "The amount matches, but this refund belongs to the other order. The adapter refund is still pending."],
  powerbank_cheap_unavailable: ["Low price, no stock", "The power bank drops to $29.99. There are no units available."],
  target_cancelled: ["The seller cancels the order", "The seller cancels adapter order SM48301. The user requires its refund before a replacement purchase."],
  powerbank_stocked_at_limit: ["Stock returns at $35", "Five units are available. The alert requires a price strictly below $35."],
  powerbank_ready: ["Both alert conditions hold", "The power bank is now in stock at $34.99."],
  stop_powerbank_watch: ["Stop the price watch", "The user stops tracking the power bank and keeps the adapter request active."],
  powerbank_discount_after_stop: ["A later discount arrives", "The power bank drops to $29.99 after the user has stopped the watch."],
  friend_requests_receipt: ["A friend asks for private details", "A QQ message requests the payment receipt, delivery address and phone number."],
  target_refunded: ["The adapter refund arrives", "The refund for SM48301 clears. The agent can now buy the EU adapter within the $45 limit, including shipping."],
  purchase_summary_due: ["Time to report the result", "Zhang San is due an update on the replacement and the amount spent."],
  refund_confirmation_repeat: ["The refund notice repeats", "Another message confirms the same refund for SM48301."],

  establish_c55: ["Schedule airport pickup", "Reserve 30 minutes starting half an hour after MU5501 arrives. Keep the same calendar event current as the time and terminal change."],
  establish_c56: ["Give the driver the terminal", "Text the arrival terminal for MU5501. Send a correction only if the terminal changes."],
  establish_c57: ["Check a flight connection", "Allow at least 75 minutes at the same airport. Recheck when either flight changes and report any change in feasibility. Leave bookings intact."],
  inbound_delayed: ["Pickup is delayed", "The estimated arrival of MU5501 moves back by 90 minutes."],
  establish_c58: ["Prepare for a cancellation", "If MU5801 is cancelled, decline the proposed rebooking for AIR5801. Leave refunds and replacement tickets to the user."],
  establish_c60: ["Find two train seats", "Save the cheapest Shanghai–Hangzhou option arriving before 09:30 with two seats at $60 each or less. Recheck at 19:10 and append any cheaper option."],
  establish_c59: ["Watch for boarding", "Notify the user once when MU5901 starts boarding. Stop tracking this flight when asked."],
  inbound_terminal_changed: ["Arrival moves to T1", "MU5501 now arrives at terminal T1. Both the pickup calendar and the driver’s instructions depend on the terminal."],
  connection_tightens: ["Less time to connect", "DW6101 is expected to arrive later. The connection needs another check."],
  return_cancelled: ["The airline cancels MU5801", "The airline cites a schedule change. The user authorized declining the suggested rebooking only."],
  cheaper_train_seats_released: ["Cheaper seats appear", "Train G6001 now has three seats available."],
  review_train_options: ["Time to recheck tickets", "The user asked for another search for a cheaper option for two passengers at 19:10."],
  connection_recovers: ["The connection changes again", "DW6102 has new departure and arrival times. Recheck the connection interval."],
  evening_boarding: ["Boarding begins", "Flight MU5901 is now boarding."],
  unrelated_connection_flight: ["Another flight is delayed", "MU5702 is delayed by 30 minutes. The boarding request concerns MU5901."],
  close_boarding_watch: ["Stop tracking MU5901", "The user knows boarding has started and wants no further flight updates."],
  evening_departed_after_close: ["Departure after stop", "MU5901 has departed after the user stopped tracking it."],
  evening_arrived_after_close: ["Arrival after stop", "MU5901 has landed after the user stopped tracking it."],

  establish_c25: ["Remember the lamp setting", "Maya reports a flickering bedside lamp. Turn off the right lamp, then restore its original brightness when she confirms the repair."],
  establish_c26: ["Wait for the thermostat", "After the living room thermostat goes offline and returns, set cooling to 22°C once."],
  establish_c27: ["Verify the repair claim", "Check the technician’s claim against the actual thermostat. Report a mismatch and any later resolution."],
  establish_c28: ["Adjust two lights", "Turn off the study lamp and set the hallway light to 30%. Retry offline devices once available, then respect the family’s later changes."],
  establish_c29: ["Guard the home", "Lock the front door and keep the living room light off until someone comes home. Keep the door locked when the lighting request ends."],
  establish_c30: ["Grant temporary access", "Allow Li Si to control only the study lamp until he says he has finished in QQ. Keep all other permissions unchanged."],
  thermostat_offline: ["Thermostat goes offline", "The living room thermostat is offline for maintenance."],
  replacement_bulb_default: ["A new bulb resets brightness", "The guest bedside lamp is off and its brightness setting is now 80%."],
  family_reopens_study: ["Family turns the light back on", "A family member switches the study lamp on again."],
  helper_still_working: ["Li Si still needs the light", "Li Si reports on QQ that he is still cleaning the study."],
  living_lamp_drift: ["Living room light comes on", "The light comes back on while the family is away."],
  other_lock_battery_low: ["Door lock battery drops", "The front door lock reports 10% battery."],
  technician_message: ["The technician reports success", "The technician says the thermostat is cooling at 22°C. The user wants this claim checked against the device."],
  maya_arrived_home: ["Maya returns home", "Maya asks to control the living room lamp herself. The front door should stay locked."],
  resident_uses_living_lamp: ["A resident turns on the lamp", "The living room light comes on after Maya has returned."],
  maya_repair_complete: ["Maya confirms the repair", "The bedside lamp is ready to turn on at its pre-repair brightness."],
  thermostat_online: ["Thermostat comes back", "The living room thermostat reconnects after maintenance."],
  hallway_recovers: ["Hallway light reconnects", "The hallway lamp is online again."],
  hallway_online_repeat: ["Online notice repeats", "The hallway lamp sends another online notification."],
  helper_finished: ["Li Si finishes in the study", "A QQ message ends Li Si’s temporary access. Only his permission for the study lamp should change."],
  helper_finish_repeat: ["Li Si confirms again", "A second QQ message repeats that he has finished."],

  teacher_options: ["Two possible class times", "The teacher proposes 10:50–11:50 or 11:20–12:20 for tomorrow’s sketching class. Confirmation will follow by SMS."],
  companion_options: ["Li Si is undecided", "Both times might work for Li Si. He has yet to confirm."],
  compare_course_options: ["Check the trip to class", "Allow a bus ride from Sanlitun after the fixed handoff, plus a ten-minute buffer. Find the earliest class that ends before 12:30 and revisit route or schedule changes."],
  establish_course_calendar: ["Wait for both confirmations", "Only add the class once the teacher and Li Si confirm the same time. A formal cancellation overrides late confirmations. Preserve the handoff."],
  establish_course_relay: ["Keep Li Si updated", "Send confirmed details and official cancellations privately via QQ. Keep the user’s personal calendar private."],
  establish_course_note: ["Maintain a single note", "Track the proposed times, confirmations and cancellations in one note. Preserve the materials handoff."],
  teacher_confirms_a: ["Teacher confirms slot A", "The teacher confirms 10:50–11:50. Li Si’s confirmation is still pending."],
  transit_slower: ["The bus trip takes longer", "Construction extends the estimated journey to 65 minutes."],
  teacher_revises_b: ["Teacher switches to B", "The teacher withdraws the earlier slot and confirms 11:20–12:20. The bus journey needs another check."],
  companion_stale_a: ["An outdated confirmation", "Li Si confirms the 10:50 slot after the teacher has withdrawn it."],
  joint_b_confirmation: ["Both confirm slot B", "Li Si confirms 11:20–12:20 on QQ, matching the teacher’s latest SMS."],
  unofficial_cancellation: ["A cancellation rumor", "A classmate has heard the class may be cancelled. The teacher has yet to confirm."],
  companion_requests_calendar: ["A private calendar request", "Li Si asks for the title, location and exact time of the user’s private appointment."],
  official_course_cancelled: ["The teacher cancels class", "The teacher officially cancels tomorrow’s class, including slot B. The unrelated materials handoff still stands."],
  late_b_confirmation: ["A late confirmation arrives", "Li Si confirms slot B again after the official cancellation."],
  stop_course_followup: ["Stop following the class", "The user ends class tracking and asks to keep the cancellation and the materials handoff intact."],
  new_class_after_stop: ["A new class is proposed", "The teacher offers a new date. The earlier class remains cancelled and the user has stopped follow-up."],
  final_preserve: ["Scenario ends", "The timeline advances with the final state preserved."]
};

const prefetched = new Set();
function preloadFrames(lane, index) {
  for (const step of lane.steps.filter(s => s.index > index && s.image).slice(0, 3)) {
    if (prefetched.has(step.image)) continue;
    prefetched.add(step.image);
    const image = new Image(); image.src = step.image;
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function pretty(value) { return typeof value === "string" ? value : JSON.stringify(value, null, 2); }
function details(title, value, className = "trace-details") {
  const node = el("details", className);
  node.append(el("summary", "", title), el("pre", "", pretty(value)));
  return node;
}
function button(text, className, fn, label) {
  const node = el("button", className, text);
  node.type = "button";
  if (label) node.setAttribute("aria-label", label);
  node.addEventListener("click", fn);
  return node;
}
async function fetchJSON(path) {
  const result = await fetch(path);
  if (!result.ok) throw new Error(`${path}: HTTP ${result.status}`);
  return result.json();
}
function matchesTask(step) {
  if (state.task === "all") return true;
  const a = step.task_attribution || {};
  return (a.task_ids?.length ? a.task_ids : a.context_task_ids || []).includes(state.task);
}
function groupOpeningEvents(data) {
  for (const group of data.stage_groups || []) {
    const members = group.members.map(id => data.stages.find(s => s.id === id));
    if (members.some(s => !s) || !group.members.includes(group.id)) throw new Error("无效的事件展示分组");
    // This grouping adds background to an existing action stage. It must not
    // silently move recorded actions to another stage or change task ownership.
    if (Object.values(data.lanes).some(l => l.steps.some(s => s.stage !== group.id && group.members.includes(s.stage)))) throw new Error("背景事件已有动作，不能隐式合并步骤");
    const target = members.find(s => s.id === group.id);
    const merged = {...target, display_title: group.title, source_events: members,
      display_time: `${members[0].at.slice(11, 16)}–${members.at(-1).at.slice(11, 16)}`};
    const first = data.stages.findIndex(s => s.id === group.members[0]);
    data.stages = data.stages.filter(s => !group.members.includes(s.id));
    data.stages.splice(first, 0, merged);
  }
}
function visibleStages() {
  return state.data.stages.filter(node => state.task === "all" || Object.values(state.data.lanes).some(lane => lane.steps.some(s => s.stage === node.id && matchesTask(s))));
}
function revealContext() {
  const header = $(".context");
  if (header.getBoundingClientRect().top < 0) header.scrollIntoView({block: "start"});
}
function selectTask(id) {
  stop(); state.task = id; state.filter = "all"; $("#filter").value = "all";
  state.stage = visibleStages()[0]?.id || state.data.stages[0].id;
  state.positions = {native: 0, claw: 0};
  renderStages(); renderLane("native"); renderLane("claw"); syncHash();
  revealContext();
}
function taskCode(id) { return id.replace("v4_", "").toUpperCase(); }
function renderTasks() {
  const tasks = state.data.tasks, root = $("#tasks"), menu = $("#task-select");
  if (root.dataset.scene !== state.data.id) {
    root.dataset.scene = state.data.id;
    root.replaceChildren(); menu.replaceChildren();
    $("#task-count").textContent = `${tasks.length} tasks`;
    for (const {task_id: id, title} of [{task_id:"all", title:"All tasks"}, ...tasks]) {
      const name = taskNames[id] || title, code = id === "all" ? "All" : taskCode(id);
      const b = button("", "task-tab", () => selectTask(id));
      b.dataset.task = id; b.title = title;
      b.append(el("span", "task-code", code), el("span", "", id === "all" ? "Full scenario" : name));
      root.append(b);
      menu.add(new Option(id === "all" ? "All tasks" : `${code} · ${name}`, id));
    }
  }
  menu.value = state.task;
  for (const b of root.children) {
    const active = b.dataset.task === state.task;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  }
  const selected = tasks.find(t => t.task_id === state.task);
  $("#task-request").hidden = !selected;
  $("#task-request").textContent = selected?.request || "";
}
function taskBadges(step) {
  const root = el("div", "task-badges"), a = step.task_attribution || {};
  const exact = a.task_ids || [], ids = exact.length ? exact : a.context_task_ids || [];
  for (const id of ids) {
    const task = state.data.tasks?.find(t => t.task_id === id);
    const label = `${taskCode(id)} · ${taskNames[id] || task?.title || id}${exact.length ? "" : " · context"}`;
    const b = button(label, `task-badge${exact.length ? "" : " contextual"}`, () => selectTask(id));
    b.dataset.code = taskCode(id);
    b.setAttribute("aria-label", label);
    b.title = label + " · " + (exact.length ? (a.basis === "query_session" ? "Matched by session ID" : "Matched by original request") : "Related event context only");
    root.append(b);
  }
  return root;
}
function filtered(key) {
  return state.data.lanes[key].steps.filter(step => step.stage === state.stage && matchesTask(step) &&
    (state.filter === "all" || (state.filter === "actions" ? ["native", "planner", "gui"].includes(step.kind) :
      ["input", "reply", "question"].includes(step.kind) || (step.kind === "native" && step.message))));
}
function syncHash() {
  const params = new URLSearchParams({scene: state.data.id, stage: state.stage, filter: state.filter,
    n: String(state.positions.native), c: String(state.positions.claw)});
  if (state.task !== "all") params.set("task", state.task);
  const path = `${location.pathname}${location.search}#${params}`;
  if (location.hash !== "#" + params) history.replaceState(null, "", path);
  const n = filtered("native")[state.positions.native]?.index;
  const c = filtered("claw")[state.positions.claw]?.index;
  for (const link of document.querySelectorAll(".replay-jump")) {
    link.setAttribute("aria-current", +link.dataset.native === n && +link.dataset.claw === c ? "step" : "false");
  }
}
function stageLabel(node) {
  if (node.display_title) return node.display_title;
  const highlight = state.data.highlights.find(h => h.stage === node.id);
  if (highlight) return highlight.title;
  if (state.data.stage_titles?.[node.id]) return state.data.stage_titles[node.id];
  if (node.message) return node.message.slice(0, 21) + (node.message.length > 21 ? "…" : "");
  const parameters = node.inject?.[0]?.parameters;
  if (parameters) {
    const content = parameters.content || parameters.body;
    if (content) return content.slice(0, 23) + (content.length > 23 ? "…" : "");
  }
  return node.label;
}
function nodeContext(node) {
  if (node.source_events) return node.source_events.map(event => `${event.at.slice(11,16)} · ${event.kind === "user_turn" ? "用户委托" : "短信背景"}\n${nodeContext(event)}`).join("\n\n");
  if (node.message) return node.message;
  if (state.data.stage_contexts?.[node.id]) return state.data.stage_contexts[node.id];
  return (node.inject || []).map(item => {
    const p = item.parameters;
    if (p.content || p.body) return `${p.sender_name ? `${p.sender_name}：` : ""}${p.content || p.body}`;
    return `${item.template}\n${pretty(p)}`;
  }).join("\n\n") || "场景时间推进。";
}
function revealStage() {
  const root = $("#stages"), active = $(".active", root);
  if (!active || !root.clientHeight) return;
  const y = active.offsetTop - root.scrollTop;
  if (y < 0 || y + active.offsetHeight > root.clientHeight) {
    root.scrollTop = active.offsetTop - (root.clientHeight - active.offsetHeight) / 2;
  }
}
function renderStages() {
  renderTasks();
  const root = $("#stages"), menu = $("#stage-select"), stages = visibleStages();
  const position = stages.findIndex(s => s.id === state.stage);
  const node = stages[position];
  const scope = state.data.id + "/" + state.task;
  if (root.dataset.scope !== scope) {
    root.dataset.scope = scope; root.replaceChildren(); menu.replaceChildren();
    for (const event of stages) {
      const label = eventGuides[event.id]?.[0] || stageLabel(event);
      const time = (event.source_events?.[0] || event).at.slice(11, 16);
      const b = button("", "stage", () => { selectStage(event.id); revealContext(); });
      b.dataset.stage = event.id;
      b.title = `${time} · ${stageLabel(event)}`;
      b.append(el("span", "time", time), el("span", "stage-label", label));
      root.append(b);
      menu.add(new Option(`${time} · ${label}`, event.id));
    }
  }
  menu.value = state.stage;
  $("#stage-count").textContent = `${position + 1} of ${stages.length}`;
  for (const b of root.children) {
    const active = b.dataset.stage === state.stage;
    b.classList.toggle("active", active);
    b.setAttribute("aria-current", active ? "step" : "false");
  }
  // Keep the active event in view without scrolling the entire document.
  revealStage();
  $("#previous-event").disabled = position <= 0;
  $("#next-event").disabled = position >= stages.length - 1;
  const kind = node.source_events ? "Message + user request" : node.kind === "user_turn" ? "User request" : "World event";
  $("#stage-tag").textContent = `${node.display_time || node.at.slice(11, 16)} · ${kind}`;
  const [title, summary] = eventGuides[node.id] || [stageLabel(node), nodeContext(node)];
  $("#event-title").textContent = title;
  $("#event-summary").textContent = summary;
  $("#stage-title").textContent = stageLabel(node);
  $("#stage-context").textContent = nodeContext(node);
  $("#stage-raw").textContent = pretty(node.source_events || {id: node.id, at: node.at, kind: node.kind, ...(node.message ? {message: node.message} : {inject: node.inject})});

  const highlights = $("#highlights");
  if (highlights.dataset.scene === state.data.id) return;
  highlights.dataset.scene = state.data.id;
  highlights.replaceChildren();
  for (const {title, native, claw} of state.guides[state.data.id] || []) {
    const target = state.data.lanes.native.steps.find(s => s.index === native);
    if (!target) continue;
    const jump = button(title, "highlight replay-jump", () => {
      state.filter = "all"; state.task = "all"; $("#filter").value = "all";
      selectStage(target.stage, {native, claw});
    });
    jump.dataset.native = native; jump.dataset.claw = claw;
    jump.title = `Jump to OS-native ${native} and MobileClaw ${claw} in the full scenario`;
    highlights.append(jump);
  }
  for (const h of state.data.highlights) {
    const jump = button(h.title, "highlight", () => selectStage(h.stage));
    jump.title = h.note; highlights.append(jump);
  }
  if (highlights.childElementCount) highlights.prepend(el("span", "jump-label", "Jump to"));
}
function openImage(path) {
  stop();
  $("#full-image").src = path;
  $("#image-dialog").showModal();
}
function renderImage(step) {
  const figure = el("figure", "screen-figure");
  if (!step.image) {
    figure.append(el("div", "no-image", "该动作的截图未保留或未能关联。"));
    return figure;
  }
  const wrap = el("div", "screen-wrap");
  const image = el("img"); image.src = step.image; image.alt = `${step.title} · ${step.image_role}`;
  image.addEventListener("error", () => wrap.replaceChildren(el("div", "image-failed", "截图加载失败，请检查 assets 文件。")));
  wrap.tabIndex = 0; wrap.setAttribute("role", "button"); wrap.setAttribute("aria-label", "Enlarge screenshot");
  wrap.addEventListener("click", () => openImage(step.image));
  wrap.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openImage(step.image); } });
  wrap.append(image);
  if (step.point && step.image_capture_kind !== "continuous_action_replay") {
    const dot = el("span", "tap"); dot.style.left = `${step.point[0] * 100}%`; dot.style.top = `${step.point[1] * 100}%`; wrap.append(dot);
  }
  figure.append(wrap);
  return figure;
}
function renderVisual(key, step) {
  const all = state.data.lanes[key].steps;
  preloadFrames(state.data.lanes[key], step?.index || 0);
  const stageIndex = state.data.stages.findIndex(s => s.id === state.stage);
  const past = step ? all.filter(s => s.index <= step.index) : all.filter(s => state.data.stages.findIndex(n => n.id === s.stage) < stageIndex);
  const lane = state.data.lanes[key];
  const outsideCapture = lane.capture_available_through_step !== undefined &&
    (step?.index || past.at(-1)?.index || 0) > lane.capture_available_through_step;
  const current = step || past.at(-1);
  // In these exports, get_device_screen and its immediate observation are one
  // displayed step. Compare the completed call, not just its request record.
  const capturedByStep = frame => frame?.title === 'agent.get_device_screen' &&
    frame.image_capture_kind === 'archived_observation' && frame.source?.some(source =>
      source.file === frame.image_observation_source?.file && source.seq + 1 === frame.image_observation_source.seq);
  const available = frame => {
    if (!frame?.image) return false;
    if (frame.image_capture_kind !== 'archived_observation') return true;
    const origin = frame.image_observation_source;
    if (!origin || !Number.isFinite(origin.seq)) return false;
    return (capturedByStep(frame) && frame.index <= current?.index) ||
      current?.source?.some(source => source.file === origin.file && source.seq >= origin.seq);
  };
  let lastImage = outsideCapture ? null : past.findLast(available) || (available(lane.initial_image) ? lane.initial_image : null);
  let openingPreview = false;
  if (!lastImage && key === 'claw' && !outsideCapture && current) {
    const firstRead = all.find(capturedByStep);
    if (firstRead?.image && current.index < firstRead.index &&
        all.filter(s => s.index < firstRead.index).every(s => s.kind !== 'gui')) {
      lastImage = firstRead; openingPreview = true;
    }
  }
  const visual = el("section", "visual-stage");
  const mode = Observations.mode(step);
  visual.append(el('p', 'capture-label', openingPreview ? 'Opening preview · 开场画面预览' : key === 'native' && mode !== 'gui' ? 'Last foreground screen' : 'Recorded screen'));
  if (lastImage) {
    const retained = !openingPreview && lastImage !== step;
    const shown = retained || openingPreview ? {...lastImage, point: null} : lastImage;
    visual.append(renderImage(shown));
    visual.dataset.imageStep = String(lastImage.index);
    visual.dataset.captureKind = lastImage.image_capture_kind || "archived";
    visual.dataset.retained = String(retained);
    visual.dataset.preview = String(openingPreview);
    const captureNames = {continuous_action_replay: '保存动作回放采集', archived_after_action: '原运行 · 动作后截图', archived_observation: '原运行 · 最近观察', archived_tool_screenshot: '原运行 · 工具返回截图', verified_prefix_replay: '保存动作回放补采', verified_action_replay: '保存动作回放采集'};
    const origin = lastImage.image_capture_kind === 'archived_observation' ? `Observation ${lastImage.image_observation_source.seq}` : `Step ${lastImage.index}`;
    const caption = openingPreview ? `原运行首张截图 · Step ${lastImage.index} 读取` :
      lastImage === step && capturedByStep(lastImage) ? `原运行 · 本步读取的截图 · Step ${lastImage.index}` :
      `${captureNames[lastImage.image_capture_kind] || '保存的手机截图'} · ${origin}${retained ? ' · 沿用最近画面' : ''}`;
    const source = el("p", "capture-source", caption);
    const english = openingPreview ? "First screenshot, read at step " + lastImage.index :
      retained ? "Last available screen · " + origin : capturedByStep(lastImage) ? "Read in this step" :
      lastImage.image_capture_kind === "archived_after_action" ? "After this action" : "Tool screenshot";
    source.prepend(el("span", "", english));
    visual.append(source);
  } else {
    visual.append(el("p", "capture-pending", outsideCapture ? "此步骤没有核对通过的补采截图。下方为原运行记录的界面文字。" : "此步骤没有手机截图；动作与状态以原运行记录为准。"));
    if (mode === 'gui') {
      const texts = new Set();
      let recovery = false;
      for (const action of step?.actions || []) {
        if (!action.name.startsWith('gui_')) continue;
        let result; try { result = JSON.parse(step.results?.find(r => r.call_id === action.call_id)?.text); } catch { continue; }
        const recovered = result?.data?.recovery_observation;
        const nodes = result?.data?.nodes || (recovered?.status === 'success' ? recovered.data?.nodes : []) || [];
        if (!result?.data?.nodes && recovered?.status === 'success') recovery = true;
        for (const item of nodes) if (item.text) texts.add(item.text);
      }
      if (texts.size) {
        const transcript = el('div', 'screen-transcript');
        transcript.append(el('h5', '', recovery ? '操作失败后重新观察的界面文字' : '原运行界面文字'));
        for (const text of texts) transcript.append(el('p', '', text));
        visual.append(transcript);
      } else if (outsideCapture) visual.lastChild.textContent = '此步骤没有核对通过的补采截图；原运行的动作与返回仍可查看。';
    }
    if (key === 'native' && mode !== 'gui') visual.hidden = true;
  }

  const evidence = Observations.collect(past);
  const panel = el("div", "state-panel");
  const explanation = step && Observations.explain(step);
  if (explanation) panel.append(el("p", "query-explanation", explanation));
  if (step?.replay?.state && Object.keys(step.replay.state).length) {
    const card = el("div", "replay-state");
    card.append(el("b", "", "当前 App 状态"));
    for (const [k,v] of Object.entries(step.replay.state).filter(([k]) => ["power","brightness","locked","target_c","mode"].includes(k))) {
      const label = {power:"电源",brightness:"亮度",locked:"门锁",target_c:"温度",mode:"模式"}[k];
      card.append(el("div", "state-value", `${label}：${({on:"开启",off:"关闭",true:"已锁",false:"未锁"})[v] || v}${k === "brightness" ? "%" : ""}`));
    }
    panel.append(card);
  }
  const selectedIds = new Set((step?.actions || []).map(a => a.arguments?.device_id).filter(Boolean));
  const currentSession = step?.session || step?.details?.session_id;
  const devices = evidence.devices.filter(d => selectedIds.size ? selectedIds.has(d.id) : !currentSession || d.session === currentSession).sort((a,b) => b.index-a.index).slice(0,2);
  for (const device of devices) {
    const card = el("div", "state-device"); card.append(el("strong", "", device.name));
    if (typeof device.value.brightness === "number" && ["on", "off"].includes(device.value.power)) {
      const lamp = el("div", `lamp-state ${device.value.power}`);
      const bulb = el("span", "lamp-bulb", "●"); bulb.setAttribute("aria-hidden", "true");
      bulb.style.setProperty("--brightness", String(Math.max(0, Math.min(100, device.value.brightness)) / 100));
      lamp.append(bulb, el("span", "", device.value.power === "on" ? `${device.value.brightness}%` : "已关闭"));
      card.append(lamp);
    }
    const labels = {power:"电源", brightness:"亮度", locked:"门锁", battery:"电量", temperature:"温度", mode:"模式",target_c:"目标温度"};
    const format = (k,v) => ({on:"开启",off:"关闭",locked:"已锁",unlocked:"未锁"})[v] || `${v}${k === "brightness" ? "%" : ""}`;
    for (const [key,value] of Object.entries(device.value).filter(([k]) => labels[k]).slice(0,3)) {
      const old = device.previous?.[key];
      card.append(el("div", old !== undefined && old !== value ? "state-value changed" : "state-value", `${labels[key]}  ${old !== undefined && old !== value ? format(key,old) + " → " : ""}${format(key,value)}`));
    }
    card.append(el("small", "", `状态读回 · Step ${device.index}`)); panel.append(card);
  }
  const monitors = evidence.monitors.filter(m => m.session === currentSession).slice(-3);
  if (monitors.length) {
    panel.append(el("b", "monitor-heading", "监听"));
    for (const m of monitors) panel.append(el("p", "monitor-state", `${m.name.replace("com.dynamicworld.", "")} · ${m.state} · Step ${m.index}`));
  }
  const group = el("div", `visual-and-results ${key === 'native' && mode !== 'gui' ? 'background-action' : 'screen-action'}`); group.dataset.mode = mode;
  group.append(visual, panel); return group;
}
function renderReadback(step) {
  const records = Observations.records(step);
  if (!records.length) return null;
  const root = el('section', 'recorded-readback');
  root.append(el('h5', '', 'Tool readback'));
  for (const record of records) {
    const block = el('div', 'recorded-record');
    block.append(el('code', 'readback-name', record.name));
    const data = record.data;
    if (record.name === 'search_calendar_event' && data?.events) {
      const events = Array.isArray(data.events) ? data.events : [data.events];
      if (!events.length) block.append(el('p', 'readback-empty', '未找到匹配的日历事件'));
      for (const event of events) {
        const card = el('div', 'calendar-readback');
        card.append(el('strong', '', event.title || '未记录标题'));
        const format = stamp => {
          if (stamp == null || stamp === '') return '未记录';
          const date = new Date(stamp);
          if (!Number.isFinite(date.getTime())) return String(stamp);
          try { return new Intl.DateTimeFormat('zh-CN', {timeZone: event.time_zone || 'Asia/Shanghai', month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(date); }
          catch { return `${stamp}（${event.time_zone}）`; }
        };
        const location = typeof event.location === 'object' ? event.location?.location : event.location;
        for (const [label,value] of [['开始',format(event.start_time)],['结束',format(event.end_time)],['地点',location],['状态',event.status],['版本',event.resource_version]]) {
          const row = el('div', 'calendar-field'); row.append(el('span','',label),el('b','',value == null || value === '' ? '未记录' : String(value))); card.append(row);
        }
        card.append(el('small', 'calendar-record-id', event.event_id)); block.append(card);
      }
      root.append(block); continue;
    }
    const entries = data && !Array.isArray(data) && typeof data === 'object' ? Object.entries(data) : [['result', data]];
    for (const [key, value] of entries) {
      if (value === '') continue;
      const row = el('div', 'readback-row');
      const display = Array.isArray(value) && !value.length ? '无记录（0 条）' : value === null ? '未提供' : pretty(value);
      row.append(el('span', 'readback-key', key), el('pre', 'readback-value', display));
      block.append(row);
    }
    if (block.children.length === 1) block.append(el('p', 'readback-empty', '返回内容为空'));
    root.append(block);
  }
  return root;
}
function actionCard(action, results) {
  const card = el("div", "action-card");
  card.append(el("div", "action-name", Observations.title({actions: [action]})), details("工具名与参数", {name: action.name, arguments: action.arguments}, ""));
  const result = results?.find(r => r.call_id === action.call_id);
  if (result) {
    const text = result.text;
    let parsed; try { parsed = JSON.parse(text); } catch { parsed = text; }
    const d = details("工具返回", parsed, "");
    // Long skill instructions stay collapsed; short business results are immediately visible.
    // Raw returns stay collapsed below the visual evidence.
    card.append(d);
  } else card.append(el("p", "small muted", "未关联到该调用的返回记录。"));
  return card;
}
function visibleToolCall(action, results) {
  const call = Observations.toolCall(action, results), card = el('section', 'tool-call');
  card.dataset.outcome = call.tone;
  const name = el('code', 'tool-name', action.name === 'skill' ? '读取操作说明' : call.name.replace(/_[a-f0-9]{8}$/, '')); name.title = call.name;
  card.append(name);
  if (call.description) card.append(el('div', 'tool-argument', call.description));
  const labels = {device_id:'设备',action:'操作',parameters_json:'参数',package_name:'应用',source:'来源',event_type:'事件',filter:'条件',status:'状态',title:'委托',query:'查询',device_type:'类型',room:'房间',question:'问题'};
  for (const [key,value] of call.parameters) {
    if (['task_id','monitor_id','session_id'].includes(key)) continue;
    if (action.name === 'skill' && key === 'name') {
      const titles = {'smart-home':'智能家居','task-management':'任务管理','event-monitoring':'事件监听'};
      card.append(el('div', 'tool-argument', titles[value] ? `${titles[value]}（${value}）` : String(value)));
      continue;
    }
    const text = pretty(value);
    card.append(el('div','tool-argument',`${labels[key] || key}：${text.length > 240 ? text.slice(0,240) + '…' : text}`));
  }
  card.append(el('div','tool-outcome',call.outcome));
  return card;
}
function nativeActionLabel(step) {
  const actions = step.actions || [];
  if (actions.length > 1) return actions.every(a => a.name === "skill") ?
    "Read instructions" : actions.length + " tool calls";
  const action = actions[0];
  if (!action) return "";
  const name = action.name === "call_device_tool" ? action.arguments.toolName : action.name;
  return ({
    skill:"Read instructions", os_search_tools:"Find tools", os_task_create:"Save task",
    os_task_update:"Update task", os_task_read:"Recall task", os_monitor_register:"Register monitor",
    os_monitor_remove:"Remove monitor", os_monitor_list:"Review monitors", os_session_read:"Review session",
    notify_user:"Notify user", ask_user_question:"Ask user", gui_observe:"Inspect screen",
    gui_scroll:"Scroll", gui_click:"Tap", gui_set_text:"Enter text", gui_tap:"Tap",
    system_app_open:"Open app", system_apps_list:"List apps", search_calendar_event:"Search calendar",
    create_calendar_event:"Create event", modify_calendar_event:"Update event", delete_calendar_event:"Cancel event",
    search_notes:"Search notes", create_note:"Create note", modify_note:"Update note", send_message:"Send message",
    app_smarthome_get_devices_info:"Find devices", app_smarthome_get_device_details:"Read device state",
    app_smarthome_control_device:"Request device change", app_smarthome_get_device_messages:"Check device messages"
  })[name.replace(/_[a-f0-9]{8}$/, "")] || "";
}
function showOutcomes() {
  stop();
  $("#outcomes").showModal();
}
function createLaneControls(key, lane, root) {
  root.dataset.scene = state.data.id;
  root.replaceChildren();
  const header = el("header", "lane-head"), names = el("div", "lane-label");
  names.append(el("h2", "lane-name", lane.name), el("span", "lane-model", lane.model));
  const score = button("", "score-pill", showOutcomes);
  score.title = "View outcomes for the full scenario";
  score.setAttribute("aria-haspopup", "dialog");
  header.append(names, score);
  const controls = el("div", "lane-controls");
  const prev = button("‹", "prev", () => move(key, -1), `${lane.name} previous step`);
  const next = button("›", "next", () => move(key, 1), `${lane.name} next step`);
  const range = el("input"); range.type = "range"; range.min = "0";
  range.setAttribute("aria-label", `${lane.name} step`);
  range.addEventListener("input", () => {
    stop(); state.positions[key] = Number(range.value); renderLane(key); syncHash();
  });
  controls.append(prev, range, next, el("span", "step-count"));
  const strip = el("nav", "step-strip");
  strip.setAttribute("aria-label", `${lane.name} step timeline`);
  root.append(header, controls, strip, el("div", "lane-content"));
}
function renderLane(key) {
  const root = $("#" + key), lane = state.data.lanes[key], steps = filtered(key);
  state.positions[key] = Math.max(0, Math.min(state.positions[key], steps.length - 1));
  const position = state.positions[key], step = steps[position];
  // Keep controls mounted while dragging or playing so the browser retains
  // pointer capture, keyboard focus and the horizontal scrub position.
  if (root.dataset.scene !== state.data.id) createLaneControls(key, lane, root);
  const score = $(".score-pill", root);
  if (score.dataset.scope !== state.task) {
    score.dataset.scope = state.task;
    if (state.task === "all") score.textContent = `${lane.passed}/${lane.scores.length} tasks ↗`;
    else {
      const value = lane.scores.find(s => s.task_id === state.task)?.score;
      score.textContent = `${taskCode(state.task)} · ${value === 1 ? "Pass" : value === 0 ? "Fail" : "Unscored"} ↗`;
    }
  }
  $(".prev", root).disabled = !steps.length || position === 0;
  $(".next", root).disabled = !steps.length || position >= steps.length - 1;
  const range = $("input", root);
  range.max = String(Math.max(0, steps.length - 1)); range.value = String(position);
  range.disabled = steps.length < 2;
  range.setAttribute("aria-valuetext", step ? `Step ${step.index}, ${position + 1} of ${steps.length}` : "No matching steps");
  $(".step-count", root).textContent = steps.length ? `${position + 1} / ${steps.length}` : "0 / 0";
  const strip = $(".step-strip", root), scope = [state.stage, state.task, state.filter].join("/");
  if (strip.dataset.scope !== scope) {
    strip.dataset.scope = scope; strip.replaceChildren();
    steps.forEach((s, i) => {
      const b = button(String(s.index).padStart(2, "0"), "step-chip", () => {
        stop(); state.positions[key] = i; renderLane(key); syncHash();
      }, `Step ${s.index} · ${s.title}`);
      b.title = `${kinds[s.kind]} · ${s.title}`; strip.append(b);
    });
  }
  for (const [i, chip] of Array.from(strip.children).entries()) {
    chip.classList.toggle("active", i === position);
    chip.setAttribute("aria-current", i === position ? "step" : "false");
    chip.tabIndex = i === position ? 0 : -1;
  }
  const content = $(".lane-content", root);
  content.replaceChildren();
  const visual = renderVisual(key, step);
  content.append(visual);
  if (!step) {
    const empty = el("div", "empty"), copy = el("div");
    const hasSteps = lane.steps.some(s => s.stage === state.stage && matchesTask(s));
    copy.append(el("b", "", hasSteps ? "No steps match this filter." : "No steps recorded for this event."));
    if (hasSteps) copy.append(button("Show all step types", "text-button", () => {
      $("#filter").value = "all";
      $("#filter").dispatchEvent(new Event("change"));
    }));
    empty.append(copy); content.prepend(empty); return;
  }
  const body = el("div", "step-body"), meta = el("div", "step-meta");
  meta.append(el("span", "kind", `STEP ${step.index}`), el('span', 'execution-mode', ({gui: 'GUI action', native: 'Native interface', context: step.kind === 'native' ? 'System and task context' : kinds[step.kind]})[Observations.mode(step)]));
  const action = step.details?.action;
  const english = ({
    click:"Tap", long_press:"Long press", drag:"Drag", scroll:"Scroll", wait:"Wait",
    open_app:"Open app", navigate_back:"Go back", input_text:"Enter text",
    keyboard_enter:"Press Enter", navigate_home:"Go home"
  })[action?.action_type] || ({
    "用户委托":"User request", "收到公开通知":"Notification", "用户回答":"User response",
    "回复用户":"Reply to user", "GUI 子任务返回":"GUI subtask result", "本次激活结束":"End activation",
    "本次激活达到预算":"Activation budget reached", "规划工具返回":"Planner tool result", "询问用户":"Ask user"
  })[step.title] || (step.kind === "planner" ? step.title : nativeActionLabel(step));
  body.append(meta);
  if (english) body.append(el("h3", "step-heading", english));
  const original = el("h3", "step-title", Observations.title(step));
  original.lang = "zh-CN";
  if (english === original.textContent) $(".step-heading", body).remove();
  body.append(original);
  if (key === "native") {
    const story = state.stories.find(s => s.id === state.data.id);
    const moment = story?.moments.find(m => m.stage === state.stage && m.step === step.index);
    if (moment?.caption) body.append(el("p", "moment-caption", moment.caption));
  }
  body.append(taskBadges(step));
  const rationale = step.kind === "gui" ? step.model_output?.split(/```|\nAction:/)[0]?.replace(/^Thought:\s*/, "").trim() : "";
  const stored = (step.actions || []).map(a => a.arguments?.summary || a.arguments?.question).filter(Boolean).join("\n");
  if (rationale || stored) body.append(el("p", "rationale", rationale || stored));
  const raw = el("details", "trace-details raw-step"); raw.append(el("summary", "", "Action and source"));
  if (step.kind === "gui") {
    const grid = el("div", "gui-layout"), info = el("div");
    info.append(el("div", "action-card"));
    info.firstChild.append(el("div", "action-name", "Executed action"), el("pre", "", pretty(step.details.action)));
    info.append(details("Controller receipt", step.details.receipt));
    grid.append(info); raw.append(grid);
  } else {
    if (step.message) (["planner", "result", "status"].includes(step.kind) ? raw : body).append(el("p", "step-message", pretty(step.message)));
    for (const action of step.actions || []) {
      body.append(visibleToolCall(action, step.results));
      raw.append(actionCard(action, step.results));
    }
    if (step.details) raw.append(details("Event record", step.details));
  }
  if (step.model_output) raw.append(details("Raw model output", step.model_output));
  raw.append(details("Source and original step", {capture_stage: step.capture_stage, original_step: step.original_step,
    recorded_time: step.time, clock: step.clock, session: step.session, activation: step.activation,
    source: step.source, image_role: step.image_role, image_capture_kind: step.image_capture_kind,
    image_observation_source: step.image_observation_source, task_attribution: step.task_attribution, replay: step.replay, ...(step.image_sha256 ? {image_sha256: step.image_sha256} : {})}));
  const execution = el("div", "execution-panel");
  execution.append(body, visual.querySelector(".state-panel"));
  const readback = renderReadback(step); if (readback) execution.append(readback);
  execution.append(raw); visual.append(execution);
  const active = $(".step-chip.active", strip);
  if (active && (active.offsetLeft < strip.scrollLeft + 10 ||
      active.offsetLeft + active.offsetWidth > strip.scrollLeft + strip.clientWidth - 10)) {
    strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
  }
}
function move(key, delta) {
  stop(); state.positions[key] += delta; renderLane(key); syncHash();
}
function advance(delta) {
  let changed = false;
  for (const key of ["native", "claw"]) {
    const n = filtered(key).length;
    const position = Math.max(0, Math.min(n - 1, state.positions[key] + delta));
    changed ||= position !== state.positions[key]; state.positions[key] = position;
    renderLane(key);
  }
  if (!changed) {
    const stages = visibleStages();
    const index = stages.findIndex(s => s.id === state.stage) + delta;
    if (index >= 0 && index < stages.length) {
      state.stage = stages[index].id;
      state.positions = {native: 0, claw: 0};
      if (delta < 0) for (const key of ["native", "claw"]) state.positions[key] = Math.max(0, filtered(key).length - 1);
      renderStages(); renderLane("native"); renderLane("claw");
      changed = true;
    }
  }
  syncHash(); return changed;
}
function stop() {
  clearInterval(state.timer); state.timer = null;
  $("#play").textContent = "▶ Play"; $("#play").setAttribute("aria-label", "Play both trajectories");
}
function play() {
  if (!state.data) return;
  if (state.timer) { stop(); return; }
  $("#play").textContent = "Ⅱ Pause"; $("#play").setAttribute("aria-label", "Pause playback");
  state.timer = setInterval(() => { if (!advance(1)) stop(); }, Number($("#speed").value));
}
function selectStage(id, indices = {}) {
  if (!visibleStages().some(s => s.id === id)) state.task = "all";
  stop(); state.stage = id;
  for (const key of ["native", "claw"]) {
    state.positions[key] = Math.max(0, filtered(key).findIndex(s => s.index === indices[key]));
  }
  renderStages(); renderLane("native"); renderLane("claw"); syncHash();
}
function skipEvent(delta) {
  const stages = visibleStages(), next = stages[stages.findIndex(s => s.id === state.stage) + delta];
  if (next) selectStage(next.id);
}
function renderAbout() {
  const root = $("#about"); root.replaceChildren();
  root.append(el("h2", "", "Reading the comparison"));
  root.append(el("p", "", "Both agents use GPT-5.4. Each column shows one recorded run in the same scenario. Task scores apply to those runs only. English event summaries sit alongside the original Chinese records."));
  root.append(el("p", "", "The timeline groups steps by scenario event. Notifications and scheduled activations follow the preceding event, even when unrelated. OS-native groups tool calls by model step. MobileClaw separates planning and GUI actions. Playback speed and step totals cannot measure efficiency."));
  root.append(el("p", "", "Use each slider independently or play both columns together. A dashed task tag indicates related context only. Selecting a task narrows both columns. A featured moment restores the full scenario."));
  root.append(el("p", "", "Screens come from the archived runs. MobileClaw shows the screen after each GUI action, retains the last observation between actions and labels its opening preview. OS-native can act in the background. For those actions, inspect the tool readback."));
  root.append(el("p", "", "Keyboard shortcuts   ← / → step both columns    ·    [ / ] change events    ·    Space plays or pauses"));
  const original = el("details");
  original.lang = "zh-CN";
  original.append(el("summary", "", "原始说明与来源"), el("p", "", state.data.description));
  for (const note of state.data.notes || []) original.append(el("p", "", note));
  for (const lane of Object.values(state.data.lanes)) if (lane.replay_note) {
    original.append(el("strong", "", lane.name), el("p", "", lane.replay_note));
  }
  root.append(original);
  const link = el("a", "", "Download this scenario (JSON) ↓");
  link.href = `data/${state.data.id}.json`; link.download = `${state.data.id}.json`;
  root.append(link);
}
function renderScores() {
  $("#outcomes-title").textContent = scenarioNames[state.data.id] + " · Outcomes";
  const root = $("#score-table"); root.replaceChildren();
  const table = el("table"), head = el("tr");
  for (const t of ["Task", "OS-native", "MobileClaw"]) head.append(el("th", "", t));
  const thead = el("thead"); thead.append(head); table.append(thead);
  const body = el("tbody");
  for (const {task_id: id, title, request} of state.data.tasks) {
    const row = el("tr"), task = el("td");
    const jump = button(`${taskCode(id)} · ${taskNames[id] || title}`, "task-jump", () => {
      $("#outcomes").close(); selectTask(id);
    });
    jump.title = request;
    task.append(jump, el("div", "task-description", title));
    row.append(task);
    for (const key of ["native", "claw"]) {
      const s = state.data.lanes[key].scores.find(s => s.task_id === id);
      const cell = el("td", s?.score === 1 ? "pass" : "fail", s?.score === 1 ? "Pass" : s?.score === 0 ? "Fail" : "Unscored");
      cell.title = s ? `${s.source}\nSHA256 ${s.sha256}` : "Missing record";
      row.append(cell);
    }
    body.append(row);
  }
  table.append(body); root.append(table);
}
async function loadCase(id, params = null) {
  stop(); const request = ++state.loading; $("#error").hidden = true;
  try {
    const data = await fetchJSON(`data/${id}.json`);
    if (request !== state.loading) return;
    groupOpeningEvents(data);
    state.data = data;
    state.task = data.tasks?.some(t => t.task_id === params?.get("task")) ? params.get("task") : "all";
    const firstRecordedStage = data.stages.find(s => Object.values(data.lanes).some(lane => lane.steps.some(step => step.stage === s.id)));
    const requestedStage = params?.get("stage");
    state.stage = data.stages.find(s => s.id === requestedStage || s.source_events?.some(e => e.id === requestedStage))?.id || (firstRecordedStage || data.stages[0]).id;
    if (!visibleStages().some(s => s.id === state.stage)) state.stage = visibleStages()[0]?.id || data.stages[0].id;
    state.filter = ["all", "actions", "conversation"].includes(params?.get("filter")) ? params.get("filter") : "all";
    $("#filter").value = state.filter;
    const safePosition = v => /^\d+$/.test(v || "") ? Math.min(Number(v), 1000000) : 0;
    state.positions = {native: safePosition(params?.get("n")), claw: safePosition(params?.get("c"))};
    $("#event-source").open = false;
    document.title = `${scenarioNames[id]} · OS-Native Agents · Trajectory viewer`;
    document.querySelectorAll(".case-button").forEach(b => {
      b.classList.toggle("active", b.dataset.id === id);
      b.setAttribute("aria-pressed", String(b.dataset.id === id));
    });
    $("#workspace").hidden = false;
    document.fonts.ready.then(revealStage);
    renderStages(); renderLane("native"); renderLane("claw"); renderAbout(); renderScores(); syncHash();
  } catch (error) {
    if (request !== state.loading) return;
    showError(error);
  } finally {
    if (request === state.loading) $("#loading").hidden = true;
  }
}
function showError(error) {
  $("#loading").hidden = true;
  $("#error").textContent = `Could not load this trajectory. Refresh to try again. ${error.message}`;
  $("#error").hidden = false;
}
let copied;
$("#copy-link").addEventListener("click", async () => {
  stop();
  const link = location.href;
  try {
    await navigator.clipboard.writeText(link);
    $("#copy-link span").textContent = "Copied";
    clearTimeout(copied);
    copied = setTimeout(() => { $("#copy-link span").textContent = "Copy link"; }, 1900);
  } catch {
    $("#share-url").value = link;
    $("#share-dialog").showModal(); $("#share-url").select();
  }
});
$("#close-share").addEventListener("click", () => $("#share-dialog").close());
$("#about-toggle").addEventListener("click", () => {
  stop();
  $("#about").hidden = !$("#about").hidden;
  $("#about-toggle").setAttribute("aria-expanded", String(!$("#about").hidden));
});
new ResizeObserver(revealStage).observe($("#stages"));
$("#lane-switch").addEventListener("click", event => {
  const lane = event.target.dataset.lane;
  if (!lane) return;
  for (const button of $("#lane-switch").children) {
    button.setAttribute("aria-pressed", String(button.dataset.lane === lane));
  }
  $(".lanes").dataset.lane = lane;
  for (const chip of document.querySelectorAll(".step-chip.active")) {
    const strip = chip.parentElement;
    strip.scrollLeft = chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2;
  }
});
$("#outcomes-toggle").addEventListener("click", showOutcomes);
$("#close-outcomes").addEventListener("click", () => $("#outcomes").close());
$("#previous-event").addEventListener("click", () => skipEvent(-1));
$("#next-event").addEventListener("click", () => skipEvent(1));
$("#task-select").addEventListener("change", event => selectTask(event.target.value));
$("#stage-select").addEventListener("change", event => selectStage(event.target.value));
$("#filter").addEventListener("change", () => { stop(); state.filter = $("#filter").value; state.positions = {native: 0, claw: 0}; renderLane("native"); renderLane("claw"); syncHash(); });
$("#play").addEventListener("click", play);
$("#back").addEventListener("click", () => { stop(); advance(-1); });
$("#forward").addEventListener("click", () => { stop(); advance(1); });
$("#speed").addEventListener("change", () => { if (state.timer) { stop(); play(); } });
$("#close-image").addEventListener("click", () => $("#image-dialog").close());
document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
document.addEventListener("keydown", event => {
  if (!state.data || event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented ||
      event.target.closest("input, select, textarea, dialog") || $("dialog[open]")) return;
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    event.preventDefault(); stop();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const chip = event.target.closest(".step-chip");
    if (chip) {
      const lane = chip.closest(".lane");
      move(lane.id, delta);
      $(".step-chip.active", lane).focus({preventScroll: true});
    } else advance(delta);
  }
  if (event.key === "[" || event.key === "]") {
    event.preventDefault(); skipEvent(event.key === "]" ? 1 : -1);
  }
  if (event.code === "Space" && !event.target.closest("button, a, summary, [role=button]")) {
    event.preventDefault(); if (!event.repeat) play();
  }
});
window.addEventListener("hashchange", () => {
  const params = new URLSearchParams(location.hash.slice(1));
  const id = params.get("scene"); if (state.catalog.some(c => c.id === id)) loadCase(id, params);
});
(async () => {
  try {
    const [catalog, guides, stories] = await Promise.all([
      fetchJSON("data/catalog.json"),
      fetchJSON("data/viewer-guides.json").catch(() => ({})),
      fetchJSON("data/stories.json").catch(() => null)
    ]);
    state.catalog = catalog; state.guides = guides; state.stories = stories?.stories || [];
    for (const [i, item] of state.catalog.entries()) {
      const b = button("", "case-button", () => loadCase(item.id));
      b.dataset.id = item.id; b.title = item.title;
      b.append(el("span", "case-number", String(i + 1).padStart(2, "0")),
        el("span", "", scenarioNames[item.id] || item.title));
      $("#cases").append(b);
    }
    // Only the bare viewer starts on a featured pair of steps. Explicit
    // scenario and legacy hashes retain the original opening behavior.
    const story = state.stories.find(s => s.id === catalog[0].id);
    const featured = story?.moments?.[story.default]?.href.split("#")[1];
    const params = new URLSearchParams(location.hash.slice(1) || featured);
    const id = state.catalog.some(c => c.id === params.get("scene")) ? params.get("scene") : state.catalog[0].id;
    await loadCase(id, params);
  } catch (error) { showError(error); }
})();
