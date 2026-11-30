// Counter learns: the panel after 02 The work on screen 1. Three paid menus and a
// menu draft of 10 hrs show "about 10% over" and "plan 11 hrs, not 10", the
// tally's "Counter suggests 11 hrs", live updates as the hours change, hiding
// for another job, too few paid projects, a Working project, and hours with
// errors, showing for a Quoted project, and the layout and axe at every width.
import { forEachConfig, note, tap, closeAll, report, sideways, badText, axe, seedProjects, typeInto, BASE } from "./lib.mjs";

// The three menus from the design, Luigi's newest. Own hours 10.5, 13.5, and 9.
const MENUS = [
  { id: "m1", name: "Luigi's menu", planned: 10, actual: 13, request: 2.5, paidAt: "2026-11-20T10:00:00.000Z" },
  { id: "m2", name: "Luna Café menu", planned: 12, actual: 14.5, request: 1, paidAt: "2026-11-10T10:00:00.000Z" },
  { id: "m3", name: "Taco Spot menu", planned: 8, actual: 11, request: 2, paidAt: "2026-10-30T10:00:00.000Z" },
];

// Saves these paid menus plus any extra projects ("working" or "quoted"
// menus), and a menu draft whose hours total 10 (no emails or calls).
async function seed(p, menus, extra = []) {
  await p.goto(BASE);
  const list = await p.evaluate(([menus, extra]) => {
    const made = new Date("2026-09-01T10:00:00Z");
    const timeline = (stage, planned) => ({
      stage, quotedAt: made.toISOString(), workingAt: "2026-09-02T10:00:00.000Z", paidAt: null,
      agreedCents: 27000, plannedHours: planned, expensesCents: 2000, targetCents: 2500,
      requests: [], receivedCents: null, actualHours: null,
    });
    const paid = menus.map((m) => Object.assign(projectStore.createProject(m.name, projectStore.exampleDraft("menu"), m.id, made), {
      timeline: Object.assign(timeline("paid", m.planned), {
        paidAt: m.paidAt, receivedCents: 31000, actualHours: m.actual,
        requests: [{ id: m.id + "r", at: "2026-09-05T10:00:00.000Z", text: "Extra request", hours: m.request, decision: "free", rateCents: 2500, chargeCents: 0 }],
      }),
    }));
    const others = extra.map((stage) => {
      const project = projectStore.createProject(stage + " menu", projectStore.exampleDraft("menu"), stage, made);
      return stage === "working" ? Object.assign(project, { timeline: timeline("working", 11.5) }) : project;
    });
    return paid.concat(others);
  }, [menus, extra]);
  await seedProjects(p, list);
  await p.evaluate(() => {
    const draft = projectStore.exampleDraft("menu");
    draft.inputs.communicationHours = "0";
    localStorage.setItem("counter.draft", JSON.stringify(draft));
  });
}

async function load(p, hash = "") {
  await p.goto("about:blank");
  await p.goto(BASE + hash);
  await p.evaluate(() => document.fonts && document.fonts.ready);
  await p.waitForTimeout(300);
}

// What the panel and the tally show right now.
const state = (p) => p.evaluate(() => {
  const vis = (e) => Boolean(e) && !e.hidden && !e.closest("[hidden]") && e.getClientRects().length > 0;
  const text = (e) => e ? e.textContent.replace(/\s+/g, " ").trim() : null;
  const panel = document.getElementById("learn-panel");
  return {
    shown: vis(panel),
    source: text(document.getElementById("learn-source")),
    title: text(document.getElementById("learn-title")),
    rows: [...document.querySelectorAll("#learn-chart .learn-row")].map((r) => ({
      name: text(r.querySelector(".learn-name")),
      difference: text(r.querySelector(".learn-difference")),
      from: text(r.querySelector(".learn-from")),
    })),
    facts: [...document.querySelectorAll("#learn-facts li")].map(text),
    legend: [...document.querySelectorAll("#learn-legend li")].map(text),
    advice: vis(document.getElementById("learn-advice")) ? text(document.getElementById("learn-advice")) : null,
    note: vis(document.getElementById("learn-note")) ? text(document.getElementById("learn-note")) : null,
    pill: vis(document.getElementById("tally-suggest")) ? text(document.getElementById("tally-suggest")) : null,
    chartHidden: document.getElementById("learn-chart").getAttribute("aria-hidden"),
  };
});

const check = (ctx, where, got, want) => {
  for (const [key, value] of Object.entries(want)) {
    if (JSON.stringify(got[key]) !== JSON.stringify(value)) note(ctx, where, `${key}: ${JSON.stringify(got[key])}, expected ${JSON.stringify(value)}`, "high");
  }
};

// Nothing in the panel sticks out past it.
async function cutOff(ctx, where) {
  const out = await ctx.page.evaluate(() => {
    const panel = document.getElementById("learn-panel");
    const box = panel.getBoundingClientRect();
    const found = [];
    panel.querySelectorAll("*").forEach((e) => {
      if (e.closest(".visually-hidden")) return;
      const r = e.getBoundingClientRect();
      if (!r.width) return;
      if (r.left < box.left - 1 || r.right > box.right + 1) found.push((e.id || e.className || e.tagName) + " " + Math.round(r.left) + "-" + Math.round(r.right));
    });
    return found.slice(0, 4);
  });
  if (out.length) note(ctx, where, "sticks out of the panel: " + out.join(", "), "high");
}

