// Download spreadsheet (CSV): the saved projects as one row each, for Excel,
// Google Sheets, or Numbers. Pure functions, no page code. Works in the
// browser (as the global projectSpreadsheet) and in Node (through
// module.exports).
//
// This isn't a backup: Counter can't read it back in. Numbers are plain (no
// "$" or commas) so a spreadsheet can add them up, and an unknown value is an
// empty field, never 0.

const sheetCalc = typeof calc !== "undefined" ? calc : require("./calc.js");
const sheetStages = typeof projectTimeline !== "undefined" ? projectTimeline : require("./timeline.js");

// So Excel on a Mac reads the file as UTF-8 ("Café", not "CafÃ©").
const SHEET_BOM = "﻿";
const SHEET_LINE_END = "\r\n";

const SHEET_HEADERS = [
  "Name", "Job", "Stage", "Quoted on", "Working since", "Paid on",
  "Target rate ($/hr)", "Expenses ($)", "Estimate ($)", "Offer ($)", "Agreed ($)",
  "Charged extra ($)", "Received ($)", "Planned hours", "Free request hours",
  "Charged request hours", "Real hours", "Rate after expenses ($/hr)",
];

const SHEET_STAGE_NAMES = { quoted: "Quoted", working: "Working", paid: "Paid" };

// A spreadsheet runs a cell starting with one of these as a formula.
const SHEET_FORMULA_START = /^[=+\-@\t\r]/;

function sheetPad(number) {
  return (number < 10 ? "0" : "") + number;
}

// A text field: a ' in front when it would start a formula, then quotes when
// it has a comma, a quote, or a line break.
function sheetText(value) {
  let text = typeof value === "string" ? value : "";
  if (SHEET_FORMULA_START.test(text)) text = "'" + text;
  return sheetQuoted(text);
}

function sheetQuoted(text) {
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function sheetIsNumber(value) {
  return typeof value === "number" && isFinite(value);
}

// "270.00", "-2.50". Never "-0.00".
function sheetMoney(value) {
  if (!sheetIsNumber(value)) return "";
  const cents = Math.round(value * 100);
  return (cents === 0 ? 0 : cents / 100).toFixed(2);
}

function sheetCents(cents) {
  return sheetIsNumber(cents) ? sheetMoney(cents / 100) : "";
}

// "11.5", "10", "0.25": up to 2 decimals, no trailing zeros.
function sheetHours(value) {
  if (!sheetIsNumber(value)) return "";
  const rounded = Math.round(value * 100) / 100;
  return String(rounded === 0 ? 0 : rounded);
}

// "2026-11-20", on the local date. Empty when the date can't be read.
function sheetDate(iso) {
  const time = typeof iso === "string" ? Date.parse(iso) : NaN;
  if (isNaN(time)) return "";
  const date = new Date(time);
  return date.getFullYear() + "-" + sheetPad(date.getMonth() + 1) + "-" + sheetPad(date.getDate());
}

// The calculation, checked like projectSummary on the Projects page: a quote
// error doesn't count. Null when other errors are left or there are no hours.
function sheetCalculation(project) {
  const raw = Object.assign({}, project.inputs, { quote: project.quote });
  const checked = sheetCalc.validateInputs(raw, project.job);
  const blocking = Object.keys(checked.errors).some(function (name) { return name !== "quote"; });
  if (blocking) return null;
  const r = sheetCalc.calculate(checked.values);
  return r.hasHours ? r : null;
}

function sheetRequestTotal(requests, decision, key) {
  return requests.reduce(function (total, request) {
    return decision === null || request.decision === decision ? total + request[key] : total;
  }, 0);
}

// One project's fields, in the order of SHEET_HEADERS.
function sheetRow(project) {
  const timeline = sheetStages.timelineOf(project) || { stage: "quoted", quotedAt: project.created, requests: [] };
  const stage = timeline.stage;
  const isQuoted = stage === "quoted";
  const paid = stage === "paid";
  const r = sheetCalculation(project);
  const job = sheetCalc.JOBS[project.job];
  const rateNow = isQuoted ? null : sheetStages.rateNowCents(project);
  const requests = timeline.requests || [];

  return [
    sheetText(project.name),
    sheetText(job ? job.name : ""),
    sheetText(SHEET_STAGE_NAMES[stage]),
    sheetDate(timeline.quotedAt || project.created),
    isQuoted ? "" : sheetDate(timeline.workingAt),
    paid ? sheetDate(timeline.paidAt) : "",
    isQuoted ? (r ? sheetMoney(r.rate) : "") : sheetCents(timeline.targetCents),
    isQuoted ? (r ? sheetMoney(r.expenses) : "") : sheetCents(timeline.expensesCents),
    r ? sheetMoney(r.estimate) : "",
    r && r.offer ? sheetMoney(r.offer.amount) : "",
    isQuoted ? "" : sheetCents(timeline.agreedCents),
    isQuoted ? "" : sheetCents(sheetRequestTotal(requests, null, "chargeCents")),
    paid ? sheetCents(timeline.receivedCents) : "",
    isQuoted ? (r ? sheetHours(r.hours.total) : "") : sheetHours(timeline.plannedHours),
    isQuoted ? "" : sheetHours(sheetRequestTotal(requests, "free", "hours")),
    isQuoted ? "" : sheetHours(sheetRequestTotal(requests, "charge", "hours")),
    paid ? sheetHours(timeline.actualHours) : "",
    isQuoted ? (r && r.offer ? sheetMoney(r.offer.hourlyAfter) : "") : sheetCents(rateNow),
  ];
}

// The file's text: the byte order mark, the header row, then one row per
// project, newest edit first (like projectStore.sortByEdited).
function csvFor(projects, now) {
  const list = Array.isArray(projects) ? projects.filter(function (project) {
    return project && typeof project === "object";
  }) : [];
  const sorted = list.slice().sort(function (a, b) { return Date.parse(b.edited) - Date.parse(a.edited); });
  const lines = [SHEET_HEADERS.map(sheetQuoted).join(",")].concat(sorted.map(function (project) {
    return sheetRow(project).join(",");
  }));
  return SHEET_BOM + lines.join(SHEET_LINE_END) + SHEET_LINE_END;
}

// "counter-projects-2026-12-02.csv", on the local date.
function csvFileName(now) {
  const date = now || new Date();
  return "counter-projects-" + date.getFullYear() + "-" + sheetPad(date.getMonth() + 1) + "-" + sheetPad(date.getDate()) + ".csv";
}

const projectSpreadsheet = {
  HEADERS: SHEET_HEADERS,
  csvFor,
  csvFileName,
};

if (typeof module !== "undefined") module.exports = projectSpreadsheet;
