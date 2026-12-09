// Project stages on the result screen (saved projects only): the stage bar
// (Quoted, Working, Paid), the three stage dialogs ("They said yes", "Mark as
// paid", and moving back), the project hero that replaces the hero once a
// project is Working or Paid, and the rate bars. All money math is in
// timeline.js; this file only reads it and writes it onto the page, always
// with textContent.

// Refusals from timeline.js, in plain words.
const STAGE_REFUSALS = {
  "bad-timeline": "This project's stage can't be read, so it can't change.",
  "not-quoted": "This project has already moved past Quoted.",
  "not-working": "This project isn't Working anymore.",
  "already-quoted": "This project is already Quoted.",
  "bad-agreed": "The agreed price needs to be more than $0 and at most $100,000.",
  "bad-planned-hours": "The planned hours need to be more than 0 and at most 1,000. Check them in Edit details.",
  "bad-expenses": "Expenses need to be $100,000 or less to save a stage. Check them in Edit details.",
  "bad-target": "Your target needs to be $100,000 or less to save a stage. Check it in Edit details.",
  "bad-received": "Enter the amount you received, like 310.",
  "bad-actual-hours": "Enter the hours you worked, like 13.",
  "bad-date": "This device's date is earlier than the project's last stage. Check the date and try again.",
  "has-requests": "This project has client requests, so it can't move back to Quoted. Remove them first.",
};

const AGREED_ERROR = "Enter the price they agreed to, like 270.";
const RECEIVED_ERROR = "Enter the amount you received, like 310.";
const WORKED_ERROR = "Enter the hours you worked, like 13.";

// "$25.00", "-$2.00"
function centsMoney(cents) {
  return calc.formatMoney(cents / 100);
}

// "$270", "$270.50"
function centsPrice(cents) {
  return calc.formatPrice(cents / 100);
}

// "Nov 21", or "Nov 21, 2025" when it isn't this year.
function stageDate(iso) {
  return dashDate(iso, new Date());
}

// A dollar amount as a money field shows it: "1,000", "270.50".
function moneyFieldText(amount) {
  const whole = Math.abs(amount - Math.round(amount)) < 0.005;
  return calc.groupDigits(whole ? String(Math.round(amount)) : amount.toFixed(2));
}

function currentTimeline() {
  const project = currentProject();
  return project ? projectTimeline.timelineOf(project) : null;
}

// The calculation's result, or null when it has errors or no hours.
function validCalculation() {
  const checked = calc.validateInputs(readForm(), currentJob());
  const blocking = Object.keys(checked.errors).some(function (name) { return name !== "quote"; });
  if (blocking) return null;
  const r = calc.calculate(checked.values);
  return r.hasHours ? { r: r, values: checked.values } : null;
}

// Where focus goes on screen 2: the first of these that shows.
function heroFocusTarget() {
  return ["project-hero-label", "hero-label", "empty-state", "error-state"].map(byId).filter(function (element) {
    return !element.hidden && !element.closest("[hidden]");
  })[0] || null;
}

// The hero the reveal grows into.
function visibleHeroPanel() {
  return byId("project-hero").hidden ? byId("hero-panel") : byId("project-hero");
}

// The page

// Runs whenever the header or the calculation changes: the stage bar and the
// project hero always match the open project. The draft gets none of it.
function renderStageView() {
  const project = currentProject();
  const timeline = project ? projectTimeline.timelineOf(project) : null;
  const projectMode = Boolean(timeline) && timeline.stage !== "quoted";
  show(byId("stage-row"), Boolean(timeline));
  show(byId("hero-panel"), !projectMode);
  show(byId("project-hero"), projectMode);
  show(byId("project-body"), projectMode);
  syncQuoteTools();
  renderStageNote(project, timeline);
  if (!timeline) return;
  renderStageBar(timeline);
  if (projectMode) {
    renderProjectHero(project, timeline);
    renderPricingState();
  }
}

// The note after "They said yes" or "Mark as paid" (docs/DECISIONS.md 63):
// { projectId, kind }, kind "yes" or "paid". Never saved, so a reload or
// opening the project again shows none. stageNoteFade is set with it, so
// the note fades in once, on the draw right after the stage change.
let stageNote = null;
let stageNoteFade = false;
const STAGE_NOTE_STAGE = { yes: "working", paid: "paid" };