await forEachConfig(async (ctx) => {
  const p = ctx.page;
  const where = (s) => s;
  // Phones hide the tally (the bottom bar replaces it), and the pill with it.
  const pill = (text) => (ctx.width < 760 ? null : text);

  // Three paid menus and a 10 hr menu draft.
  await seed(p, MENUS);
  await load(p);
  const s = await state(p);
  check(ctx, where("three menus"), s, {
    shown: true,
    source: "From your 3 paid menu projects",
    title: "Your own work ran about 10% over what you planned.",
    rows: [
      { name: "Luigi's menu", difference: "+0.5 hrs", from: "10 → 10.5 hrs" },
      { name: "Luna Café menu", difference: "+1.5 hrs", from: "12 → 13.5 hrs" },
      { name: "Taco Spot menu", difference: "+1 hr", from: "8 → 9 hrs" },
    ],
    facts: [
      "Luigi's menu: planned 10 hrs, your own work took 10.5. The client added 2.5.",
      "Luna Café menu: planned 12 hrs, your own work took 13.5. The client added 1.",
      "Taco Spot menu: planned 8 hrs, your own work took 9. The client added 2.",
    ],
    legend: ["You planned", "Took you longer", "Client added after yes, not counted"],
    advice: "So for this menu, plan 11 hrs, not 10.",
    note: "To use it, add the extra time to the tasks that usually run long. Clients also added about 2 hrs per project after saying yes. That isn't counted here, since it's their request, not your planning.",
    pill: pill("Counter suggests 11 hrs"),
    chartHidden: "true",
  });

  // The scale: 14.5 x 1.1 is 15.95, so 16 hrs. Luigi's planned part is 10/16.
  const share = await p.evaluate(() => {
    const row = document.querySelector("#learn-chart .learn-row");
    const bar = row.querySelector(".learn-bar").getBoundingClientRect().width;
    return row.querySelector(".learn-part-planned").getBoundingClientRect().width / bar;
  });
  if (Math.abs(share - 0.625) > 0.005) note(ctx, "scale", `Luigi's planned part is ${(share * 100).toFixed(1)}% of the bar, expected 62.5%`, "high");

  // After 02 The work, in the left column, so the right column stays short and sticky.
  const placed = await p.evaluate(() => {
    const panel = document.getElementById("learn-panel");
    return panel.previousElementSibling && panel.previousElementSibling.matches("fieldset.section") &&
      panel.parentElement === document.querySelector(".inputs-columns > .inputs-column:first-child");
  });
  if (!placed) note(ctx, "panel", "isn't right after 02 The work in the left column", "high");

  await sideways(ctx, "panel");
  await cutOff(ctx, "panel");
  await badText(ctx, "panel");
  await axe(ctx, "panel");

  // 20 hrs: the advice follows without a reload.
  await typeInto(ctx, "#setup-hours", "12");
  await p.locator("#setup-hours").blur();
  await p.waitForTimeout(150);
  check(ctx, "20 hrs", await state(p), { advice: "So for this menu, plan 22 hrs, not 20.", pill: pill("Counter suggests 22 hrs") });

  // Hours with an error: no panel, no pill.
  await typeInto(ctx, "#setup-hours", "abc");
  await p.locator("#setup-hours").blur();
  await p.waitForTimeout(150);
  check(ctx, "hours error", await state(p), { shown: false, pill: null });
  await typeInto(ctx, "#setup-hours", "2");
  await p.locator("#setup-hours").blur();
  await p.waitForTimeout(150);
  check(ctx, "error fixed", await state(p), { shown: true, advice: "So for this menu, plan 11 hrs, not 10." });

  // Logo hides it (no paid logos); back to Menu shows it again.
  await tap(ctx, "label[for=job-logo]");
  await p.waitForTimeout(100);
  if (await p.locator("#job-replace").isVisible()) await tap(ctx, "#job-replace-no");
  await p.waitForTimeout(100);
  check(ctx, "logo", await state(p), { shown: false, pill: null });
  await tap(ctx, "label[for=job-menu]");
  await p.waitForTimeout(100);
  if (await p.locator("#job-replace").isVisible()) await tap(ctx, "#job-replace-no");
  await p.waitForTimeout(100);
  check(ctx, "menu again", await state(p), { shown: true, source: "From your 3 paid menu projects" });

  // Only 2 paid menus: nothing learned yet.
  await seed(p, MENUS.slice(0, 2));
  await load(p);
  check(ctx, "two menus", await state(p), { shown: false, pill: null });

  // A Working menu project, then Edit details: hours are agreed, so no panel.
  await seed(p, MENUS, ["working", "quoted"]);
  await load(p, "#p/working/result");
  await tap(ctx, "#edit-details");
  await p.waitForTimeout(300);
  const working = await state(p);
  if (!(await p.locator("#screen-inputs").isVisible())) note(ctx, "working", "Edit details didn't open screen 1", "high");
  check(ctx, "working", working, { shown: false, pill: null });

  // A Quoted menu project (11.5 hrs): shown, 11.5 x 1.1 = 12.65, so 12.5.
  await load(p, "#p/quoted");
  check(ctx, "quoted", await state(p), { shown: true, advice: "So for this menu, plan 12.5 hrs, not 11.5.", pill: pill("Counter suggests 12.5 hrs") });
  await sideways(ctx, "quoted");
});

await closeAll();
report("learns");
