// Counter math tests. Run with: node calc.test.js
// Uses only Node's built-in assert, so nothing needs installing.

const assert = require("assert");
const calc = require("./calc.js");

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

// Money compared to the cent, hours compared exactly as displayed.
function closeTo(actual, expected) {
  assert.ok(
    Math.abs(actual - expected) < 1e-9,
    "expected " + expected + ", got " + actual
  );
}

// The example data from CLAUDE.md, as the form would send it (all text).
function example(changes) {
  return Object.assign({
    count: "2",
    rounds: "2",
    setupHours: "2",
    itemHours: "2",
    communicationHours: "1.5",
    roundHours: "1.5",
    deliveryHours: "1",
    rate: "25",
    expenses: "20",
    offerStatus: "amount",
    offer: "200",
    quote: "",
  }, changes);
}

// Validates and calculates, failing loudly if the input has errors.
function run(changes) {
  const checked = calc.validateInputs(example(changes));
  assert.deepStrictEqual(checked.errors, {}, "expected no errors");
  return calc.calculate(checked.values);
}

function errorsFor(changes) {
  return calc.validateInputs(example(changes)).errors;
}

group("Example job: hours and estimate");

test("total hours is 11.5", function () {
  const r = run();
  closeTo(r.hours.production, 6);
  closeTo(r.hours.communication, 1.5);
  closeTo(r.hours.revisions, 3);
  closeTo(r.hours.delivery, 1);
  closeTo(r.hours.total, 11.5);
  assert.strictEqual(calc.formatHours(r.hours.total), "11.5 hrs");
});

test("subtotal is $307.50, estimate $310, rounding $2.50", function () {
  const r = run();
  closeTo(r.timeCost, 287.5);
  closeTo(r.subtotal, 307.5);
  assert.strictEqual(r.estimate, 310);
  closeTo(r.rounding, 2.5);
  assert.strictEqual(calc.formatMoney(r.subtotal), "$307.50");
  assert.strictEqual(calc.formatWholeMoney(r.estimate), "$310");
  assert.strictEqual(calc.formatMoney(r.rounding), "$2.50");
});

group("A $200 offer");

test("pays $17.39/hr before expenses and $15.65/hr after", function () {
  const r = run();
  assert.strictEqual(calc.formatMoney(r.offer.hourlyBefore), "$17.39");
  assert.strictEqual(calc.formatMoney(r.offer.hourlyAfter), "$15.65");
});

test("full precision is kept until display", function () {
  const r = run();
  closeTo(r.offer.hourlyBefore, 200 / 11.5);
  closeTo(r.offer.hourlyAfter, 180 / 11.5);
});

test("covers 7.2 hrs at the target rate", function () {
  const r = run();
  closeTo(r.offer.hoursCovered, 7.2);
  assert.strictEqual(calc.formatNumber(r.offer.hoursCovered), "7.2");
});

test("is $9.35 an hour under the $25 target, after expenses", function () {
  const r = run();
  assert.strictEqual(r.offer.meetsTarget, false);
  assert.strictEqual(calc.formatMoney(r.offer.shortPerHour), "$9.35");
});

test("an hourly within half a cent of the target meets it", function () {
  // 1 page, 1 round: ($220 - $20) / 8 hrs = exactly $25.00/hr after expenses.
  const exact = run({ count: "1", rounds: "1", offer: "220" });
  assert.strictEqual(exact.offer.meetsTarget, true);
  // ($307.49 - $20) / 11.5 hrs = $24.9991/hr, which displays as $25.00.
  assert.strictEqual(run({ offer: "307.49" }).offer.meetsTarget, true);
  assert.strictEqual(run({ offer: "307.30" }).offer.meetsTarget, false);
});

test("does not cover all the hours", function () {
  assert.strictEqual(run().offer.coversAllHours, false);
});

test("a $1,000 offer covers all the hours", function () {
  const r = run({ offer: "1000" });
  closeTo(r.offer.hoursCovered, 39.2);
  assert.strictEqual(r.offer.coversAllHours, true);
});

test("an offer of exactly expenses plus all hours at the rate covers all the hours", function () {
  // $20 + 11.5 hrs x $25 = $307.50
  assert.strictEqual(run({ offer: "307.50" }).offer.coversAllHours, true);
  assert.strictEqual(run({ offer: "307.49" }).offer.coversAllHours, false);
});

test("an offer below expenses never covers all the hours", function () {
  assert.strictEqual(run({ offer: "15" }).offer.coversAllHours, false);
});

test("estimate is $110 above the offer", function () {
  const r = run();
  closeTo(r.offer.gap, 110);
  assert.strictEqual(r.offer.belowExpenses, false);
});

group("Smaller scope: 1 page and 1 round");

test("8 hrs, $220 estimate, still $20 above the offer", function () {
  const r = run({ count: "1", rounds: "1" });
  closeTo(r.hours.total, 8);
  assert.strictEqual(r.estimate, 220);
  closeTo(r.offer.gap, 20);
});

group("Rounding up to the nearest $5");

test("a subtotal already on a multiple of $5 doesn't round up", function () {
  // 11.5 hrs x $20 + $20 = $250 exactly.
  const r = run({ rate: "20" });
  closeTo(r.subtotal, 250);
  assert.strictEqual(r.estimate, 250);
  closeTo(r.rounding, 0);
});

