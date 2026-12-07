import { forEachConfig, fresh, note, sideways, badText, closeAll, report, findings } from "./lib.mjs";
// Values over a field's limit show its error at once (no frozen page) and
// never reach screen 2.
await forEachConfig(async (ctx) => {
  const p = ctx.page;
  for (const [id, v] of [["rate", "99999999999"], ["expenses", "99999999999"], ["offer", "99999999999"], ["setup-hours", "99999999"], ["count", "999999"], ["rounds", "999999"]]) {
    await fresh(ctx);
    const t0 = Date.now();
    await p.fill("#" + id, v); await p.locator("#" + id).blur(); await p.waitForTimeout(80);
    if (Date.now() - t0 > 2500) note(ctx, "huge " + id, `slow: ${Date.now() - t0}ms`, "medium");
    const err = await p.evaluate((id) => { const e = document.getElementById(id + "-error"); return e && !e.hidden ? e.textContent.trim() : ""; }, id);
    if (!/^Use \$?[\d,]+ or less for /.test(err)) note(ctx, "huge " + id, `error "${err}"`, "high");
    try { await p.locator("#check-offer").click({ timeout: 6000 }); } catch (e) { note(ctx, "huge " + id, "Check the offer timed out (page frozen?)", "high"); continue; }
    await p.waitForTimeout(300);
    if (await p.evaluate(() => document.body.classList.contains("on-results"))) note(ctx, "huge " + id, "reached screen 2 with an error", "high");
    await sideways(ctx, "huge " + id); await badText(ctx, "huge " + id);
  }
}, { widths: [390, 1440] });

// Every field at its limit at once, the biggest numbers Counter can show:
// with no offer, $0, and $1,000,000, everything stays on screen.
await forEachConfig(async (ctx) => {
  const p = ctx.page;
  const set = async (id, v) => { await p.fill("#" + id, v); await p.dispatchEvent("#" + id, "change"); };
  for (const offer of ["none", "0", "1000000"]) {
    await fresh(ctx);
    await set("count", "500"); await set("rounds", "100");
    for (const id of ["setup-hours", "item-hours", "communication-hours", "round-hours", "delivery-hours"]) await set(id, "100");
    await set("rate", "1000"); await set("expenses", offer === "0" ? "0" : "100000");
    if (offer === "none") await p.check("#offer-none"); else await set("offer", offer);
    await p.waitForTimeout(100);
    await p.locator("#check-offer").click(); await p.waitForTimeout(500);
    if (!(await p.evaluate(() => document.body.classList.contains("on-results")))) { note(ctx, "all at limit, offer " + offer, "no result", "high"); continue; }
    // The price to send: over its limit is an error; at it, it fits.
    await p.locator("#quote").scrollIntoViewIfNeeded();
    const typeQuote = async (v) => { await p.click("#quote", { clickCount: 3 }); await p.keyboard.type(v); await p.locator("#quote").blur(); await p.waitForTimeout(150); };
    await typeQuote("1000001");
    const quoteError = await p.evaluate(() => { const e = document.getElementById("quote-error"); return e ? e.textContent.trim() : ""; });
    if (quoteError !== "Use $1,000,000 or less for your price.") note(ctx, "price over its limit", `error "${quoteError}"`, "high");
    await typeQuote("1000000");
    const past = await p.evaluate(() => {
      const W = document.documentElement.clientWidth, out = [];
      for (const el of document.querySelectorAll("body *")) {
        if (!el.offsetParent || el.children.length || !el.textContent.trim() || el.closest("[aria-hidden=true], dialog:not([open])")) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || (r.right <= W + 1 && r.left >= -1)) continue;
        let a = el.parentElement, clipped = false;
        while (a && a !== document.body) { if (/(hidden|auto|scroll|clip)/.test(getComputedStyle(a).overflowX)) { clipped = true; break; } a = a.parentElement; }
        if (!clipped) out.push((el.id || el.className) + ' "' + el.textContent.trim().slice(0, 24) + '"');
      }
      return out.slice(0, 4);
    });
    if (past.length) note(ctx, "all at limit, offer " + offer, "text past the window: " + past.join(" | "), "high");
    await sideways(ctx, "all at limit, offer " + offer); await badText(ctx, "all at limit, offer " + offer);
  }
}, { widths: [320, 360, 390, 768, 1024, 1440] });

// A long count never pushes Rounds of changes off a phone screen: its box
// shrinks and the number scrolls inside it. Usual counts stay whole.
await forEachConfig(async (ctx) => {
  const p = ctx.page;
  for (const [count, rounds] of [["2", "2"], ["60", "10"], ["99999", "2"], ["9999999999", "99"]]) {
    await fresh(ctx);
    await p.fill("#count", count); await p.dispatchEvent("#count", "change");
    await p.fill("#rounds", rounds); await p.dispatchEvent("#rounds", "change"); await p.waitForTimeout(80);
    const m = await p.evaluate(() => {
      const parts = [...document.querySelectorAll(".steppers label, .stepper button, .stepper input")];
      const count = document.getElementById("count");
      return { right: Math.max(...parts.map((e) => e.getBoundingClientRect().right)), width: innerWidth, cut: count.scrollWidth > count.clientWidth + 1 };
    });
    if (m.right > m.width) note(ctx, `count ${count}, rounds ${rounds}`, `steppers reach ${Math.round(m.right)}px on a ${m.width}px screen`, "high");
    if (count.length <= 2 && ctx.width >= 360 && m.cut) note(ctx, `count ${count}`, "a usual count doesn't show whole", "high");
    await sideways(ctx, `count ${count}`); await badText(ctx, `count ${count}`);
  }
}, { widths: [320, 360, 390] });
report("huge values"); await closeAll();
