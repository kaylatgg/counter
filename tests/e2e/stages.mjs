// Project stages on the result screen: the stage bar, They said yes, Mark as
// paid, Move back, the project hero, reload, the draft, read-only mode, and
// Escape and focus for each dialog. axe on each dialog and each stage. The
// stage pill's thumb slides on a stage change, never on open or reload, and
// never with reduced motion.
import { forEachConfig, fresh, note, tap, closeAll, report, sideways, badText, axe, seedProjects, savedProjects, BASE } from "./lib.mjs";

const WORKING = { stage: "working", quotedAt: "2026-11-20T10:00:00.000Z", workingAt: "2026-11-21T10:00:00.000Z", paidAt: null,
  agreedCents: 27000, plannedHours: 10, expensesCents: 2000, targetCents: 2500, requests: [], receivedCents: null, actualHours: null };
const today = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });

// What the stage parts show right now.
const state = (p) => p.evaluate(() => {
  const vis = (id) => { const e = document.getElementById(id); return Boolean(e) && !e.hidden && !e.closest("[hidden]"); };
  const text = (id) => document.getElementById(id).textContent.replace(/\s+/g, " ").trim();
  const current = document.querySelector("#stage-steps li[aria-current=step]");
  return {
    bar: vis("stage-row"),
    stage: current ? current.dataset.stage : null,
    forward: vis("stage-forward") ? text("stage-forward") : null,
    back: vis("stage-back") ? text("stage-back") : null,
    paidOn: vis("stage-paid-on") ? text("stage-paid-on") : null,
    hero: vis("hero-panel"),
    projectHero: vis("project-hero"),
    label: text("project-hero-label"),
    amount: text("project-hero-sign") + text("project-hero-amount"),
    job: text("project-hero-job"),
    sentence: text("project-hero-sentence"),
    stats: [...document.querySelectorAll("#project-stats > div")].map((d) => d.querySelector("dt").textContent + " " + d.querySelector("dd").textContent),
    rows: [...document.querySelectorAll("#project-rate-bars .rbar-row")].map((r) => r.querySelector(".rbar-label").textContent + " " + r.querySelector(".rbar-value").textContent),
    pricing: vis("pricing-heading"),
    focus: document.activeElement && document.activeElement.id,
    open: [...document.querySelectorAll("dialog")].filter((d) => d.open).map((d) => d.id),
    announced: text("announcer"),
    // The quote tools: [Ways to close the gap, Your price and Your reply], by their hidden attribute.
    tools: [!document.getElementById("gap-section").hidden, !document.querySelector(".results-pair").hidden],
  };
});
const check = (ctx, where, got, want) => {
  for (const [key, value] of Object.entries(want)) {
    if (JSON.stringify(got[key]) !== JSON.stringify(value)) note(ctx, where, `${key}: ${JSON.stringify(got[key])}, expected ${JSON.stringify(value)}`, "high");
  }
};
const errorText = (p, id) => p.evaluate((id) => { const e = document.getElementById(id + "-error"); return e ? e.textContent.trim() : null; }, id);