test("a subtotal just over a multiple of $5 rounds up", function () {
  assert.strictEqual(calc.roundUpToFive(250.01), 255);
  assert.strictEqual(calc.roundUpToFive(0), 0);
});

test("floating point noise doesn't add an extra $5", function () {
  // 0.1 + 0.2 is 0.30000000000000004 in JavaScript.
  assert.strictEqual(calc.roundUpToFive((0.1 + 0.2) * 1000), 300);
});

group("Offer choices");

test("\"No offer yet\" is valid and shows no offer results", function () {
  const r = run({ offerStatus: "none", offer: "" });
  assert.strictEqual(r.offer, null);
  assert.strictEqual(r.estimate, 310);
});

test("\"No offer yet\" ignores whatever is left in the amount field", function () {
  assert.deepStrictEqual(errorsFor({ offerStatus: "none", offer: "abc" }), {});
});

test("offer chosen but blank is an error", function () {
  assert.deepStrictEqual(errorsFor({ offer: "" }), {
    offer: "Enter the amount they offered. Use 0 if they offered nothing.",
  });
});

test("a $0 offer is valid: $0.00/hr and a $20.00 shortfall", function () {
  const r = run({ offer: "0" });
  assert.strictEqual(calc.formatMoney(r.offer.hourlyBefore), "$0.00");
  assert.strictEqual(calc.formatMoney(r.offer.hourlyAfter), "-$1.74");
  assert.strictEqual(r.offer.belowExpenses, true);
  closeTo(r.offer.shortfall, 20);
  assert.strictEqual(r.offer.hoursCovered, null);
});

group("Offer below expenses");

test("a $15 offer is $5.00 below expenses and covers no hours", function () {
  const r = run({ offer: "15" });
  assert.strictEqual(r.offer.belowExpenses, true);
  assert.strictEqual(calc.formatMoney(r.offer.shortfall), "$5.00");
  assert.strictEqual(r.offer.hoursCovered, null);
});

test("its after-expense hourly is negative", function () {
  const r = run({ offer: "15" });
  assert.ok(r.offer.hourlyAfter < 0);
  assert.strictEqual(calc.formatMoney(r.offer.hourlyAfter), "-$0.43");
});

test("an offer equal to expenses is not below them", function () {
  const r = run({ offer: "20" });
  assert.strictEqual(r.offer.belowExpenses, false);
  closeTo(r.offer.hoursCovered, 0);
});

group("Zero hours");

test("all hours at 0 gives the \"add some hours\" state", function () {
  const r = run({
    setupHours: "0",
    itemHours: "0",
    communicationHours: "0",
    roundHours: "0",
    deliveryHours: "0",
  });
  assert.strictEqual(r.hasHours, false);
  closeTo(r.hours.total, 0);
});

test("0 pages and 0 rounds can still have hours", function () {
  const r = run({ count: "0", rounds: "0" });
  closeTo(r.hours.total, 4.5);
  assert.strictEqual(r.hasHours, true);
});

group("Error messages");

test("rate of 0", function () {
  assert.deepStrictEqual(errorsFor({ rate: "0" }), {
    rate: "Your target hourly rate needs to be more than 0.",
  });
});

test("rate left blank", function () {
  assert.deepStrictEqual(errorsFor({ rate: "  " }), {
    rate: "Your target hourly rate needs to be more than 0.",
  });
});

test("negative rate", function () {
  assert.deepStrictEqual(errorsFor({ rate: "-25" }), {
    rate: "Your target hourly rate needs to be more than 0.",
  });
});

test("rate that isn't a number keeps the number message", function () {
  assert.deepStrictEqual(errorsFor({ rate: "abc" }), {
    rate: "Use a number for your target hourly rate.",
  });
});

test("negative hours", function () {
  assert.deepStrictEqual(errorsFor({ deliveryHours: "-1" }), {
    deliveryHours: "Print setup and export can't be less than 0.",
  });
});

test("text in a number field", function () {
  assert.deepStrictEqual(errorsFor({ expenses: "twenty" }), {
    expenses: "Use a number for project expenses.",
  });
});

test("1.5 pages", function () {
  assert.deepStrictEqual(errorsFor({ count: "1.5" }), {
    count: "Use a whole number for pages.",
  });
});

test("blank required field", function () {
  assert.deepStrictEqual(errorsFor({ communicationHours: "" }), {
    communicationHours: "Enter the hours for emails, calls, and meetings. Use 0 if there are none.",
  });
});

test("messages name each field in plain words", function () {
  assert.deepStrictEqual(errorsFor({ count: "", roundHours: "", quote: "-5" }), {
    count: "Enter pages. Use 0 if there are none.",
    roundHours: "Enter the hours for each round of changes. Use 0 if there are none.",
    quote: "Your price can't be less than 0.",
  });
  assert.deepStrictEqual(errorsFor({ rounds: "2.5" }), {
    rounds: "Use a whole number for rounds of changes.",
  });
});

