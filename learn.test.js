// Counter learns tests. Run with: node learn.test.js
// Uses only Node's built-in assert, so nothing needs installing.

const assert = require("assert");
const projectLearn = require("./learn.js");
const projectTimeline = require("./timeline.js");

let passed = 0;
let failed = 0;

function group(title) {
  console.log("\n" + title);
}

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log("  PASS  " + name);
  } catch (error) {
    failed++;
    console.log("  FAIL  " + name);
    console.log("        " + error.message.split("\n").join("\n        "));
  }
}

// Freezes an object and everything in it, so a function that changes its
// input throws (in strict mode) or leaves it as it was, and the test sees it.
function deepFreeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

const INPUTS = { count: "2", rounds: "2", setupHours: "2", itemHours: "2", communicationHours: "1.5",
  roundHours: "1.5", deliveryHours: "1", rate: "25", expenses: "20", offerStatus: "amount", offer: "200" };

// A project in a stage. Paid ones take { planned, actual, requests (hours),
// paidAt }; Working ones take { planned, requests }.
let nextId = 1;
function project(name, job, stage, details) {
  const d = details || {};
  const id = "p" + nextId++;
  const base = {
    id: id, name: name, field: "graphic", job: job, inputs: copy(INPUTS),
    quote: "", reply: "", replyEdited: false, gapChoice: "",
    created: "2026-09-01T10:00:00.000Z", edited: "2026-09-02T10:00:00.000Z",
  };
  if (stage === "quoted") return deepFreeze(base);
  const requests = (d.requests || []).map(function (hours, i) {
    return { id: id + "r" + i, at: "2026-09-05T10:00:00.000Z", text: "Extra request", hours: hours,
      decision: i % 2 ? "charge" : "free", rateCents: 2500,
      chargeCents: i % 2 ? projectTimeline.requestChargeCents(hours, 2500) : 0 };
  });
  const timeline = {
    stage: stage, quotedAt: base.created, workingAt: "2026-09-03T10:00:00.000Z", paidAt: null,
    agreedCents: 27000, plannedHours: d.planned, expensesCents: 2000, targetCents: 2500,
    requests: requests, receivedCents: null, actualHours: null,
  };
  if (stage === "paid") {
    timeline.paidAt = d.paidAt;
    timeline.receivedCents = 31000;
    timeline.actualHours = d.actual;
  }
  const result = Object.assign(base, { timeline: timeline });
  assert.ok(projectTimeline.timelineOf(result), name + " should have a valid timeline");
  return deepFreeze(result);
}

// The three menus from the design, Luigi's newest.
const LUIGI = project("Luigi's menu", "menu", "paid", { planned: 10, actual: 13, requests: [2.5], paidAt: "2026-11-20T10:00:00.000Z" });
const LUNA = project("Luna Café menu", "menu", "paid", { planned: 12, actual: 14.5, requests: [1], paidAt: "2026-11-10T10:00:00.000Z" });
const TACO = project("Taco Spot menu", "menu", "paid", { planned: 8, actual: 11, requests: [2], paidAt: "2026-10-30T10:00:00.000Z" });
const THREE = deepFreeze([TACO, LUIGI, LUNA]);

function close(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 1e-9, (message || "") + " expected " + expected + ", got " + actual);
}

function names(jobs) {
  return jobs.map(function (job) { return job.name; });
}

// Three paid menus with these planned and own hours, no requests.
function menus(pairs) {
  return pairs.map(function (pair, i) {
    return project("Menu " + i, "menu", "paid", {
      planned: pair[0], actual: pair[1], paidAt: "2026-11-0" + (i + 1) + "T10:00:00.000Z",
    });
  });
}

group("learnedJobs");