await forEachConfig(async (ctx) => {
  const p = ctx.page;
  await fresh(ctx);

  // The draft: no stage bar on either screen.
  check(ctx, "draft screen 1", await state(p), { bar: false });
  await tap(ctx, "#check-offer"); await p.waitForTimeout(300);
  check(ctx, "draft screen 2", await state(p), { bar: false, hero: true, projectHero: false, pricing: false });

  // Saved: Quoted, and today's hero.
  await tap(ctx, "#save-project"); await p.waitForTimeout(150);
  await p.fill("#save-name", "Luigi's menu");
  await p.keyboard.press("Enter"); await p.waitForTimeout(250);
  check(ctx, "quoted", await state(p), { bar: true, stage: "quoted", forward: "They said yes", back: null, paidOn: null, hero: true, projectHero: false, pricing: false, tools: [true, true] });
  if (await p.textContent("#hero-amount") !== "15.65") note(ctx, "quoted", "hero changed: " + await p.textContent("#hero-amount"), "high");
  await axe(ctx, "quoted");

  // They said yes: Escape closes, focus back on the button.
  await tap(ctx, "#stage-forward"); await p.waitForTimeout(150);
  let s = await state(p);
  check(ctx, "yes dialog", s, { open: ["working-panel"], focus: "agreed-price" });
  if (await p.inputValue("#agreed-price") !== "310") note(ctx, "yes dialog", "prefilled " + await p.inputValue("#agreed-price"), "high");
  if (await p.textContent("#agreed-line") !== "That's $25.22 an hour after expenses for 11.5 hours.") note(ctx, "yes dialog", "line: " + await p.textContent("#agreed-line"), "high");
  await axe(ctx, "yes dialog");
  await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  check(ctx, "yes dialog, Escape", await state(p), { open: [], focus: "stage-forward", stage: "quoted" });

  // An invalid price shows the error and stays open.
  await tap(ctx, "#stage-forward"); await p.waitForTimeout(150);
  await p.fill("#agreed-price", "abc");
  await tap(ctx, "#working-form button[type=submit]"); await p.waitForTimeout(150);
  if (await errorText(p, "agreed-price") !== "Enter the price they agreed to, like 270.") note(ctx, "yes, invalid", "error: " + await errorText(p, "agreed-price"), "high");
  check(ctx, "yes, invalid", await state(p), { open: ["working-panel"], stage: "quoted" });
  await axe(ctx, "yes dialog, error");
  // $0 is refused by the math, in words, and stays open.
  await p.fill("#agreed-price", "0");
  await tap(ctx, "#working-form button[type=submit]"); await p.waitForTimeout(150);
  if (!/more than \$0/.test(await p.textContent("#working-refusal"))) note(ctx, "yes, $0", "refusal: " + await p.textContent("#working-refusal"), "high");
  check(ctx, "yes, $0", await state(p), { open: ["working-panel"], stage: "quoted" });

  // 270: Working.
  await p.fill("#agreed-price", "270"); await p.waitForTimeout(50);
  if (await errorText(p, "agreed-price") !== null) note(ctx, "yes, fixed", "error still showing", "high");
  if (await p.textContent("#agreed-line") !== "That's $21.74 an hour after expenses for 11.5 hours.") note(ctx, "yes, 270", "line: " + await p.textContent("#agreed-line"), "high");
  await tap(ctx, "#working-form button[type=submit]"); await p.waitForTimeout(300);
  const working = {
    bar: true, stage: "working", forward: "Mark as paid", back: "Move back to Quoted", hero: false, projectHero: true, pricing: true,
    label: "This project pays now, after expenses", amount: "21.74", job: "Menu · working since " + today,
    sentence: "11.5 hrs for $270. You planned $21.74 an hour.",
    stats: ["Agreed price $270", "Hours planned 11.5hrs", "Planned rate $21.74/hr"], rows: ["Planned $21.74/hr"],
    tools: [false, false],
  };
  check(ctx, "working", await state(p), Object.assign({ open: [], focus: "project-hero-label", announced: "You got the job. $270 agreed. When the client asks for more, press Client asked for more." }, working));
  let saved = (await savedProjects(p))[0];
  if (!saved.timeline || saved.timeline.agreedCents !== 27000 || saved.timeline.plannedHours !== 11.5) note(ctx, "working saved", JSON.stringify(saved.timeline), "high");
  await axe(ctx, "working");
  await sideways(ctx, "working"); await badText(ctx, "working");

  // Reload: still Working.
  await p.reload(); await p.waitForTimeout(400);
  check(ctx, "working, reload", await state(p), working);

  // Editing the calculation keeps the snapshots and the project hero.
  await tap(ctx, '#result button[data-target=rounds][data-step="1"]'); await p.waitForTimeout(1300);
  check(ctx, "working, rounds +1", await state(p), { amount: "21.74", stats: working.stats, tools: [false, false] });
  saved = (await savedProjects(p))[0];
  if (saved.inputs.rounds !== "3" || saved.timeline.agreedCents !== 27000) note(ctx, "working, rounds +1", "saved " + saved.inputs.rounds + " " + JSON.stringify(saved.timeline), "high");
  await tap(ctx, '#result button[data-target=rounds][data-step="-1"]'); await p.waitForTimeout(1300);
  check(ctx, "working, rounds back", await state(p), { tools: [false, false] });

  // Mark as paid: Escape, then an error, then 310 and 13.
  await tap(ctx, "#stage-forward"); await p.waitForTimeout(150);
  check(ctx, "paid dialog", await state(p), { open: ["paid-panel"], focus: "paid-amount" });
  const defaults = [await p.inputValue("#paid-amount"), await p.inputValue("#paid-hours")];
  if (defaults.join() !== "270,11.5") note(ctx, "paid dialog", "defaults " + defaults, "high");
  await axe(ctx, "paid dialog");
  await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  check(ctx, "paid dialog, Escape", await state(p), { open: [], focus: "stage-forward", stage: "working" });
  await tap(ctx, "#stage-forward"); await p.waitForTimeout(150);
  await p.fill("#paid-amount", "");
  await p.fill("#paid-hours", "0");
  await tap(ctx, "#paid-form button[type=submit]"); await p.waitForTimeout(150);
  const errs = [await errorText(p, "paid-amount"), await errorText(p, "paid-hours")];
  if (errs.join("|") !== "Enter the amount you received, like 310.|Enter the hours you worked, like 13.") note(ctx, "paid, invalid", JSON.stringify(errs), "high");
  check(ctx, "paid, invalid", await state(p), { open: ["paid-panel"], stage: "working", focus: "paid-amount" });
  await axe(ctx, "paid dialog, errors");
  await p.fill("#paid-amount", "310");
  await p.fill("#paid-hours", "13"); await p.waitForTimeout(50);
  const live = await p.evaluate(() => [document.getElementById("paid-result-number").textContent,
    [...document.querySelectorAll("#paid-rate-bars .rbar-row")].map((r) => r.querySelector(".rbar-label").textContent + " " + r.querySelector(".rbar-value").textContent)]);
  if (JSON.stringify(live) !== JSON.stringify(["$22.31/hr", ["Planned $21.74/hr", "Real $22.31/hr"]])) note(ctx, "paid, live", JSON.stringify(live), "high");
  await tap(ctx, "#paid-form button[type=submit]"); await p.waitForTimeout(300);
  check(ctx, "paid", await state(p), {
    open: [], stage: "paid", forward: null, back: "Move back to Working", paidOn: "Paid " + today, hero: false, projectHero: true,
    label: "This project really paid, after expenses", amount: "22.31", job: "Menu · paid " + today,
    sentence: "13 hrs for $310. You planned $21.74 an hour.",
    stats: ["Received $310", "Real hours 13hrs", "Planned rate $21.74/hr"], rows: ["Planned $21.74/hr", "Real $22.31/hr"],
    focus: "project-hero-label", announced: "Paid. That's one more project done. $310 for 13 hrs is $22.31/hr, $2.69 under your target. Every paid project helps you price the next one.", tools: [false, false],
  });
  await axe(ctx, "paid");
  await sideways(ctx, "paid"); await badText(ctx, "paid");

  // Move back to Working: Escape first, then Move back.
  await tap(ctx, "#stage-back"); await p.waitForTimeout(150);
  check(ctx, "back dialog", await state(p), { open: ["back-panel"], focus: "back-cancel" });
  if (await p.textContent("#back-question") !== "Move back to Working?" || await p.textContent("#back-text") !== "The amount received and real hours are cleared.") note(ctx, "back dialog", "text", "high");
  await axe(ctx, "back dialog");
  await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  check(ctx, "back dialog, Escape", await state(p), { open: [], focus: "stage-back", stage: "paid" });
  await tap(ctx, "#stage-back"); await p.waitForTimeout(150);
  await tap(ctx, "#back-yes"); await p.waitForTimeout(300);
  check(ctx, "back to working", await state(p), { stage: "working", amount: "21.74", rows: ["Planned $21.74/hr"], announced: "Moved back to Working", tools: [false, false] });

  // Then to Quoted: today's hero is back.
  await tap(ctx, "#stage-back"); await p.waitForTimeout(150);
  if (await p.textContent("#back-question") !== "Move back to Quoted?" || await p.textContent("#back-text") !== "The agreed price is cleared.") note(ctx, "back dialog 2", "text", "high");
  await tap(ctx, "#back-yes"); await p.waitForTimeout(300);
  check(ctx, "back to quoted", await state(p), { stage: "quoted", hero: true, projectHero: false, pricing: false, forward: "They said yes", back: null, focus: "hero-label", tools: [true, true] });
  if (await p.textContent("#hero-amount") !== "15.65") note(ctx, "back to quoted", "hero " + await p.textContent("#hero-amount"), "high");
  saved = (await savedProjects(p))[0];
  if (saved.timeline !== undefined) note(ctx, "back to quoted", "timeline still saved", "high");

  // With errors in the calculation, the action asks to fix them first.
  await p.fill("#bar-rate", "0"); await p.keyboard.press("Tab"); await p.waitForTimeout(200);
  check(ctx, "quoted, errors", await state(p), { forward: "Fix the details to continue" });
  await tap(ctx, "#stage-forward"); await p.waitForTimeout(300);
  if (!(await p.isVisible("#screen-inputs"))) note(ctx, "fix the details", "didn't open Edit details", "high");
  await p.fill("#rate", "25"); await p.keyboard.press("Tab"); await p.waitForTimeout(200);

  // New calculation: the draft has no stage bar.
  await tap(ctx, "#new-calc"); await p.waitForTimeout(200);
  if (await p.isVisible("#start-over")) { await tap(ctx, "#start-over-yes"); await p.waitForTimeout(200); }
  await tap(ctx, "#check-offer"); await p.waitForTimeout(300);
  check(ctx, "new calculation", await state(p), { bar: false, hero: true, projectHero: false });

  // A saved Working project, opened straight onto screen 2, then switched.
  const seeded = await p.evaluate((timeline) => [
    Object.assign(projectStore.createProject("Luigi's menu", projectStore.exampleDraft("menu"), "w1", new Date("2026-11-20T10:00:00Z")), { timeline }),
    projectStore.createProject("Logo", projectStore.exampleDraft("logo"), "q1", new Date("2026-11-20T10:00:00Z")),
  ], WORKING);
  await seedProjects(p, seeded);
  await p.goto("about:blank"); await p.goto(BASE + "#p/w1/result"); await p.waitForTimeout(400);
  check(ctx, "seeded working", await state(p), { stage: "working", projectHero: true, hero: false, amount: "25.00",
    sentence: "10 hrs for $270. You planned $25.00 an hour.", rows: ["Planned $25.00/hr"] });
  await p.evaluate(() => go({ screen: "results", project: "q1" })); await p.waitForTimeout(300);
  check(ctx, "switched to quoted", await state(p), { stage: "quoted", projectHero: false, hero: true, tools: [true, true] });
  await p.goBack(); await p.waitForTimeout(300);
  check(ctx, "Back to working", await state(p), { stage: "working", projectHero: true, tools: [false, false] });

  // "Fix [project]" on a Working project opens it at the top, not at the hidden gap section.
  await p.evaluate(() => go({ screen: "projects" })); await p.waitForTimeout(300);
  await p.evaluate(() => { landOnGap = true; go({ screen: "results", project: "w1" }); }); await p.waitForTimeout(600);
  const landed = await p.evaluate(() => ({ y: Math.round(window.scrollY), focus: document.activeElement && document.activeElement.id }));
  if (landed.y !== 0 || landed.focus === "gap-heading") note(ctx, "fix, working", JSON.stringify(landed), "high");
  check(ctx, "fix, working", await state(p), { stage: "working", tools: [false, false] });

  // Read only (a newer version saved the projects): no stage actions.
  await p.evaluate((list) => localStorage.setItem("counter.v2", JSON.stringify({ version: 4, projects: list })), seeded);
  await p.goto("about:blank"); await p.goto(BASE + "#p/w1/result"); await p.waitForTimeout(400);
  check(ctx, "read only", await state(p), { stage: "working", forward: null, back: null, projectHero: true });
}, { widths: [390, 1440] });