test("each field has a largest value, and the limit itself is fine", function () {
  assert.deepStrictEqual(errorsFor({ count: "500", rounds: "100", setupHours: "100", itemHours: "100",
    communicationHours: "100", roundHours: "100", deliveryHours: "100", rate: "1000", expenses: "100000",
    offer: "1000000", quote: "1000000" }), {});
  assert.deepStrictEqual(errorsFor({ count: "501", rounds: "101", communicationHours: "100.5", rate: "1000.01",
    expenses: "100001", offer: "1000001", quote: "1,000,001" }), {
    count: "Use 500 or less for pages.",
    rounds: "Use 100 or less for rounds of changes.",
    communicationHours: "Use 100 or less for emails, calls, and meetings.",
    rate: "Use $1,000 or less for your target hourly rate.",
    expenses: "Use $100,000 or less for project expenses.",
    offer: "Use $1,000,000 or less for the amount they offered.",
    quote: "Use $1,000,000 or less for your price.",
  });
});

test("limit messages use the job's words", function () {
  const event = calc.validateInputs({
    count: "501", rounds: "1", setupHours: "101", itemHours: "0.1", communicationHours: "1",
    roundHours: "1", deliveryHours: "1", rate: "25", expenses: "20", offerStatus: "none", offer: "", quote: "",
  }, "event").errors;
  assert.deepStrictEqual(event, {
    count: "Use 500 or less for edited photos.",
    setupHours: "Use 100 or less for shoot and travel.",
  });
});

test("the biggest numbers still calculate", function () {
  const checked = calc.validateInputs({ count: "500", rounds: "100", setupHours: "100", itemHours: "100",
    communicationHours: "100", roundHours: "100", deliveryHours: "100", rate: "1000", expenses: "100000",
    offerStatus: "yes", offer: "1000000", quote: "" }, "menu");
  assert.deepStrictEqual(checked.errors, {});
  const r = calc.calculate(checked.values);
  assert.strictEqual(r.hours.total, 60300);
  assert.ok(Number.isFinite(r.estimate) && Number.isFinite(r.offer.hourlyAfter));
});

test("several errors at once are all reported", function () {
  const errors = errorsFor({ count: "1.5", rounds: "-2", rate: "0" });
  assert.deepStrictEqual(Object.keys(errors).sort(), ["count", "rate", "rounds"]);
});

group("Typing style: commas, \"$\", and spaces");

test("\"$1,000\" and \" 1,000 \" both read as 1000", function () {
  assert.deepStrictEqual(calc.parseNumber("$1,000", calc.FIELDS.offer), { value: 1000 });
  assert.deepStrictEqual(calc.parseNumber(" 1,000 ", calc.FIELDS.offer), { value: 1000 });
});

test("a space after the \"$\" and cents with commas work", function () {
  assert.deepStrictEqual(calc.parseNumber("$ 12,500.50", calc.FIELDS.offer), { value: 12500.5 });
});

test("an offer typed as \"$1,000\" gives the right results", function () {
  const r = run({ offer: "$1,000" });
  closeTo(r.offer.amount, 1000);
  closeTo(r.offer.gap, -690);
});

test("commas in the wrong place are not a number", function () {
  ["1,5", "1,00", "10,00,000", ",100", "1,000,"].forEach(function (text) {
    assert.strictEqual(
      calc.parseNumber(text, calc.FIELDS.offer).error,
      "Use a number for the amount they offered.",
      text + " should not be accepted"
    );
  });
});

test("other text is still not a number", function () {
  ["$", "-", "200 dollars", "USD 200", "$$200", "2 00", "1e3", "0x10"].forEach(function (text) {
    assert.strictEqual(
      calc.parseNumber(text, calc.FIELDS.offer).error,
      "Use a number for the amount they offered.",
      text + " should not be accepted"
    );
  });
});

test("\"-$5\" and \"$-5\" are both negative", function () {
  assert.strictEqual(calc.parseNumber("-$5", calc.FIELDS.expenses).error, "Project expenses can't be less than 0.");
  assert.strictEqual(calc.parseNumber("$-5", calc.FIELDS.expenses).error, "Project expenses can't be less than 0.");
});

test("\"1,000\" pages is still a whole number", function () {
  const noLimit = Object.assign({}, calc.FIELDS.count, { max: null });
  assert.deepStrictEqual(calc.parseNumber("1,000", noLimit), { value: 1000 });
  assert.strictEqual(calc.parseNumber("1,000", calc.FIELDS.count).error, "Use 500 or less for pages.");
});

group("Your quote");

test("a custom quote of $280 keeps the estimate at $310 and the rate at $25", function () {
  const r = run({ quote: "280" });
  assert.strictEqual(r.estimate, 310);
  assert.strictEqual(r.rate, 25);
  assert.strictEqual(r.quote.isCustom, true);
  assert.strictEqual(calc.formatMoney(r.quote.hourlyBefore), "$24.35");
  closeTo(r.quote.differenceFromEstimate, -30);
});

test("a blank quote uses the estimate: $26.96/hr before, $25.22/hr after", function () {
  const r = run();
  assert.strictEqual(r.quote.isCustom, false);
  assert.strictEqual(r.quote.amount, 310);
  assert.strictEqual(calc.formatMoney(r.quote.hourlyBefore), "$26.96");
  assert.strictEqual(calc.formatMoney(r.quote.hourlyAfter), "$25.22");
});

test("a quote that isn't a number is an error", function () {
  assert.deepStrictEqual(errorsFor({ quote: "lots" }), {
    quote: "Use a number for your price.",
  });
});

