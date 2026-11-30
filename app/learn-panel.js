// Counter learns (screen 1): what paid projects of this job type say about
// the hours, under the tally. The math is in learn.js; nothing here is saved.
// Every word goes in with textContent.

// The panel shows for the unsaved calculation or a Quoted project, with hours
// that have no errors and add up to more than 0. Working and Paid projects
// have agreed hours, so it hides there.
function learnApplies(hours) {
  if (!hours || !(hours.total > 0)) return false;
  if (!currentId) return true;
  const timeline = projectTimeline.timelineOf(currentProject());
  return Boolean(timeline) && timeline.stage === "quoted";
}

// Called by renderTotals, so it follows the hours live, and when screen 1
// shows, since a stage may have changed on screen 2.
function renderLearnPanel(hours) {
  const panel = byId("learn-panel");
  const pill = byId("tally-suggest");
  const learned = learnApplies(hours) ? projectLearn.learning(projectList, currentJob()) : null;
  if (!learned) {
    show(panel, false);
    show(pill, false);
    return;
  }
  const total = hours.total;
  const suggested = projectLearn.suggestedHours(learned, total);
  const j = job();
  const name = j.name.toLowerCase();

  byId("learn-source").textContent = "From your " + learned.jobs.length + " paid " + name + " projects";
  byId("learn-title").textContent = learned.direction === "matched"
    ? "Your own work matched what you planned."
    : "Your own work ran about " + Math.abs(learned.percent) + "% " + learned.direction + " what you planned.";

  renderLearnChart(learned.jobs);
  renderLearnAdvice(learned, suggested, total, j);

  show(pill, suggested !== null);
  if (suggested !== null) byId("tally-suggest-hours").textContent = calc.formatHours(suggested);
  show(panel, true);
}

// The chart's parts, in bar order, with their legend names.
const LEARN_PARTS = [
  { key: "planned", label: "You planned" },
  { key: "longer", label: "Took you longer" },
  { key: "unused", label: "Planned but not needed" },
  { key: "client", label: "Client added after yes, not counted" },
];

// One shared scale: the largest of (own + client) and planned on any row,
// times 1.1, up to a whole hour. Rounded to the cent first, so 10 x 1.1
// doesn't become 12 from float noise.
function learnScale(jobs) {
  const largest = Math.max.apply(null, jobs.map(function (item) {
    return Math.max(item.own + item.clientAdded, item.planned);
  }));
  return Math.max(1, Math.ceil(Math.round(largest * 1.1 * 100) / 100));
}

// "+0.5 hrs", "−2 hrs" (with U+2212), or "On plan".
function learnDifference(item) {
  const difference = projectTimeline.roundHours(item.own - item.planned);
  if (difference === 0) return "On plan";
  return (difference > 0 ? "+" : "−") + calc.formatHours(Math.abs(difference));
}

function renderLearnChart(jobs) {
  const chart = byId("learn-chart");
  const facts = byId("learn-facts");
  const legend = byId("learn-legend");
  chart.textContent = "";
  facts.textContent = "";
  legend.textContent = "";
  const scale = learnScale(jobs);
  const used = {};

  jobs.forEach(function (item) {
    const parts = [{ key: "planned", hours: Math.min(item.planned, item.own) }];
    if (item.own > item.planned) parts.push({ key: "longer", hours: item.own - item.planned });
    if (item.own < item.planned) parts.push({ key: "unused", hours: item.planned - item.own });
    if (item.clientAdded > 0) parts.push({ key: "client", hours: item.clientAdded });

    const row = make("div", "learn-row");
    row.appendChild(make("p", "learn-name", item.name));
    const bar = make("div", "learn-bar");
    parts.forEach(function (part) {
      used[part.key] = true;
      const segment = make("span", "learn-part learn-part-" + part.key);
      segment.style.width = (part.hours / scale) * 100 + "%";
      bar.appendChild(segment);
    });
    row.appendChild(bar);
    const value = make("p", "learn-value");
    value.appendChild(make("span", "learn-difference", learnDifference(item)));
    value.appendChild(make("span", "learn-from",
      calc.formatNumber(item.planned) + " → " + calc.formatHours(item.own)));
    row.appendChild(value);
    chart.appendChild(row);

    let fact = item.name + ": planned " + calc.formatHours(item.planned) +
      ", your own work took " + calc.formatNumber(item.own) + ".";
    if (item.clientAdded > 0) fact += " The client added " + calc.formatNumber(item.clientAdded) + ".";
    facts.appendChild(make("li", null, fact));
  });

  LEARN_PARTS.forEach(function (part) {
    if (!used[part.key]) return;
    const entry = make("li", "learn-key");
    entry.appendChild(make("span", "learn-swatch learn-part-" + part.key));
    entry.appendChild(document.createTextNode(part.label));
    legend.appendChild(entry);
  });
}

// "So for this menu, plan 11 hrs, not 10.", then the note. The job is named
// with its phrase, without "a" or "an" ("this set of social posts").
function renderLearnAdvice(learned, suggested, total, j) {
  const advice = byId("learn-advice");
  const note = byId("learn-note");
  advice.textContent = "";
  if (suggested !== null) {
    advice.appendChild(document.createTextNode("So for this " + j.phrase.replace(/^an? /, "") + ", plan "));
    advice.appendChild(make("strong", null, calc.formatHours(suggested)));
    advice.appendChild(document.createTextNode(", not " + calc.formatNumber(total) + "."));
  } else if (learned.direction !== "matched") {
    advice.textContent = "Your " + calc.formatHours(total) + " already allows for that.";
  }
  show(advice, Boolean(advice.textContent));

  const sentences = [];
  if (suggested !== null) {
    sentences.push(learned.direction === "under"
      ? "To use it, take the time off the tasks that usually run short."
      : "To use it, add the extra time to the tasks that usually run long.");
  }
  if (learned.clientAddedAverage > 0) {
    sentences.push("Clients also added about " + calc.formatHours(learned.clientAddedAverage) +
      " per project after saying yes. That isn't counted here, since it's their request, not your planning.");
  }
  note.textContent = sentences.join(" ");
  show(note, sentences.length > 0);
}