// With motion: the reveal grows into the project hero, and nothing waits on the hidden hero.
await forEachConfig(async (ctx) => {
  const p = ctx.page;
  await fresh(ctx);
  await seedProjects(p, await p.evaluate((timeline) => [Object.assign(projectStore.createProject("Luigi's menu", projectStore.exampleDraft("menu"), "w1", new Date("2026-11-20T10:00:00Z")), { timeline })], WORKING));
  await p.goto("about:blank"); await p.goto(BASE + "#p/w1"); await p.waitForTimeout(400);
  const target = await p.evaluate(() => new Promise((resolve) => {
    // Where the orb is when it finishes growing (just before it fades).
    let last = null;
    const watch = () => {
      const orb = document.querySelector(".reveal-orb");
      if (orb) last = orb.getBoundingClientRect();
      if (document.body.classList.contains("revealing")) requestAnimationFrame(watch);
      else {
        const hero = document.getElementById("project-hero").getBoundingClientRect();
        resolve({ orb: last && [last.left, last.top, last.width, last.height].map(Math.round), hero: [hero.left, hero.top, hero.width, hero.height].map(Math.round) });
      }
    };
    document.getElementById("check-offer").click();
    requestAnimationFrame(watch);
  }));
  if (!target.orb || target.orb.some((v, i) => Math.abs(v - target.hero[i]) > 2)) note(ctx, "reveal", "orb ended at " + JSON.stringify(target.orb) + ", project hero at " + JSON.stringify(target.hero), "high");
  await p.waitForTimeout(2500);
  const after = await p.evaluate(() => ({ focus: document.activeElement.id, amount: document.getElementById("project-hero-amount").textContent, stats: document.getElementById("metrics").classList.contains("armed") }));
  if (after.focus !== "project-hero-label" || after.amount !== "25.00") note(ctx, "reveal", JSON.stringify(after), "high");
}, { widths: [390, 1440], opts: { motion: true } });