group("Display formats");

test("hours: up to 2 decimals, no trailing zeros, \"1 hr\" for one", function () {
  assert.strictEqual(calc.formatHours(11.5), "11.5 hrs");
  assert.strictEqual(calc.formatHours(1), "1 hr");
  assert.strictEqual(calc.formatHours(0), "0 hrs");
  assert.strictEqual(calc.formatHours(2.25), "2.25 hrs");
  assert.strictEqual(calc.formatHours(10 / 3), "3.33 hrs");
});

test("money: cents, thousands separators, minus sign in front", function () {
  assert.strictEqual(calc.formatMoney(1250), "$1,250.00");
  assert.strictEqual(calc.formatMoney(-1.739), "-$1.74");
  assert.strictEqual(calc.formatWholeMoney(1250), "$1,250");
});

test("prices: whole dollars when there are no cents", function () {
  assert.strictEqual(calc.formatPrice(110), "$110");
  assert.strictEqual(calc.formatPrice(109.5), "$109.50");
  assert.strictEqual(calc.formatPrice(-30), "-$30");
  assert.strictEqual(calc.formatPrice(1000), "$1,000");
});

group("Hours chart: blocks");

test("a block is 30 min up to 24 hrs, 1 hr up to 48, then 2 hrs", function () {
  assert.strictEqual(calc.blockUnit(11.5), 0.5);
  assert.strictEqual(calc.blockUnit(24), 0.5);
  assert.strictEqual(calc.blockUnit(24.5), 1);
  assert.strictEqual(calc.blockUnit(48), 1);
  assert.strictEqual(calc.blockUnit(48.5), 2);
});

test("the example splits into 12, 3, 6, and 2 blocks of 30 min", function () {
  const r = run();
  const unit = calc.blockUnit(r.hours.total);
  assert.strictEqual(calc.splitIntoBlocks(r.hours.production, unit).length, 12);
  assert.strictEqual(calc.splitIntoBlocks(r.hours.communication, unit).length, 3);
  assert.strictEqual(calc.splitIntoBlocks(r.hours.revisions, unit).length, 6);
  assert.strictEqual(calc.splitIntoBlocks(r.hours.delivery, unit).length, 2);
});

test("an uneven group ends with a narrower block", function () {
  assert.deepStrictEqual(calc.splitIntoBlocks(1.25, 0.5), [1, 1, 0.5]);
  assert.deepStrictEqual(calc.splitIntoBlocks(0.2, 0.5).length, 1);
  closeTo(calc.splitIntoBlocks(0.2, 0.5)[0], 0.4);
});

test("0 hrs gives no blocks, and float noise doesn't add a sliver", function () {
  assert.deepStrictEqual(calc.splitIntoBlocks(0, 0.5), []);
  assert.deepStrictEqual(calc.splitIntoBlocks(0.1 + 0.2, 0.1).length, 3);
});

group("Hours chart: unpaid hours");

test("$200 leaves 4.3 hrs unpaid", function () {
  closeTo(run().offer.unpaidHours, 4.3);
  assert.strictEqual(calc.formatNumber(run().offer.unpaidHours), "4.3");
});

test("an offer below expenses leaves every hour unpaid", function () {
  closeTo(run({ offer: "15" }).offer.unpaidHours, 11.5);
});

test("an offer that covers all the hours leaves none unpaid", function () {
  assert.strictEqual(run({ offer: "1000" }).offer.unpaidHours, 0);
});

group("Pay per hour: ruler scale");

test("the example ($17.39, $15.65, $25) gives $0, $10, $20, $30", function () {
  assert.deepStrictEqual(calc.rulerScale(25).ticks, [0, 10, 20, 30]);
});

test("$5 steps up to $20", function () {
  assert.deepStrictEqual(calc.rulerScale(12).ticks, [0, 5, 10, 15]);
  assert.deepStrictEqual(calc.rulerScale(19.99).ticks, [0, 5, 10, 15, 20]);
});

test("the max is always a little above the largest value", function () {
  assert.strictEqual(calc.rulerScale(20).max, 30);
  assert.strictEqual(calc.rulerScale(30).max, 40);
});

test("larger values use $25, $50, $100 steps", function () {
  assert.deepStrictEqual(calc.rulerScale(86.96).ticks, [0, 25, 50, 75, 100]);
  assert.deepStrictEqual(calc.rulerScale(130).ticks, [0, 50, 100, 150]);
  assert.strictEqual(calc.rulerScale(1000).step, 250);
});

test("never more than 6 ticks", function () {
  [0.5, 3, 7, 19, 21, 33, 49, 51, 99, 101, 240, 499, 777, 2600, 9999].forEach(function (value) {
    const scale = calc.rulerScale(value);
    assert.ok(scale.ticks.length <= 6, value + " gave " + scale.ticks.length + " ticks");
    assert.ok(scale.max > value, value + " is not below the max " + scale.max);
  });
});

group("Pay per hour: labels never overlap");