test("The three menus, newest first, with own hours less the client's", function () {
  const jobs = projectLearn.learnedJobs(THREE, "menu");
  assert.deepStrictEqual(names(jobs), ["Luigi's menu", "Luna Café menu", "Taco Spot menu"]);
  assert.deepStrictEqual(jobs.map(function (j) { return j.own; }), [10.5, 13.5, 9]);
  assert.deepStrictEqual(jobs.map(function (j) { return j.clientAdded; }), [2.5, 1, 2]);
  assert.deepStrictEqual(jobs.map(function (j) { return j.planned; }), [10, 12, 8]);
  close(jobs[0].ratio, 1.05);
  assert.strictEqual(jobs[0].id, LUIGI.id);
  assert.strictEqual(jobs[0].paidAt, "2026-11-20T10:00:00.000Z");
});

test("Free and charged requests both count as client hours", function () {
  const both = project("Both", "menu", "paid", { planned: 10, actual: 14, requests: [1, 1.5], paidAt: "2026-11-01T10:00:00.000Z" });
  const jobs = projectLearn.learnedJobs([both], "menu");
  assert.strictEqual(jobs[0].clientAdded, 2.5);
  assert.strictEqual(jobs[0].own, 11.5);
});

test("Hours are rounded the way they're saved", function () {
  const odd = project("Odd", "menu", "paid", { planned: 10, actual: 10.3, requests: [0.1, 0.1, 0.1], paidAt: "2026-11-01T10:00:00.000Z" });
  const jobs = projectLearn.learnedJobs([odd], "menu");
  assert.strictEqual(jobs[0].clientAdded, 0.3);
  assert.strictEqual(jobs[0].own, 10);
});

test("Paid logos don't count toward menus", function () {
  const logo = project("Logo", "logo", "paid", { planned: 10, actual: 11, paidAt: "2026-11-25T10:00:00.000Z" });
  assert.deepStrictEqual(names(projectLearn.learnedJobs(THREE.concat([logo]), "menu")), names(projectLearn.learnedJobs(THREE, "menu")));
  assert.deepStrictEqual(names(projectLearn.learnedJobs(THREE.concat([logo]), "logo")), ["Logo"]);
});

test("Quoted and Working projects don't count", function () {
  const quoted = project("Quoted menu", "menu", "quoted");
  const working = project("Working menu", "menu", "working", { planned: 10, requests: [1] });
  assert.deepStrictEqual(projectLearn.learnedJobs([quoted, working], "menu"), []);
});

test("A project whose timeline isn't valid doesn't count", function () {
  const broken = deepFreeze(Object.assign(copy(LUIGI), { timeline: { stage: "paid" } }));
  assert.deepStrictEqual(projectLearn.learnedJobs([broken], "menu"), []);
});

test("Outliers are left out: own hours 3 times or under half of planned", function () {
  const triple = project("Triple", "menu", "paid", { planned: 5, actual: 15, paidAt: "2026-11-25T10:00:00.000Z" });
  const third = project("Third", "menu", "paid", { planned: 9, actual: 3, paidAt: "2026-11-26T10:00:00.000Z" });
  assert.deepStrictEqual(names(projectLearn.learnedJobs(THREE.concat([triple, third]), "menu")),
    ["Luigi's menu", "Luna Café menu", "Taco Spot menu"]);
});

test("Exactly 0.5 and 2 times planned still count", function () {
  const list = menus([[10, 5], [10, 20]]);
  assert.strictEqual(projectLearn.learnedJobs(list, "menu").length, 2);
});

test("Own hours of 0 or less are left out", function () {
  const allClient = project("All client", "menu", "paid", { planned: 10, actual: 2, requests: [2], paidAt: "2026-11-25T10:00:00.000Z" });
  assert.deepStrictEqual(projectLearn.learnedJobs([allClient], "menu"), []);
});