// The stage pill: the white thumb slides to the new stage only when the stage
// changes on the page, never on open, and never with reduced motion.
const PAID = Object.assign({}, WORKING, { stage: "paid", paidAt: "2026-11-23T10:00:00.000Z", receivedCents: 31000, actualHours: 13 });
// The thumb is #stage-steps::before: where it is (from its computed size and
// transform) against the current stage's segment, and whether it's sliding.
const THUMB = () => {
  const steps = document.getElementById("stage-steps");
  return {
    slides: () => document.getAnimations().filter((a) => a.effect && a.effect.target === steps && a.effect.pseudoElement === "::before").length,
    animate: () => steps.classList.contains("stage-steps-animate"),
    off: () => {
      const style = getComputedStyle(steps, "::before");
      const x = new DOMMatrix(style.transform).m41;
      const box = steps.getBoundingClientRect();
      const left = box.left + parseFloat(style.left) + x;
      const top = box.top + parseFloat(style.top);
      const current = steps.querySelector("li[aria-current=step]").getBoundingClientRect();
      return Math.round(Math.max(Math.abs(left - current.left), Math.abs(parseFloat(style.width) - current.width), Math.abs(top - current.top), Math.abs(parseFloat(style.height) - current.height)));
    },
  };
};
const thumb = (p) => p.evaluate((src) => {
  const t = (0, eval)("(" + src + ")")();
  return { off: t.off(), sliding: t.slides(), animate: t.animate(), stage: document.querySelector("#stage-steps li[aria-current=step]").dataset.stage };
}, THUMB.toString());
// Clicks a button that changes the stage, then what the thumb does in the same frame.
const clickStage = (p, selector) => p.evaluate(({ src, selector }) => {
  document.querySelector(selector).click();
  const t = (0, eval)("(" + src + ")")();
  return { sliding: t.slides(), animate: t.animate() };
}, { src: THUMB.toString(), selector });
// "They said yes" at $270, then what the thumb does in the same frame.
const sayYes = async (ctx) => {
  const p = ctx.page;
  await tap(ctx, "#stage-forward"); await p.waitForTimeout(150);
  await p.fill("#agreed-price", "270");
  return clickStage(p, "#working-form button[type=submit]");
};
const seedStages = (p) => p.evaluate((timelines) => [
  projectStore.createProject("Quoted menu", projectStore.exampleDraft("menu"), "q1", new Date("2026-11-20T10:00:00Z")),
  Object.assign(projectStore.createProject("Paid menu", projectStore.exampleDraft("menu"), "p1", new Date("2026-11-19T10:00:00Z")), { timeline: timelines.paid }),
], { paid: PAID });