function checkSpread(items, width, gap) {
  const result = calc.spreadLabels(items, width, gap);
  if (!result.fits) return result;
  const placed = items.map(function (item, i) {
    return { left: result.lefts[i], right: result.lefts[i] + item.width };
  }).sort(function (a, b) { return a.left - b.left; });
  placed.forEach(function (box, i) {
    assert.ok(box.left >= -1e-9, "label starts before the ruler: " + box.left);
    assert.ok(box.right <= width + 1e-9, "label runs past the ruler: " + box.right);
    if (i > 0) {
      assert.ok(box.left - placed[i - 1].right >= gap - 1e-9,
        "labels too close: " + JSON.stringify(placed));
    }
  });
  return result;
}

test("labels that already fit don't move", function () {
  const result = checkSpread([{ left: 10, width: 50 }, { left: 200, width: 60 }], 400, 8);
  assert.deepStrictEqual(result.lefts, [10, 200]);
});

test("two labels wanting the same spot are pushed apart", function () {
  checkSpread([{ left: 100, width: 80 }, { left: 100, width: 60 }], 400, 8);
});

test("labels near the edges stay inside the ruler", function () {
  checkSpread([{ left: -40, width: 120 }, { left: 380, width: 70 }], 400, 8);
});

test("2,000 random rows of labels never overlap", function () {
  let seed = 7;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let run = 0; run < 2000; run++) {
    const width = 200 + random() * 600;
    const count = 1 + Math.floor(random() * 3);
    const items = [];
    for (let i = 0; i < count; i++) {
      items.push({ left: random() * width - 40, width: 40 + random() * 100 });
    }
    checkSpread(items, width, 8);
  }
});

test("\"after expenses\" too close to the gap label needs its own row", function () {
  // The example on a 400px ruler: "after expenses $15.65/hr" centered under
  // $15.65 runs into "-$7.61/hr" centered under the gap band.
  const after = { left: 148, right: 278 };
  const gapLabel = { left: 262, right: 330 };
  assert.strictEqual(calc.isCrowded(after, [gapLabel], 8), true);
});

test("labels exactly 8px apart are fine, 7px apart are crowded", function () {
  assert.strictEqual(calc.isCrowded({ left: 0, right: 100 }, [{ left: 108, right: 150 }], 8), false);
  assert.strictEqual(calc.isCrowded({ left: 0, right: 100 }, [{ left: 107, right: 150 }], 8), true);
  assert.strictEqual(calc.isCrowded({ left: 0, right: 100 }, [], 8), false);
});

test("says when labels can't all fit", function () {
  assert.strictEqual(calc.spreadLabels([{ left: 0, width: 150 }, { left: 0, width: 150 }], 200, 8).fits, false);
});

group("Job options");

// One job's example numbers, as the form would send them, with the menu's
// rate, expenses, and offer (those don't change with the job).
function jobExample(key) {
  const raw = example();
  const numbers = calc.JOBS[key].example;
  Object.keys(numbers).forEach(function (name) { raw[name] = String(numbers[name]); });
  return raw;
}

function runJob(key) {
  const checked = calc.validateInputs(jobExample(key), key);
  assert.deepStrictEqual(checked.errors, {}, "expected no errors");
  return calc.calculate(checked.values);
}

// The Total column from the job table in CLAUDE.md. All provisional examples.
const JOB_TOTALS = {
  menu: 11.5, logo: 13, social: 8.5, poster: 9.5, website: 27,
  portrait: 9, editorial: 12.5,
  session: 10, event: 14.5, product: 13.5,
  logoanim: 15, socialvideo: 22, character: 32, explainer: 45,
  custom: 0,
};

test("four fields; every job is in one, and each field ends with Custom", function () {
  assert.deepStrictEqual(Object.keys(calc.WORK_FIELDS), ["graphic", "illustration", "photography", "motion"]);
  assert.deepStrictEqual(calc.WORK_FIELDS.motion.jobs, ["logoanim", "socialvideo", "character", "explainer", "custom"]);
  assert.deepStrictEqual(calc.WORK_FIELDS.graphic.jobs, ["menu", "logo", "social", "poster", "website", "custom"]);
  assert.deepStrictEqual(calc.WORK_FIELDS.illustration.jobs, ["portrait", "editorial", "custom"]);
  assert.deepStrictEqual(calc.WORK_FIELDS.photography.jobs, ["session", "event", "product", "custom"]);
  Object.keys(calc.JOBS).forEach(function (key) {
    assert.deepStrictEqual(Object.keys(calc.JOBS[key].example).sort(), calc.HOURS_FIELDS.slice().sort());
  });
});

test("every job's example total matches the table", function () {
  Object.keys(JOB_TOTALS).forEach(function (key) {
    closeTo(runJob(key).hours.total, JOB_TOTALS[key]);
  });
  assert.deepStrictEqual(Object.keys(JOB_TOTALS).sort(), Object.keys(calc.JOBS).sort());
});

test("no two jobs (besides Custom) share the same total", function () {
  const totals = Object.keys(calc.JOBS).filter(function (key) { return key !== "custom"; })
    .map(function (key) { return calc.formatNumber(runJob(key).hours.total); });
  assert.strictEqual(new Set(totals).size, totals.length, "totals: " + totals.join(", "));
});

test("menu: still 11.5 hrs and $310", function () {
  const r = runJob("menu");
  closeTo(r.hours.production, 6);
  assert.strictEqual(r.estimate, 310);
});

test("logo: 2 + 3 x 2 = 8 production, 13 hrs, $345", function () {
  const r = runJob("logo");
  closeTo(r.hours.production, 8);
  assert.strictEqual(r.estimate, 345);
});