function showStageNote(project, kind) {
  stageNote = { projectId: project.id, kind: kind };
  stageNoteFade = true;
}

function clearStageNote() {
  stageNote = null;
  stageNoteFade = false;
}

// The note's words and mark for a project that just moved. Paid compares the
// real rate with the target in cents: at or above is "Nice work", under says so.
function stageNoteContent(project, kind) {
  const timeline = projectTimeline.timelineOf(project);
  if (kind === "yes") {
    return {
      mark: "yes",
      title: "You got the job.",
      text: centsPrice(timeline.agreedCents) + " agreed. When the client asks for more, press Client asked for more.",
    };
  }
  const rate = projectTimeline.rateNowCents(project);
  const target = timeline.targetCents;
  const start = centsPrice(timeline.receivedCents) + " for " + calc.formatHours(timeline.actualHours) + " is " +
    centsMoney(rate) + "/hr, ";
  if (rate >= target) {
    return {
      mark: "paid",
      title: "Paid. Nice work.",
      text: start + (rate === target ? "right at" : "above") + " your " + centsPrice(target) + " target.",
    };
  }
  return {
    mark: "under",
    title: "Paid. That's one more project done.",
    text: start + centsMoney(target - rate) + " under your target. Every paid project helps you price the next one.",
  };
}

// What screen readers hear after the stage change: the note's own words.
function stageNoteSpoken(project, kind) {
  const content = stageNoteContent(project, kind);
  return content.title + " " + content.text;
}

// A check mark, drawn with SVG elements (no innerHTML). SVG_NS is charts.js's.
function stageNoteCheck() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("focusable", "false");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "M4 10.5l4 4 8-9");
  svg.appendChild(path);
  return svg;
}

// Shows the note only for the open project, while it's still in the stage it
// moved to, and never in read-only mode.
function renderStageNote(project, timeline) {
  const note = byId("stage-note");
  const showing = Boolean(stageNote && project && timeline && !projectsReadOnly &&
    stageNote.projectId === project.id && timeline.stage === STAGE_NOTE_STAGE[stageNote.kind]);
  if (!showing) {
    note.classList.remove("fade-in");
    show(note, false);
    return;
  }
  const content = stageNoteContent(project, stageNote.kind);
  const mark = byId("stage-note-mark");
  if (mark.dataset.mark !== content.mark) {
    mark.dataset.mark = content.mark;
    mark.className = "stage-note-mark " + content.mark;
    mark.textContent = "";
    if (content.mark !== "yes") mark.appendChild(stageNoteCheck());
  }
  byId("stage-note-title").textContent = content.title;
  byId("stage-note-text").textContent = content.text;
  show(note, true);
  if (stageNoteFade) {
    stageNoteFade = false;
    note.classList.remove("fade-in");
    // Restart the fade even if the class was still on from an earlier note.
    void note.offsetWidth;
    note.classList.add("fade-in");
  }
}

// The fade plays once: without the class, showing the note again (after
// Edit details, say) doesn't replay it.
function endStageNoteFade(event) {
  if (event.animationName === "stage-note-in") event.currentTarget.classList.remove("fade-in");
}

// Set by applyStage just before it saves, so the white thumb slides only
// when the stage changes on the page, never on open, reload, or Back.
let slideStage = false;
const STAGE_INDEX = { quoted: 0, working: 1, paid: 2 };

function renderStageBar(timeline) {
  const stage = timeline.stage;
  const steps = byId("stage-steps");
  steps.querySelectorAll("li").forEach(function (item) {
    if (item.dataset.stage === stage) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  });
  if (slideStage) {
    slideStage = false;
    slideStageThumb(steps);
  }
  steps.style.setProperty("--stage-index", STAGE_INDEX[stage]);

  // Read only (a newer version saved the projects): nothing can change stage.
  const forward = byId("stage-forward");
  const back = byId("stage-back");
  if (stage === "quoted") {
    const action = validCalculation() ? "yes" : "fix";
    forward.dataset.action = action;
    forward.textContent = action === "yes" ? "They said yes" : "Fix the details to continue";
  } else if (stage === "working") {
    forward.dataset.action = "paid";
    forward.textContent = "Mark as paid";
  }
  show(forward, stage !== "paid" && !projectsReadOnly);
  // Working: "Mark as paid" steps back to an outline; "Client asked for
  // more" (app/requests.js) is the filled action.
  forward.classList.toggle("outline", stage === "working");
  show(byId("stage-request"), stage === "working" && !projectsReadOnly);

  show(byId("stage-paid-on"), stage === "paid");
  if (stage === "paid") byId("stage-paid-on").textContent = "Paid " + stageDate(timeline.paidAt);

  show(back, stage !== "quoted" && !projectsReadOnly);
  back.textContent = stage === "paid" ? "Move back to Working" : "Move back to Quoted";
}