await forEachConfig(async (ctx) => {
  const p = ctx.page;
  await fresh(ctx);
  await seedProjects(p, await seedStages(p));
  // Opening a Paid project: the thumb is in place, nothing slides.
  await p.goto("about:blank"); await p.goto(BASE + "#p/p1/result"); await p.waitForTimeout(100);
  let t = await thumb(p);
  if (t.off > 1 || t.sliding || t.animate) note(ctx, "slide, open Paid", JSON.stringify(t), "high");
  // Opening a Quoted one, then They said yes: it slides, and ends on Working.
  await p.goto("about:blank"); await p.goto(BASE + "#p/q1/result"); await p.waitForTimeout(400);
  t = await thumb(p);
  if (t.off > 1 || t.sliding || t.animate) note(ctx, "slide, open Quoted", JSON.stringify(t), "high");
  const during = await sayYes(ctx);
  if (during.sliding !== 1 || !during.animate) note(ctx, "slide, They said yes", "no slide: " + JSON.stringify(during), "high");
  await p.waitForTimeout(500);
  t = await thumb(p);
  if (t.stage !== "working" || t.off > 1 || t.sliding || t.animate) note(ctx, "slide, after They said yes", JSON.stringify(t), "high");
  // A reload puts it in place without a slide.
  await p.reload(); await p.waitForTimeout(100);
  t = await thumb(p);
  if (t.off > 1 || t.sliding || t.animate) note(ctx, "slide, reload", JSON.stringify(t), "high");
  // Move back to Working from Paid: it slides back and ends on Working.
  await p.goto("about:blank"); await p.goto(BASE + "#p/p1/result"); await p.waitForTimeout(400);
  await tap(ctx, "#stage-back"); await p.waitForTimeout(150);
  const back = await clickStage(p, "#back-yes");
  if (back.sliding !== 1 || !back.animate) note(ctx, "slide, Move back to Working", "no slide: " + JSON.stringify(back), "high");
  await p.waitForTimeout(500);
  t = await thumb(p);
  if (t.stage !== "working" || t.off > 1 || t.sliding || t.animate) note(ctx, "slide, after Move back to Working", JSON.stringify(t), "high");
}, { widths: [390, 1440], opts: { motion: true } });