test("website: 4 + 5 x 3 = 19 production, 27 hrs, $695 with no rounding", function () {
  const r = runJob("website");
  closeTo(r.hours.production, 19);
  closeTo(r.hours.revisions, 4);
  closeTo(r.hours.total, 27);
  closeTo(r.subtotal, 695);
  assert.strictEqual(r.estimate, 695);
  closeTo(r.rounding, 0);
  assert.ok(calc.replyText("website", 5, 2, 695, 200).indexOf("For a website with 5 pages and 2 rounds of changes, my price is $695.") !== -1);
});

test("portrait session: 3 + 20 x 0.2 = 7 production, 10 hrs, $270", function () {
  const r = runJob("session");
  closeTo(r.hours.production, 7);
  closeTo(r.hours.revisions, 1);
  assert.strictEqual(r.estimate, 270);
});

test("custom: starts at 0 hours, so it shows the \"add hours\" state", function () {
  assert.strictEqual(runJob("custom").hasHours, false);
});

test("motion jobs count seconds: 15, 22, 32, and 45 hrs", function () {
  [["logoanim", 15, 395], ["socialvideo", 22, 570], ["character", 32, 820], ["explainer", 45, 1145]]
    .forEach(function (row) {
      const r = runJob(row[0]);
      closeTo(r.hours.total, row[1]);
      assert.strictEqual(r.estimate, row[2], row[0]);
      assert.strictEqual(calc.JOBS[row[0]].countLabel, "Seconds");
      assert.strictEqual(calc.JOBS[row[0]].perItem, "Animation, per second");
    });
  assert.strictEqual(calc.fieldForJob("explainer"), "motion");
  assert.strictEqual(calc.fieldForJob("custom", "motion"), "motion");
  assert.strictEqual(calc.WORK_FIELDS.motion.expensesHint,
    "Money you spend on this job, like music licenses, stock footage, fonts, plugins, or voiceover.");
  assert.strictEqual(calc.validateInputs(Object.assign(jobExample("logoanim"), { count: "2.5" }), "logoanim").errors.count,
    "Use a whole number for seconds.");
  assert.strictEqual(calc.replyText("logoanim", 5, 2, 395, null),
    "Hi! Thanks for reaching out. For a logo animation with 5 seconds and 2 rounds of changes, " +
    "my price is $395. Let me know if you have any questions!");
  assert.ok(calc.replyText("socialvideo", 1, 1, 100, null).indexOf("a social video with 1 second and 1 round") !== -1);
});

test("a job's field; Custom keeps the one picked, and older saves get Graphic design", function () {
  assert.strictEqual(calc.fieldForJob("event"), "photography");
  assert.strictEqual(calc.fieldForJob("portrait", "graphic"), "illustration");
  assert.strictEqual(calc.fieldForJob("custom", "photography"), "photography");
  assert.strictEqual(calc.fieldForJob("custom"), "graphic");
});

test("reply: counts of 1 are singular", function () {
  assert.strictEqual(calc.replyText("portrait", 1, 1, 245, null),
    "Hi! Thanks for reaching out. For a portrait commission with 1 figure and 1 round of changes, " +
    "my price is $245. Let me know if you have any questions!");
});

test("reply: counts of 2 or more are plural, with the offer line when the price is higher", function () {
  assert.strictEqual(calc.replyText("menu", 2, 2, 310, 200),
    "Hi! Thanks for reaching out. For a menu with 2 pages and 2 rounds of changes, my price is $310. " +
    "I know that's more than the $200 you mentioned, so I'm happy to talk about what would fit your budget. " +
    "Let me know if you have any questions!");
  assert.ok(calc.replyText("event", 60, 0, 380, 400).indexOf("For an event shoot with 60 photos and 0 rounds of changes") !== -1);
  assert.ok(calc.replyText("social", 6, 3, 235, 300).indexOf("a set of social posts with 6 posts and 3 rounds") !== -1);
  assert.strictEqual(calc.replyText("social", 6, 3, 235, 300).indexOf("I know"), -1);
});

test("every job has its reply phrase", function () {
  const phrases = Object.keys(calc.JOBS).map(function (key) { return calc.JOBS[key].phrase; });
  assert.deepStrictEqual(phrases, ["a menu", "a logo", "a set of social posts", "a poster or flyer", "a website",
    "a portrait commission", "an editorial illustration", "a portrait session", "an event shoot",
    "a product shoot", "a logo animation", "a social video", "a character animation",
    "an explainer video", "a custom project"]);
});

test("messages name the job's item and setup row", function () {
  const raw = jobExample("logo");
  raw.count = "1.5";
  raw.itemHours = "";
  raw.setupHours = "-1";
  assert.deepStrictEqual(calc.validateInputs(raw, "logo").errors, {
    count: "Use a whole number for concepts.",
    itemHours: "Enter the hours for design, per concept. Use 0 if there are none.",
    setupHours: "Research and sketches can't be less than 0.",
  });
});

test("the delivery row follows the job", function () {
  const raw = jobExample("social");
  raw.deliveryHours = "";
  assert.strictEqual(calc.validateInputs(raw, "social").errors.deliveryHours,
    "Enter the hours for resizing and export. Use 0 if there are none.");
  raw.deliveryHours = "x";
  assert.strictEqual(calc.validateInputs(raw, "logo").errors.deliveryHours,
    "Use a number for formats and color versions.");
});