// Turns the thumb's transition on for one slide. The thumb is
// #stage-steps::before, so its transitionend fires on #stage-steps. It goes
// off when the slide ends, or after 400ms if it never runs (reduced motion,
// or no move).
function slideStageThumb(steps) {
  steps.classList.add("stage-steps-animate");
  let timer = null;
  function done() {
    clearTimeout(timer);
    steps.removeEventListener("transitionend", ended);
    steps.classList.remove("stage-steps-animate");
  }
  function ended(event) {
    if (event.target === steps && event.propertyName === "transform") done();
  }
  steps.addEventListener("transitionend", ended);
  timer = setTimeout(done, 400);
}

function renderProjectHero(project, timeline) {
  const paid = timeline.stage === "paid";
  const rate = projectTimeline.rateNowCents(project);
  const planned = projectTimeline.plannedRateCents(project);
  const jobInfo = calc.JOBS[project.job];

  byId("project-hero-label").textContent = paid
    ? "This project really paid, after expenses"
    : "This project pays now, after expenses";
  byId("project-hero-sign").textContent = rate < 0 ? "-" : "";
  byId("project-hero-amount").textContent = centsMoney(Math.abs(rate)).slice(1);
  byId("project-hero-spoken").textContent = centsMoney(rate) + " per hour";
  byId("project-hero-job").textContent = (jobInfo ? jobInfo.name + " · " : "") +
    (paid ? "paid " + stageDate(timeline.paidAt) : "working since " + stageDate(timeline.workingAt));
  // Working counts the client requests so far: the agreed price plus every
  // charge, over the planned hours plus every request's hours.
  const soFar = paid ? null : projectTimeline.paidDefaults(project);
  const hours = paid ? timeline.actualHours : soFar.actualHours;
  const money = paid ? timeline.receivedCents : soFar.receivedCents;
  byId("project-hero-sentence").textContent = calc.formatHours(hours) + " for " + centsPrice(money) +
    ". You planned " + centsMoney(planned) + " an hour.";

  const hasRequests = timeline.requests.length > 0;
  const hoursUnit = isOne(hours) ? "hr" : "hrs";
  renderProjectStats(paid ? [
    { label: "Received", value: centsPrice(money) },
    { label: "Real hours", value: calc.formatNumber(hours), unit: hoursUnit },
    { label: "Planned rate", value: centsMoney(planned), unit: "/hr" },
  ] : [
    { label: "Agreed price", value: centsPrice(money), unit: requestChargesUnit(timeline) },
    { label: hasRequests ? "Hours so far" : "Hours planned", value: calc.formatNumber(hours),
      unit: hoursUnit + requestHoursUnit(timeline) },
    { label: "Planned rate", value: centsMoney(planned), unit: "/hr" },
  ]);

  const rows = [{
    label: "Planned",
    note: stageDate(timeline.workingAt) + " · agreed " + centsPrice(timeline.agreedCents) +
      " for " + calc.formatHours(timeline.plannedHours),
    cents: planned, fill: "planned",
  }].concat(requestRows(project, timeline));
  if (paid) rows.push({ label: "Real", note: stageDate(timeline.paidAt), cents: rate });
  renderRateBars(byId("project-rate-bars"), rows, timeline.targetCents);
  show(byId("project-rates-note"), !paid && !hasRequests);
  fitProjectNumber();
}

// The same stat look as the result's stats, without the count-up.
function renderProjectStats(items) {
  const list = byId("project-stats");
  list.textContent = "";
  items.forEach(function (item) {
    const group = document.createElement("div");
    const value = make("dd");
    value.appendChild(make("span", "stat-number", item.value));
    if (item.unit) value.appendChild(make("span", "stat-unit", item.unit));
    group.append(make("dt", null, item.label), value);
    list.appendChild(group);
  });
  fitStats();
}