// Reduced motion: the stage changes with no transition, the thumb just in place.
await forEachConfig(async (ctx) => {
  const p = ctx.page;
  await fresh(ctx);
  await seedProjects(p, await seedStages(p));
  await p.goto("about:blank"); await p.goto(BASE + "#p/q1/result"); await p.waitForTimeout(150);
  const during = await sayYes(ctx);
  if (during.sliding) note(ctx, "reduced motion, They said yes", "transition ran: " + JSON.stringify(during), "high");
  await p.waitForTimeout(500);
  const t = await thumb(p);
  if (t.off > 1 || t.sliding || t.animate) note(ctx, "reduced motion, after They said yes", JSON.stringify(t), "high");
}, { widths: [390, 1440] });

// The note after "They said yes" and "Mark as paid" (decision 63): the exact
// words, announced once with the same sentence, and gone after Move back,
// opening another project and coming back, or a reload. Never a fade with
// reduced motion. The menu example: $20 expenses, a $25 target.
const note_ = (p) => p.evaluate(() => {
  const e = document.getElementById("stage-note");
  const style = getComputedStyle(e);
  const mark = document.getElementById("stage-note-mark");
  return {
    shown: !e.hidden && !e.closest("[hidden]"),
    title: document.getElementById("stage-note-title").textContent,
    text: document.getElementById("stage-note-text").textContent,
    mark: mark.dataset.mark || null,
    check: Boolean(mark.querySelector("svg path")),
    announced: document.getElementById("announcer").textContent.trim(),
    motion: [style.animationName, style.transitionDuration],
    fading: document.getAnimations().filter((a) => a.effect && a.effect.target === e).length,
  };
});
const markPaid = async (ctx, amount, hours) => {
  const p = ctx.page;
  await tap(ctx, "#stage-forward"); await p.waitForTimeout(150);
  await p.fill("#paid-amount", amount);
  await p.fill("#paid-hours", hours);
  await tap(ctx, "#paid-form button[type=submit]"); await p.waitForTimeout(300);
};
const moveBack = async (ctx) => {
  await tap(ctx, "#stage-back"); await ctx.page.waitForTimeout(150);
  await tap(ctx, "#back-yes"); await ctx.page.waitForTimeout(300);
};
const expectNote = (ctx, where, got, want) => {
  for (const [key, value] of Object.entries(want)) {
    if (JSON.stringify(got[key]) !== JSON.stringify(value)) note(ctx, where, `${key}: ${JSON.stringify(got[key])}, expected ${JSON.stringify(value)}`, "high");
  }
};

