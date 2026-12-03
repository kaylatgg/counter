// Download spreadsheet (CSV) tests. Run with: node spreadsheet.test.js
// Uses only Node's built-in assert, so nothing needs installing.

const assert = require("assert");
const projectSpreadsheet = require("./spreadsheet.js");
const projectStore = require("./projects.js");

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

const BOM = "﻿";
const HEADER = "Name,Job,Stage,Quoted on,Working since,Paid on,Target rate ($/hr),Expenses ($),Estimate ($)," +
  "Offer ($),Agreed ($),Charged extra ($),Received ($),Planned hours,Free request hours,Charged request hours," +
  "Real hours,Rate after expenses ($/hr)";
const NOW = new Date(2026, 11, 2, 12);

// Reads the CSV back into rows of fields, the way a spreadsheet would.
function parse(text) {
  assert.strictEqual(text.charAt(0), BOM);
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 1; i < text.length; i++) {
    const c = text.charAt(i);
    if (inQuotes) {
      if (c === '"' && text.charAt(i + 1) === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\r" && text.charAt(i + 1) === "\n") { row.push(field); rows.push(row); row = []; field = ""; i++; }
    else field += c;
  }
  assert.strictEqual(field, "", "the file ends with a line break");
  return rows;
}

// One project's row as { header: value }.
function rowOf(project) {
  const rows = parse(projectSpreadsheet.csvFor([project], NOW));
  assert.strictEqual(rows.length, 2);
  const out = {};
  rows[0].forEach(function (header, i) { out[header] = rows[1][i]; });
  return out;
}

function menu(name, id, edited) {
  const project = projectStore.createProject(name || "Menu, Oct 11", projectStore.exampleDraft("menu"), id || "m1",
    new Date("2026-11-20T15:00:00Z"));
  if (edited) project.edited = edited;
  return project;
}

const WORKING = {
  stage: "working", quotedAt: "2026-11-20T15:00:00.000Z", workingAt: "2026-11-21T15:00:00.000Z", paidAt: null,
  agreedCents: 27000, plannedHours: 10, expensesCents: 2000, targetCents: 2500,
  requests: [
    { id: "r1", at: "2026-11-22T15:00:00.000Z", text: "Add a dessert section", hours: 1, decision: "free", rateCents: 2500, chargeCents: 0 },
    { id: "r2", at: "2026-11-23T15:00:00.000Z", text: "One more round", hours: 1.5, decision: "charge", rateCents: 2500, chargeCents: 4000 },
  ],
  receivedCents: null, actualHours: null,
};
const PAID = Object.assign({}, WORKING, { stage: "paid", paidAt: "2026-11-25T15:00:00.000Z", receivedCents: 31000, actualHours: 13 });

function luigi(timeline) {
  return Object.assign(menu("Luigi's menu", "l1"), { timeline: copy(timeline) });
}

group("Format");

test("the header row, exactly", function () {
  const text = projectSpreadsheet.csvFor([], NOW);
  assert.strictEqual(text.split("\r\n")[0], BOM + HEADER);
  assert.strictEqual(projectSpreadsheet.HEADERS.join(","), HEADER);
});

test("starts with the byte order mark, and every line ends with \\r\\n", function () {
  const text = projectSpreadsheet.csvFor([menu(), luigi(WORKING)], NOW);
  assert.strictEqual(text.charCodeAt(0), 0xFEFF);
  assert.ok(text.endsWith("\r\n"));
  // No bare \n: every \n follows a \r.
  assert.ok(!/[^\r]\n/.test(text));
  assert.strictEqual(text.split("\r\n").length, 4);
});

test("zero projects: just the header row", function () {
  assert.strictEqual(projectSpreadsheet.csvFor([], NOW), BOM + HEADER + "\r\n");
});

group("Quoting");

test("a comma and quotes: wrapped, quotes doubled", function () {
  const text = projectSpreadsheet.csvFor([menu("Rosa's \"Big\" menu, v2")], NOW);
  assert.ok(text.split("\r\n")[1].startsWith("\"Rosa's \"\"Big\"\" menu, v2\",Menu,Quoted,"));
  assert.strictEqual(rowOf(menu("Rosa's \"Big\" menu, v2")).Name, "Rosa's \"Big\" menu, v2");
});

test("a line break: wrapped", function () {
  const text = projectSpreadsheet.csvFor([menu("Two\nlines")], NOW);
  assert.ok(text.indexOf("\"Two\nlines\",Menu,") !== -1);
  assert.strictEqual(rowOf(menu("Two\nlines")).Name, "Two\nlines");
});

group("Formula safety");

test("names starting with =, +, -, or @ get a ' in front", function () {
  ["=SUM(A1)", "+1", "-x", "@cmd"].forEach(function (name) {
    assert.strictEqual(rowOf(menu(name)).Name, "'" + name);
  });
  // createProject trims names, so these are set directly, as an old save could have them.
  assert.strictEqual(rowOf(Object.assign(menu(), { name: "\tTabbed" })).Name, "'\tTabbed");
  assert.strictEqual(rowOf(Object.assign(menu(), { name: "\rReturn" })).Name, "'\rReturn");
});

test("the ' goes in before quoting", function () {
  const text = projectSpreadsheet.csvFor([menu("=1,2")], NOW);
  assert.ok(text.split("\r\n")[1].startsWith("\"'=1,2\","));
});

test("a negative rate stays a plain negative number", function () {
  const project = menu();
  project.inputs.offer = "15";
  const row = rowOf(project);
  // ($15 - $20) / 11.5 hrs
  assert.strictEqual(row["Rate after expenses ($/hr)"], "-0.43");
  assert.strictEqual(row["Offer ($)"], "15.00");
});

group("Each stage");

test("the default Quoted menu", function () {
  const row = rowOf(menu());
  assert.deepStrictEqual(row, {
    "Name": "Menu, Oct 11", "Job": "Menu", "Stage": "Quoted",
    "Quoted on": "2026-11-20", "Working since": "", "Paid on": "",
    "Target rate ($/hr)": "25.00", "Expenses ($)": "20.00", "Estimate ($)": "310.00", "Offer ($)": "200.00",
    "Agreed ($)": "", "Charged extra ($)": "", "Received ($)": "",
    "Planned hours": "11.5", "Free request hours": "", "Charged request hours": "", "Real hours": "",
    "Rate after expenses ($/hr)": "15.65",
  });
});

test("Luigi's menu, Working", function () {
  const row = rowOf(luigi(WORKING));
  assert.deepStrictEqual(row, {
    "Name": "Luigi's menu", "Job": "Menu", "Stage": "Working",
    "Quoted on": "2026-11-20", "Working since": "2026-11-21", "Paid on": "",
    "Target rate ($/hr)": "25.00", "Expenses ($)": "20.00", "Estimate ($)": "310.00", "Offer ($)": "200.00",
    "Agreed ($)": "270.00", "Charged extra ($)": "40.00", "Received ($)": "",
    "Planned hours": "10", "Free request hours": "1", "Charged request hours": "1.5", "Real hours": "",
    "Rate after expenses ($/hr)": "23.20",
  });
});

test("Luigi's menu, Paid", function () {
  const row = rowOf(luigi(PAID));
  assert.strictEqual(row.Stage, "Paid");
  assert.strictEqual(row["Paid on"], "2026-11-25");
  assert.strictEqual(row["Agreed ($)"], "270.00");
  assert.strictEqual(row["Charged extra ($)"], "40.00");
  assert.strictEqual(row["Received ($)"], "310.00");
  assert.strictEqual(row["Real hours"], "13");
  assert.strictEqual(row["Rate after expenses ($/hr)"], "22.31");
});

test("Working with no requests: 0 charged and 0 request hours", function () {
  const row = rowOf(luigi(Object.assign({}, WORKING, { requests: [] })));
  assert.strictEqual(row["Charged extra ($)"], "0.00");
  assert.strictEqual(row["Free request hours"], "0");
  assert.strictEqual(row["Charged request hours"], "0");
});

test("no offer: Offer and the Quoted rate are empty", function () {
  const project = menu();
  project.inputs.offerStatus = "none";
  const row = rowOf(project);
  assert.strictEqual(row["Offer ($)"], "");
  assert.strictEqual(row["Rate after expenses ($/hr)"], "");
  assert.strictEqual(row["Estimate ($)"], "310.00");
});

group("Edge cases");

test("a Quoted project with errors still has a row, with empty numbers", function () {
  const project = menu();
  project.inputs.rate = "abc";
  const row = rowOf(project);
  assert.strictEqual(row.Name, "Menu, Oct 11");
  ["Target rate ($/hr)", "Expenses ($)", "Estimate ($)", "Offer ($)", "Planned hours", "Rate after expenses ($/hr)"].forEach(function (header) {
    assert.strictEqual(row[header], "", header);
  });
});

test("a quote error alone doesn't empty the numbers", function () {
  const project = menu();
  project.quote = "abc";
  assert.strictEqual(rowOf(project)["Estimate ($)"], "310.00");
});

test("a Working project with errors keeps its timeline numbers", function () {
  const project = luigi(WORKING);
  project.inputs.rate = "abc";
  const row = rowOf(project);
  assert.strictEqual(row["Estimate ($)"], "");
  assert.strictEqual(row["Offer ($)"], "");
  assert.strictEqual(row["Planned hours"], "10");
  assert.strictEqual(row["Target rate ($/hr)"], "25.00");
  assert.strictEqual(row["Expenses ($)"], "20.00");
  assert.strictEqual(row["Rate after expenses ($/hr)"], "23.20");
});

test("0 hours: a Quoted row with empty numbers", function () {
  const project = menu();
  ["setupHours", "itemHours", "communicationHours", "roundHours", "deliveryHours"].forEach(function (name) {
    project.inputs[name] = "0";
  });
  assert.strictEqual(rowOf(project)["Estimate ($)"], "");
});

test("\"Café\" stays as it is", function () {
  assert.strictEqual(rowOf(menu("Café menu")).Name, "Café menu");
});

test("rows are newest edit first", function () {
  const list = [
    menu("Old", "a", "2026-11-01T10:00:00.000Z"),
    menu("Newest", "b", "2026-11-30T10:00:00.000Z"),
    menu("Middle", "c", "2026-11-15T10:00:00.000Z"),
  ];
  const rows = parse(projectSpreadsheet.csvFor(list, NOW));
  assert.deepStrictEqual(rows.slice(1).map(function (row) { return row[0]; }), ["Newest", "Middle", "Old"]);
});

test("the input isn't changed", function () {
  const list = deepFreeze([menu("B", "b", "2026-11-01T10:00:00.000Z"), luigi(PAID), luigi(WORKING)]);
  const before = JSON.stringify(list);
  projectSpreadsheet.csvFor(list, NOW);
  assert.strictEqual(JSON.stringify(list), before);
});

group("File name");

test("a local Dec 2, 2026", function () {
  assert.strictEqual(projectSpreadsheet.csvFileName(new Date(2026, 11, 2, 0, 5)), "counter-projects-2026-12-02.csv");
  assert.strictEqual(projectSpreadsheet.csvFileName(new Date(2026, 11, 2, 23, 55)), "counter-projects-2026-12-02.csv");
});

console.log("\n" + passed + " passed, " + failed + " failed");
if (failed) process.exitCode = 1;