// Working or Paid with a calculation that has errors or no hours: the hero
// that would say so is hidden, so the line goes under "Your pricing".
function renderPricingState() {
  const source = ["empty-state", "error-state"].map(byId).filter(function (element) { return !element.hidden; })[0];
  const state = byId("pricing-state");
  show(state, Boolean(source));
  state.textContent = source ? source.textContent : "";
}

// The rate bars (one component: the project's section, the Mark as paid
// dialog, and the Client asked for more dialog). Every bar in one chart shares
// one scale, from $0. One target notch per bar, labeled once above the first.
// The bars are hidden from screen readers; the names and values next to them
// are text, read in order. rows:
//   label, note, cents
//   fill: "planned" (--ink-3), "now" (coral), "off" (--choice-off), or none (--charcoal)
//   deltaCents: the change from the row before, shown under the value
//   actions: [{ text, label, action, requestId }], small buttons after the note
//   choice: { name, value, checked, describedBy }, the whole row a radio's label
// Choice rows go in one fieldset, after the rows before them, with
// options.legend as its (visually hidden) legend.
function renderRateBars(container, rows, targetCents, options) {
  const scale = projectTimeline.barScaleCents(rows.map(function (row) { return row.cents; }), targetCents);
  const notchAt = projectTimeline.barShare(targetCents, scale);
  container.textContent = "";
  let choices = null;
  rows.forEach(function (row, i) {
    // A label holds only phrasing content, so a choice row is all spans.
    const block = row.choice ? "span" : "div";
    const element = make(row.choice ? "label" : "div", "rbar-row" + (row.choice ? " rbar-choice" : ""));
    const name = make(block, "rbar-name");
    const label = make("span", "rbar-label");
    if (row.choice) {
      const input = document.createElement("input");
      input.type = "radio";
      input.name = row.choice.name;
      input.value = row.choice.value;
      input.checked = Boolean(row.choice.checked);
      if (row.choice.describedBy) input.setAttribute("aria-describedby", row.choice.describedBy);
      label.appendChild(input);
    }
    label.append(row.label);
    name.appendChild(label);
    if (row.note || row.actions) {
      const note = make("span", "rbar-date" + (row.actions ? " rbar-note" : ""));
      if (row.note) note.appendChild(make("span", null, row.note));
      (row.actions || []).forEach(function (action) {
        const button = make("button", "rbar-action", action.text);
        button.type = "button";
        button.dataset.action = action.action;
        button.dataset.requestId = action.requestId;
        button.setAttribute("aria-label", action.label);
        note.appendChild(button);
      });
      name.appendChild(note);
    }

    const track = make(block, "rbar-track");
    track.setAttribute("aria-hidden", "true");
    const fill = make(block, "rbar-fill" + (row.fill ? " " + row.fill : ""));
    fill.style.width = projectTimeline.barShare(row.cents, scale) * 100 + "%";
    const notch = make(block, "rbar-notch" + (notchAt < 0.12 ? " at-start" : ""));
    notch.style.left = notchAt * 100 + "%";
    if (i === 0) notch.appendChild(make("span", "rbar-target", "Target " + centsPrice(targetCents)));
    track.append(fill, notch);

    const value = make(row.choice ? "span" : "p", "rbar-value", row.cents === null ? "" : centsMoney(row.cents));
    if (row.cents !== null) value.appendChild(make("span", "rbar-unit", "/hr"));
    if (typeof row.deltaCents === "number") value.appendChild(make("span", "rbar-delta", signedCents(row.deltaCents)));
    element.append(name, track, value);

    if (row.choice && !choices) {
      choices = make("fieldset", "request-choices");
      choices.appendChild(make("legend", "visually-hidden", (options && options.legend) || ""));
      container.appendChild(choices);
    }
    (row.choice ? choices : container).appendChild(element);
  });
  container.appendChild(make("p", "visually-hidden", "Your target: " + centsMoney(targetCents) + " an hour."));
}

// A change in the rate: "+$0.47", "−$2.27" (the minus sign, like the
// dashboard), or "$0.00" when nothing moved.
function signedCents(cents) {
  if (cents > 0) return "+" + centsMoney(cents);
  if (cents < 0) return MINUS + centsMoney(-cents);
  return centsMoney(0);
}