await forEachConfig(async (ctx) => {
  const p = ctx.page;
  await fresh(ctx);
  await seedProjects(p, await p.evaluate(() => [
    projectStore.createProject("Quoted menu", projectStore.exampleDraft("menu"), "q1", new Date("2026-11-20T10:00:00Z")),
    projectStore.createProject("Logo", projectStore.exampleDraft("logo"), "q2", new Date("2026-11-20T10:00:00Z")),
  ]));
  await p.goto("about:blank"); await p.goto(BASE + "#p/q1/result"); await p.waitForTimeout(400);
  expectNote(ctx, "note, quoted", await note_(p), { shown: false });

  // They said yes at $270.
  await tap(ctx, "#stage-forward"); await p.waitForTimeout(150);
  await p.fill("#agreed-price", "270");
  await tap(ctx, "#working-form button[type=submit]"); await p.waitForTimeout(300);
  const yesText = "$270 agreed. When the client asks for more, press Client asked for more.";
  let n = await note_(p);
  expectNote(ctx, "note, yes", n, { shown: true, title: "You got the job.", text: yesText, mark: "yes", check: false,
    announced: "You got the job. " + yesText, motion: ["none", "0s"], fading: 0 });
  await axe(ctx, "note, yes");
  await sideways(ctx, "note, yes");

  // A client request doesn't clear it.
  await tap(ctx, "#stage-request"); await p.waitForTimeout(200);
  await p.fill("#request-text", "Darker background");
  await p.click("#request-bars input[value=free]");
  await tap(ctx, "#request-add"); await p.waitForTimeout(300);
  expectNote(ctx, "note, after a request", await note_(p), { shown: true, title: "You got the job." });

  // Mark as paid at $800 for 31 hrs: ($800 - $20) / 31 = $25.16, above the target.
  await markPaid(ctx, "800", "31");
  n = await note_(p);
  const aboveText = "$800 for 31 hrs is $25.16/hr, above your $25 target.";
  expectNote(ctx, "note, paid above", n, { shown: true, title: "Paid. Nice work.", text: aboveText, mark: "paid", check: true,
    announced: "Paid. Nice work. " + aboveText, motion: ["none", "0s"] });
  await axe(ctx, "note, paid above");
  await sideways(ctx, "note, paid above");

  // Move back to Working hides it, and nothing new shows.
  await moveBack(ctx);
  expectNote(ctx, "note, moved back", await note_(p), { shown: false, announced: "Moved back to Working" });

  // $310 for 13 hrs: $22.31, $2.69 under.
  await markPaid(ctx, "310", "13");
  const underText = "$310 for 13 hrs is $22.31/hr, $2.69 under your target. Every paid project helps you price the next one.";
  expectNote(ctx, "note, paid under", await note_(p), { shown: true, title: "Paid. That's one more project done.", text: underText,
    mark: "under", check: true, announced: "Paid. That's one more project done. " + underText });
  await axe(ctx, "note, paid under");

  // A reload hides it.
  await p.reload(); await p.waitForTimeout(400);
  expectNote(ctx, "note, reload", await note_(p), { shown: false });

  // Exactly on target: ($270 - $20) / 10 = $25.00.
  await moveBack(ctx);
  await markPaid(ctx, "270", "10");
  const onText = "$270 for 10 hrs is $25.00/hr, right at your $25 target.";
  expectNote(ctx, "note, paid on target", await note_(p), { shown: true, title: "Paid. Nice work.", text: onText, mark: "paid" });

  // Opening another project and coming back hides it.
  await p.evaluate(() => go({ screen: "results", project: "q2" })); await p.waitForTimeout(300);
  expectNote(ctx, "note, other project", await note_(p), { shown: false });
  await p.evaluate(() => go({ screen: "results", project: "q1" })); await p.waitForTimeout(300);
  expectNote(ctx, "note, back to the project", await note_(p), { shown: false });
}, { widths: [390, 1440] });