test("with no job given, messages use the menu's names", function () {
  assert.strictEqual(errorsFor({ itemHours: "x" }).itemHours, "Use a number for layout, per page.");
  assert.strictEqual(errorsFor({ setupHours: "x" }).setupHours, "Use a number for concepts and sketches.");
});

group("Edge cases");

test("an offer at or above the estimate: the price defaults to the offer", function () {
  const r = run({ offer: "1000" });
  assert.strictEqual(r.estimate, 310);
  assert.strictEqual(r.quote.amount, 1000);
  assert.strictEqual(r.quote.isCustom, false);
  assert.strictEqual(r.quote.defaultsTo, "offer");
  assert.strictEqual(r.offer.aboveTarget, true);
  assert.strictEqual(calc.formatMoney(r.offer.overPerHour), "$60.22");
  closeTo(r.offer.gap, -690);
  assert.strictEqual(run({ offer: "310" }).quote.amount, 310);
  assert.strictEqual(run({ offer: "310" }).quote.defaultsTo, "offer");
  assert.strictEqual(run().quote.defaultsTo, "estimate");
  assert.strictEqual(run({ offer: "1000", quote: "310" }).quote.amount, 310);
});

test("reply: an offer at or above the estimate is accepted, not undercut", function () {
  assert.strictEqual(calc.replyText("menu", 2, 2, 1000, 1000, 310),
    "Hi! Thanks for reaching out. For a menu with 2 pages and 2 rounds of changes, " +
    "$1,000 works for me. Let me know when you'd like to get started!");
  assert.ok(calc.replyText("menu", 2, 2, 310, 310, 310).indexOf("$310 works for me") !== -1);
  assert.ok(calc.replyText("menu", 2, 2, 310, 1000, 310).indexOf("my price is $310") !== -1);
  assert.ok(calc.replyText("menu", 2, 2, 200, 200, 310).indexOf("my price is $200") !== -1);
});

test("weeks of full-time work: total hours divided by 40, rounded", function () {
  assert.strictEqual(calc.fullTimeWeeks(3967.5), 99);
  assert.strictEqual(calc.fullTimeWeeks(161), 4);
  assert.strictEqual(calc.fullTimeWeeks(180), 5);
  assert.strictEqual(calc.LONG_JOB_HOURS, 160);
  const big = run({ count: "99", itemHours: "40", rate: "500" });
  closeTo(big.hours.total, 3967.5);
  assert.strictEqual(calc.fullTimeWeeks(big.hours.total), 99);
});

test("money fields show commas, and typed commas still work", function () {
  assert.strictEqual(calc.groupDigits("1983770"), "1,983,770");
  assert.strictEqual(calc.groupDigits("99999"), "99,999");
  assert.strictEqual(calc.groupDigits("1000.50"), "1,000.50");
  assert.strictEqual(calc.groupDigits("1,000"), "1,000");
  assert.strictEqual(calc.groupDigits("25"), "25");
  assert.strictEqual(calc.groupDigits(""), "");
  assert.strictEqual(calc.groupDigits("12,34"), "12,34");
  assert.strictEqual(calc.groupDigits("abc"), "abc");
  assert.strictEqual(run({ offer: "1,000" }).offer.amount, 1000);
});

group("Ways to close the gap");

function optionsFor(changes, job) {
  const checked = calc.validateInputs(example(changes), job);
  assert.deepStrictEqual(checked.errors, {}, "expected no errors");
  return calc.gapOptions(checked.values);
}

test("the menu with a $200 offer has three ways, with the numbers from the design", function () {
  const options = optionsFor({});
  assert.deepStrictEqual(options.map(function (o) { return o.type; }), ["estimate", "trade", "offer"]);
  const [raise, trade, take] = options;
  // Raise your price: $310 for the same work, $25.22/hr after expenses.
  assert.strictEqual(raise.price, 310);
  assert.strictEqual(raise.rounds, 2);
  closeTo(raise.hours, 11.5);
  closeTo(raise.covered, 11.5);
  assert.strictEqual(calc.formatMoney(raise.rateAfter), "$25.22");
  assert.strictEqual(raise.meetsTarget, true);
  assert.strictEqual(raise.priceChange, 110);
  assert.strictEqual(raise.workChange, null);
  // Trade work for price: 1 round fewer, 10 hrs, $270, exactly the target.
  assert.strictEqual(trade.price, 270);
  assert.strictEqual(trade.rounds, 1);
  assert.strictEqual(trade.count, 2);
  closeTo(trade.hours, 10);
  closeTo(trade.rateAfter, 25);
  assert.strictEqual(trade.meetsTarget, true);
  assert.deepStrictEqual(trade.workChange, { kind: "round", by: 1 });
  // Take their $200: the smaller job, 7.2 of 10 hrs covered, $7.00/hr under.
  assert.strictEqual(take.price, 200);
  assert.strictEqual(take.rounds, 1);
  closeTo(take.covered, 7.2);
  closeTo(take.hours - take.covered, 2.8);
  assert.strictEqual(take.meetsTarget, false);
  assert.strictEqual(calc.formatMoney(take.underBy), "$7.00");
  assert.strictEqual(take.priceChange, 0);
});