test("Only the 5 newest count", function () {
  const sixth = project("Sixth", "menu", "paid", { planned: 10, actual: 10, paidAt: "2026-11-24T10:00:00.000Z" });
  const seventh = project("Seventh", "menu", "paid", { planned: 10, actual: 10, paidAt: "2026-11-25T10:00:00.000Z" });
  const old4 = project("Fourth", "menu", "paid", { planned: 10, actual: 10, paidAt: "2026-10-01T10:00:00.000Z" });
  const old5 = project("Fifth", "menu", "paid", { planned: 10, actual: 10, paidAt: "2026-10-02T10:00:00.000Z" });
  const jobs = projectLearn.learnedJobs(THREE.concat([old4, old5, sixth, seventh]), "menu");
  assert.deepStrictEqual(names(jobs), ["Seventh", "Sixth", "Luigi's menu", "Luna Café menu", "Taco Spot menu"]);
});

test("Custom projects never learn", function () {
  const customs = [0, 1, 2].map(function (i) {
    return project("Custom " + i, "custom", "paid", { planned: 10, actual: 11, paidAt: "2026-11-0" + (i + 1) + "T10:00:00.000Z" });
  });
  assert.deepStrictEqual(projectLearn.learnedJobs(customs, "custom"), []);
});

test("Not a list gives an empty list", function () {
  assert.deepStrictEqual(projectLearn.learnedJobs(null, "menu"), []);
  assert.deepStrictEqual(projectLearn.learnedJobs([null, 3, "x"], "menu"), []);
});

group("learning");

test("The three menus: 10% over, 2 hrs added by clients on average", function () {
  const learned = projectLearn.learning(THREE, "menu");
  close(learned.ratio, 1.1);
  assert.strictEqual(learned.percent, 10);
  assert.strictEqual(learned.direction, "over");
  assert.strictEqual(learned.clientAddedAverage, 2);
  assert.deepStrictEqual(names(learned.jobs), ["Luigi's menu", "Luna Café menu", "Taco Spot menu"]);
});

test("2 paid menus give null", function () {
  assert.strictEqual(projectLearn.learning([LUIGI, LUNA], "menu"), null);
});

test("Paid logos don't make 3 menus", function () {
  const logo = project("Logo", "logo", "paid", { planned: 10, actual: 11, paidAt: "2026-11-25T10:00:00.000Z" });
  assert.strictEqual(projectLearn.learning([LUIGI, LUNA, logo], "menu"), null);
});

test("Quoted and Working menus don't make 3", function () {
  const quoted = project("Quoted menu", "menu", "quoted");
  const working = project("Working menu", "menu", "working", { planned: 10 });
  assert.strictEqual(projectLearn.learning([LUIGI, LUNA, quoted, working], "menu"), null);
});

test("A 4th menu at 3 times planned is left out, so nothing changes", function () {
  const triple = project("Triple", "menu", "paid", { planned: 5, actual: 15, paidAt: "2026-11-25T10:00:00.000Z" });
  assert.deepStrictEqual(projectLearn.learning(THREE.concat([triple]), "menu"), projectLearn.learning(THREE, "menu"));
});

test("A 6th and 7th newer menu: only the 5 newest count", function () {
  const extra = [
    project("Fourth", "menu", "paid", { planned: 10, actual: 10, paidAt: "2026-10-01T10:00:00.000Z" }),
    project("Fifth", "menu", "paid", { planned: 10, actual: 10, paidAt: "2026-10-02T10:00:00.000Z" }),
    project("Sixth", "menu", "paid", { planned: 10, actual: 12, paidAt: "2026-11-24T10:00:00.000Z" }),
    project("Seventh", "menu", "paid", { planned: 10, actual: 12, paidAt: "2026-11-25T10:00:00.000Z" }),
  ];
  const learned = projectLearn.learning(THREE.concat(extra), "menu");
  assert.strictEqual(learned.jobs.length, 5);
  // 10.5 + 13.5 + 9 + 12 + 12 = 57 own over 10 + 12 + 8 + 10 + 10 = 50 planned.
  close(learned.ratio, 57 / 50);
  assert.strictEqual(learned.percent, 14);
  // (2.5 + 1 + 2) / 5 = 1.1, to the nearest 0.5.
  assert.strictEqual(learned.clientAddedAverage, 1);
});