// With motion: the note fades in once, and showing it again doesn't replay the fade.
await forEachConfig(async (ctx) => {
  const p = ctx.page;
  await fresh(ctx);
  await seedProjects(p, await p.evaluate(() => [
    projectStore.createProject("Quoted menu", projectStore.exampleDraft("menu"), "q1", new Date("2026-11-20T10:00:00Z")),
  ]));
  await p.goto("about:blank"); await p.goto(BASE + "#p/q1/result"); await p.waitForTimeout(400);
  await tap(ctx, "#stage-forward"); await p.waitForTimeout(150);
  await p.fill("#agreed-price", "270");
  const during = await p.evaluate(() => {
    document.querySelector("#working-form button[type=submit]").click();
    const e = document.getElementById("stage-note");
    return { shown: !e.hidden, name: getComputedStyle(e).animationName, fading: document.getAnimations().filter((a) => a.effect && a.effect.target === e).length };
  });
  if (!during.shown || during.name !== "stage-note-in" || during.fading !== 1) note(ctx, "note fade", JSON.stringify(during), "high");
  await p.waitForTimeout(500);
  // Edit details, then back to the result: the note is still there, with no second fade.
  await p.evaluate(() => go({ screen: "inputs", project: "q1" })); await p.waitForTimeout(300);
  await p.evaluate(() => go({ screen: "results", project: "q1" })); await p.waitForTimeout(1500);
  const again = await p.evaluate(() => {
    const e = document.getElementById("stage-note");
    return { shown: !e.hidden && !e.closest("[hidden]"), fading: document.getAnimations().filter((a) => a.effect && a.effect.target === e).length, cls: e.className };
  });
  if (!again.shown || again.fading !== 0 || /fade-in/.test(again.cls)) note(ctx, "note, no second fade", JSON.stringify(again), "high");
}, { widths: [1440], opts: { motion: true } });

report("stages"); await closeAll();