// The project hero's number stays on one line and shrinks to fit, like the hero's.
function fitProjectNumber() {
  const digits = document.querySelector(".project-digits");
  const unit = digits.querySelector(".hero-unit");
  digits.style.fontSize = "";
  unit.style.fontSize = "";
  const room = byId("project-summary").clientWidth;
  if (!room || digits.scrollWidth <= room) return;
  const baseSize = parseFloat(getComputedStyle(digits).fontSize);
  const baseUnit = parseFloat(getComputedStyle(unit).fontSize);
  let scale = 1;
  for (let i = 0; i < 2 && digits.scrollWidth > room; i++) {
    scale *= room / digits.scrollWidth;
    digits.style.fontSize = Math.floor(baseSize * scale) + "px";
    unit.style.fontSize = Math.floor(baseUnit * scale * 10) / 10 + "px";
  }
}

// Dialogs

function showRefusal(id, reason) {
  const element = byId(id);
  element.textContent = "";
  if (reason) {
    element.innerHTML = ALERT_ICON;
    element.appendChild(make("span", "error-text", STAGE_REFUSALS[reason] || STAGE_REFUSALS["bad-timeline"]));
  }
  show(element, Boolean(reason));
}

// After a stage change: save, close, show the new stage, focus the hero, and say so.
function applyStage(project, message) {
  finishPlays();
  const now = new Date();
  const saved = Object.assign({}, project, { edited: now.toISOString() });
  projectList = projectList.map(function (item) { return item.id === saved.id ? saved : item; });
  closePanels();
  slideStage = true;
  persist();
  // persist redraws the stage bar, which uses the flag; never let it linger.
  slideStage = false;
  // The hero that's showing now may never have been measured.
  relayoutCharts();
  const target = heroFocusTarget();
  if (target) target.focus({ preventScroll: true });
  announce(message);
}

// "They said yes" (or "Fix the details to continue", or "Mark as paid").
let workingPlan = null;

function onStageForward(event) {
  const action = event.currentTarget.dataset.action;
  if (action === "fix") editDetails();
  else if (action === "yes") openWorkingDialog(event.currentTarget);
  else if (action === "paid") openPaidDialog(event.currentTarget);
}

function openWorkingDialog(opener) {
  const check = validCalculation();
  if (!check) {
    editDetails();
    return;
  }
  // The price and work in the reply: the picked way to close the gap, if any.
  const option = pickedOption();
  const price = option ? option.price : check.r.quote.amount;
  workingPlan = {
    hours: projectTimeline.roundHours(option ? option.hours : check.r.hours.total),
    expensesCents: Math.round(check.values.expenses * 100),
    targetCents: Math.round(check.values.rate * 100),
  };
  openDialog("working-panel", opener);
  const input = byId("agreed-price");
  setFieldError(input, "");
  showRefusal("working-refusal", null);
  input.value = moneyFieldText(price);
  renderAgreedLine();
  input.focus({ preventScroll: true });
  input.select();
}

// "That's $25.00 an hour after expenses for 10 hours."
function renderAgreedLine() {
  const cents = projectTimeline.dollarsToCents(byId("agreed-price").value);
  const rate = projectTimeline.rateAfterCents(cents, workingPlan.expensesCents, workingPlan.hours);
  const line = byId("agreed-line");
  show(line, rate !== null);
  if (rate !== null) {
    line.textContent = "That's " + centsMoney(rate) + " an hour after expenses for " + hoursInWords(workingPlan.hours) + ".";
  }
}

function onAgreedInput() {
  const input = byId("agreed-price");
  showRefusal("working-refusal", null);
  if (input.getAttribute("aria-invalid")) {
    setFieldError(input, projectTimeline.dollarsToCents(input.value) === null ? AGREED_ERROR : "");
  }
  renderAgreedLine();
}

function submitWorking(event) {
  event.preventDefault();
  const input = byId("agreed-price");
  const cents = projectTimeline.dollarsToCents(input.value);
  setFieldError(input, cents === null ? AGREED_ERROR : "");
  if (cents === null) {
    input.focus();
    return;
  }
  const result = projectTimeline.markWorking(currentProject(), {
    agreedCents: cents,
    plannedHours: workingPlan.hours,
    expensesCents: workingPlan.expensesCents,
    targetCents: workingPlan.targetCents,
  }, new Date());
  if (!result.ok) {
    showRefusal("working-refusal", result.reason);
    return;
  }
  showStageNote(result.project, "yes");
  applyStage(result.project, stageNoteSpoken(result.project, "yes"));
}