test("no gap, no ways: no offer, or an offer at or above the estimate", function () {
  assert.deepStrictEqual(optionsFor({ offerStatus: "none" }), []);
  assert.deepStrictEqual(optionsFor({ offer: "310" }), []);
  assert.deepStrictEqual(optionsFor({ offer: "1000" }), []);
});

test("with no rounds, the smaller job is one item fewer", function () {
  // 2 pages, 0 rounds: 8.5 hrs, $235. One page fewer: 6.5 hrs, $185.
  const options = optionsFor({ rounds: "0", offer: "150" });
  const trade = options.filter(function (o) { return o.type === "trade"; })[0];
  assert.strictEqual(trade.price, 185);
  assert.strictEqual(trade.count, 1);
  assert.strictEqual(trade.rounds, 0);
  assert.deepStrictEqual(trade.workChange, { kind: "item", by: 1 });
});

test("the trade is left out when it wouldn't ask for more than the offer", function () {
  // 2 pages, 0 rounds, $200 offer: the smaller job's $185 is under the offer.
  const options = optionsFor({ rounds: "0" });
  assert.deepStrictEqual(options.map(function (o) { return o.type; }), ["estimate", "offer"]);
  // Taking their offer still uses the smaller job.
  assert.strictEqual(options[1].count, 1);
  // And it never asks for less than the offer, for any offer.
  [15, 100, 199, 200, 250, 300, 309].forEach(function (offer) {
    optionsFor({ offer: String(offer) }).forEach(function (o) {
      if (o.type === "trade") assert.ok(o.price > offer, "trade " + o.price + " for offer " + offer);
    });
  });
});

test("with no smaller job (0 rounds and 1 item), taking the offer is the same work", function () {
  const options = optionsFor({ count: "1", rounds: "0", offer: "100" });
  assert.deepStrictEqual(options.map(function (o) { return o.type; }), ["estimate", "offer"]);
  assert.strictEqual(options[1].count, 1);
  assert.strictEqual(options[1].rounds, 0);
  assert.strictEqual(options[1].workChange, null);
});

test("taking the offer is left out at or below expenses", function () {
  assert.deepStrictEqual(optionsFor({ offer: "20" }).map(function (o) { return o.type; }), ["estimate", "trade"]);
  assert.deepStrictEqual(optionsFor({ offer: "15" }).map(function (o) { return o.type; }), ["estimate", "trade"]);
});

test("hours the price covers stop at the job's hours", function () {
  const raise = optionsFor({ offer: "100" })[0];
  closeTo(raise.covered, raise.hours);
  assert.ok((raise.price - 20) / 25 > raise.hours);
});

group("Extra rounds of changes");

test("one extra round: hours per round x rate, rounded up to $5", function () {
  const values = calc.validateInputs(example({})).values;
  const extra = calc.extraRoundPrice(values);
  assert.strictEqual(extra.price, 40);
  closeTo(extra.hours, 1.5);
  assert.strictEqual(extra.rounded, true);
  const exact = calc.extraRoundPrice(calc.validateInputs(example({ roundHours: "1" })).values);
  assert.strictEqual(exact.price, 25);
  assert.strictEqual(exact.rounded, false);
  assert.strictEqual(calc.extraRoundPrice(calc.validateInputs(example({ roundHours: "0" })).values), null);
});

test("the reply adds the extra round price before its last sentence", function () {
  assert.strictEqual(calc.replyText("menu", 2, 2, 310, 200, 310, { extraRoundPrice: 40 }),
    "Hi! Thanks for reaching out. For a menu with 2 pages and 2 rounds of changes, my price is $310. " +
    "I know that's more than the $200 you mentioned, so I'm happy to talk about what would fit your budget. " +
    "Additional rounds of changes are $40 each. Let me know if you have any questions!");
  assert.strictEqual(calc.replyText("menu", 2, 2, 1000, 1000, 310, { extraRoundPrice: 40 }),
    "Hi! Thanks for reaching out. For a menu with 2 pages and 2 rounds of changes, $1,000 works for me. " +
    "Additional rounds of changes are $40 each. Let me know when you'd like to get started!");
  assert.strictEqual(calc.replyText("menu", 2, 2, 310, null, 310, { extraRoundPrice: null }).indexOf("Additional"), -1);
});

test("replies for trading work and for taking their offer", function () {
  assert.strictEqual(calc.replyText("menu", 2, 1, 270, 200, 310),
    "Hi! Thanks for reaching out. For a menu with 2 pages and 1 round of changes, my price is $270. " +
    "I know that's more than the $200 you mentioned, so I'm happy to talk about what would fit your budget. " +
    "Let me know if you have any questions!");
  assert.strictEqual(calc.replyText("menu", 2, 1, 200, 200, 310, { acceptsOffer: true }),
    "Hi! Thanks for reaching out. For a menu with 2 pages and 1 round of changes, $200 works for me. " +
    "Let me know when you'd like to get started!");
  // Without acceptsOffer, a price equal to an offer under the estimate is still "my price is".
  assert.ok(calc.replyText("menu", 2, 1, 200, 200, 310).indexOf("my price is $200") !== -1);
});

console.log("\n" + passed + " passed, " + failed + " failed");
if (failed > 0) process.exitCode = 1;