test("Custom gives null", function () {
  const customs = [0, 1, 2].map(function (i) {
    return project("Custom " + i, "custom", "paid", { planned: 10, actual: 11, paidAt: "2026-11-0" + (i + 1) + "T10:00:00.000Z" });
  });
  assert.strictEqual(projectLearn.learning(customs, "custom"), null);
});

test("Under: planned 10, own 9 on all three", function () {
  const learned = projectLearn.learning(menus([[10, 9], [10, 9], [10, 9]]), "menu");
  assert.strictEqual(learned.percent, -10);
  assert.strictEqual(learned.direction, "under");
  assert.strictEqual(learned.clientAddedAverage, 0);
  assert.strictEqual(projectLearn.suggestedHours(learned, 10), 9);
});

test("Matched: a 2% difference", function () {
  const learned = projectLearn.learning(menus([[10, 10.2], [10, 10.2], [10, 10.2]]), "menu");
  assert.strictEqual(learned.percent, 2);
  assert.strictEqual(learned.direction, "matched");
  assert.strictEqual(projectLearn.suggestedHours(learned, 10), null);
});

test("3% either way is over or under", function () {
  assert.strictEqual(projectLearn.learning(menus([[10, 10.3], [10, 10.3], [10, 10.3]]), "menu").direction, "over");
  assert.strictEqual(projectLearn.learning(menus([[10, 9.7], [10, 9.7], [10, 9.7]]), "menu").direction, "under");
  assert.strictEqual(projectLearn.learning(menus([[10, 10], [10, 10], [10, 10]]), "menu").percent, 0);
});

group("suggestedHours");

test("10 planned hours on the three menus: 11", function () {
  assert.strictEqual(projectLearn.suggestedHours(projectLearn.learning(THREE, "menu"), 10), 11);
  assert.strictEqual(projectLearn.suggestedHours(projectLearn.learning(THREE, "menu"), 20), 22);
});

test("Rounded to the nearest 0.5 hr", function () {
  // 11.5 x 1.1 = 12.65, so 12.5.
  assert.strictEqual(projectLearn.suggestedHours(projectLearn.learning(THREE, "menu"), 11.5), 12.5);
});

test("Within 0.5 hr of the plan: null", function () {
  // 3 x 1.1 = 3.3, so 3.5: 0.5 apart, still a suggestion. 2 x 1.1 = 2.2, so 2: the same.
  const learned = projectLearn.learning(THREE, "menu");
  assert.strictEqual(projectLearn.suggestedHours(learned, 3), 3.5);
  assert.strictEqual(projectLearn.suggestedHours(learned, 2), null);
  assert.strictEqual(projectLearn.suggestedHours(learned, 2.2), null);
});

test("Never below 0.5", function () {
  const learned = projectLearn.learning(menus([[10, 5], [10, 5], [10, 5]]), "menu");
  assert.strictEqual(projectLearn.suggestedHours(learned, 1.5), 1);
  assert.strictEqual(projectLearn.suggestedHours(learned, 1), 0.5);
  assert.strictEqual(projectLearn.suggestedHours(learned, 0.75), null);
});

test("Nothing learned, or no hours planned: null", function () {
  const learned = projectLearn.learning(THREE, "menu");
  assert.strictEqual(projectLearn.suggestedHours(null, 10), null);
  assert.strictEqual(projectLearn.suggestedHours(learned, 0), null);
  assert.strictEqual(projectLearn.suggestedHours(learned, -5), null);
  assert.strictEqual(projectLearn.suggestedHours(learned, NaN), null);
  assert.strictEqual(projectLearn.suggestedHours(learned, "10"), null);
});

group("Inputs");

test("The inputs aren't changed", function () {
  const before = copy(THREE);
  const learned = projectLearn.learning(THREE, "menu");
  projectLearn.learnedJobs(THREE, "menu");
  projectLearn.suggestedHours(deepFreeze(learned), 10);
  assert.deepStrictEqual(copy(THREE), before);
});

console.log("\n" + passed + " passed, " + failed + " failed");
if (failed) process.exit(1);