// "Mark as paid": the amount received and the real hours.
function openPaidDialog(opener) {
  const project = currentProject();
  const defaults = projectTimeline.paidDefaults(project);
  if (!defaults) return;
  openDialog("paid-panel", opener);
  const amount = byId("paid-amount");
  const hours = byId("paid-hours");
  setFieldError(amount, "");
  setFieldError(hours, "");
  showRefusal("paid-refusal", null);
  amount.value = moneyFieldText(defaults.receivedCents / 100);
  hours.value = String(defaults.actualHours);
  renderPaidResult();
  amount.focus({ preventScroll: true });
  amount.select();
}

// "This project really paid, after expenses", the rate, and Planned and Real.
function renderPaidResult() {
  const project = currentProject();
  const timeline = currentTimeline();
  if (!timeline || timeline.stage !== "working") return;
  const cents = projectTimeline.dollarsToCents(byId("paid-amount").value);
  const hours = projectTimeline.hoursFromText(byId("paid-hours").value);
  const rate = projectTimeline.rateAfterCents(cents, timeline.expensesCents, hours);
  const number = byId("paid-result-number");
  number.textContent = rate === null ? "" : centsMoney(rate);
  if (rate !== null) number.appendChild(make("span", "paid-result-unit", "/hr"));
  show(number, rate !== null);
  const rows = [{ label: "Planned", cents: projectTimeline.plannedRateCents(project), fill: "planned" }];
  if (rate !== null) rows.push({ label: "Real", cents: rate });
  renderRateBars(byId("paid-rate-bars"), rows, timeline.targetCents);
}

function paidErrors() {
  return {
    amount: projectTimeline.dollarsToCents(byId("paid-amount").value) === null ? RECEIVED_ERROR : "",
    hours: projectTimeline.hoursFromText(byId("paid-hours").value) === null ? WORKED_ERROR : "",
  };
}

function onPaidInput() {
  showRefusal("paid-refusal", null);
  const errors = paidErrors();
  ["amount", "hours"].forEach(function (name) {
    const input = byId("paid-" + name);
    if (input.getAttribute("aria-invalid")) setFieldError(input, errors[name]);
  });
  renderPaidResult();
}

function submitPaid(event) {
  event.preventDefault();
  const errors = paidErrors();
  setFieldError(byId("paid-amount"), errors.amount);
  setFieldError(byId("paid-hours"), errors.hours);
  if (errors.amount || errors.hours) {
    byId(errors.amount ? "paid-amount" : "paid-hours").focus();
    return;
  }
  const result = projectTimeline.markPaid(currentProject(), {
    receivedCents: projectTimeline.dollarsToCents(byId("paid-amount").value),
    actualHours: projectTimeline.hoursFromText(byId("paid-hours").value),
  }, new Date());
  if (!result.ok) {
    showRefusal("paid-refusal", result.reason);
    return;
  }
  showStageNote(result.project, "paid");
  applyStage(result.project, stageNoteSpoken(result.project, "paid"));
}

// Moving back one stage, after a confirm. Focus starts on Cancel, the safe choice.
function openBackDialog(event) {
  const timeline = currentTimeline();
  if (!timeline || timeline.stage === "quoted") return;
  const toWorking = timeline.stage === "paid";
  byId("back-question").textContent = toWorking ? "Move back to Working?" : "Move back to Quoted?";
  byId("back-text").textContent = toWorking
    ? "The amount received and real hours are cleared."
    : "The agreed price is cleared.";
  showRefusal("back-refusal", null);
  openDialog("back-panel", event.currentTarget);
  byId("back-cancel").focus({ preventScroll: true });
}

function confirmBack() {
  const result = projectTimeline.moveBack(currentProject(), new Date());
  if (!result.ok) {
    showRefusal("back-refusal", result.reason);
    return;
  }
  const stage = projectTimeline.timelineOf(result.project).stage;
  clearStageNote();
  applyStage(result.project, stage === "working" ? "Moved back to Working" : "Moved back to Quoted");
}

// Money fields in the dialogs show commas when not focused, like the others.
function groupOnLeave(event) {
  event.target.value = calc.groupDigits(event.target.value);
}
