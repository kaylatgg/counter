# Browser regression tests

These open Counter in real browser engines (Chromium, the engine in Chrome and Edge, and WebKit, the engine in Safari) and click through it like a person would. They check that nothing breaks, nothing scrolls sideways, there are no console errors, and axe finds no accessibility problems.

The site itself doesn't use any of this. It stays plain HTML, CSS, and JS with no build step, and nothing it loads comes from `node_modules`. The packages in `package.json` are only for these tests.

## Set up (once)

From the project folder:

```
npm install
npx playwright-core install chromium webkit
```

The first line installs Playwright and axe into `node_modules/` (ignored by git). The second downloads the two browser engines.

## Run

```
npm test            # the math, share, and projects tests, then all browser tests
npm run test:unit   # only the math, share, and projects tests (no install needed)
npm run test:e2e    # only the browser tests
```

The full browser run takes about 40 minutes, since it covers both engines at 320, 390, 768, 1024, and 1440px. To run part of it:

```
node tests/e2e/run.mjs projects share-link           # some tests by name
E2E_BROWSERS=chromium node tests/e2e/run.mjs         # one engine
E2E_WIDTHS=390,1440 node tests/e2e/run.mjs           # some widths
```

Each test prints a line starting with `!!` for anything it finds, then a count. The run ends with PASS or FAIL for each test and fails (exit code 1) if anything was found. Extra notes, like measurements and Tab orders, go to a `counter-e2e` folder in your system's temp folder, never into the project.

## The tests

| Test | What it checks |
|---|---|
| `inputs` | Every field and job, steppers, typing, blank and invalid values, commas in money fields, zero hours, huge numbers |
| `offers` | Yes and Not yet, and offers of $0, $15, $20, $200, $310, $1,000, and $10,000: the hero, stats, rate chart, and reply |
| `result` | The reveal, the play queue, slow and fast scrolling, live controls, rate chart scrubbing, Show the math, price to send, reply, Copy reply |
| `save-image` | The preview dialog, the download, and the text in the image for each offer case |
| `share-link` | Copying, opening a link, cut-off and bad links, an unknown version, the unsaved-work dialog |
| `projects` | Save, autosave, rename, duplicate, edit, delete, reopen, the count, the empty state, the 60-character limit |
| `navigation` | Back and Forward on every screen, reload on every screen, opening Projects directly |
| `storage` | Storage blocked or full: the calculator works and saving shows the error |
| `accessibility` | A keyboard-only pass, axe on every screen and dialog, reduced motion |
| `huge-values` | Huge numbers never freeze the page |
| `one-tap` | One tap on "Check the offer" works right after typing (Safari on phones) |
| `hero-fit` | The hero number always fits its panel, including during a live change |
| `not-saved` | "Not saved" and "Try again" when saving fails |
| `save-error-grid` | The "Couldn't save" box sits on the layout grid lines |
| `layout-grid` | Every block starts and ends on a column edge (12/8/4 columns), including a Working project's stage bar, project hero, stats, and rate bars |
| `close-the-gap` | Ways to close the gap for every job, offer, and rounds: when it shows, the options, the grid, no overlaps, the keyboard, and how the pick drives the price, reply, saving, and image |
| `dashboard` | The Projects dashboard and its summary card: the example set's numbers, the table toggles (kept after a rename), the tooltip, Fix landing on Ways to close the gap (and Back, Forward, reload not jumping), when the card shows, Working and Paid projects counting what was agreed or received ("Client pays", the tooltip by stage, and the fix card when only agreed jobs came up short), and the layout at 375, 768, 1024, and 1440 |
| `upgrade` | Projects saved by version 1 (`counter.projects`) show on Projects, are copied into `counter.v2`, still open, edit, and save, and `counter.projects` never changes. A version 2 save still loads and becomes version 3 on the next save |
| `load-shift` | Screen 1 doesn't move while it loads at 360, 390, and 1440, as a file and over a slow network (scripts and fonts held back): layout shift 0.05 or less in Chromium; in WebKit, which doesn't report layout shift, the header, Save, heading, intro, and steppers stay within 2px of the first paint. A Working project opened on screen 2 doesn't jump either |
| `backup` | Download a backup of 3 projects, clear storage, restore it from the empty screen, and all 3 come back field for field; Cancel and Escape change nothing; restoring twice doubles nothing; newer, plain-list, and non-JSON files show their message; unreadable items are kept; read-only mode refuses restore but still downloads; the reminder at 4 and 5 projects and after a download; axe on the row, the empty screen, and the dialog. Download spreadsheet (CSV): shows only with projects, downloads `counter-projects-YYYY-MM-DD.csv` with the header row after the byte order mark, announces "Spreadsheet downloaded", and never changes `counter.v2.backup`; at 320 the three buttons wrap with no sideways scroll and are each at least 44px tall |
| `chart-labels` | Hours and rate chart labels for every job and offer: no overlaps, nothing cut off, the budget split line never through its label, the target label never hidden |
| `stages` | Project stages at 390 and 1440: a saved project shows Quoted and today's hero; They said yes (an invalid price, $0, then $270), the project hero, its stats and bar; reload; editing keeps the snapshots; Mark as paid (errors, then $310 and 13 hrs: $22.31 and both bars); moving back to Working and Quoted; Fix the details; the draft never shows a stage bar; switching projects and Back; read only hides the actions; Escape and focus for each dialog; axe on each dialog and stage; and the reveal growing into the project hero with motion on |
| `project-groups` | Projects grouped by stage, at every width: Working, Quoted, and Paid in that order with their counts in the headings and pills; the Working row at $270 ($21.74/hr) and the Paid row at $310 for 13 hrs ($22.31/hr, "13 of 11.5 hrs"); every fill and target mark on one page-wide scale (within 1px of `barShare`); the "Target $25" label once per table; no sideways scroll, nothing cut off, and axe. At 390 and 1440: no pills with only Quoted projects; mixed targets (no header label, "Target $..." on each row, the intro's "each project's target"); the Working pill; deleting the last Paid project with Paid pressed goes back to All; Duplicate with Working pressed goes to All and focuses the copy; a negative Paid rate has an empty fill; "They said yes" on a row opens the result with the dialog and Escape returns to the stage bar's button; read only shows no "They said yes" |
| `requests` | Client requests on Luigi's menu (Working, $270 for 10 hrs), at every width in both browsers: "Client asked for more" after an outline "Mark as paid" (full width on phones), only when Working and not read only; the dialog starts empty at 1 hr with nothing picked; submitting with nothing (text error, focus in the text) or no pick (choice error, focus on the first radio, linked from both radios) saves nothing; a 1 hr free request ($22.73, "Hours so far" with "10 planned, 1 free", the row's "−$2.27" and "charge $25 instead", saved free at 0); at 1.5 hrs: Now $22.73, free $20.00 "−$2.73", "Charge $40" $23.20 "+$0.47", and "rounded up to the next $5"; the 0.5 hr limit; a charged request's step 2 (no "Earlier requests" after a free one, "+$40", "New total $310", the message), Copy, and Done or Escape returning to the button with the new rate said; switching a request both ways (rate, focus on the same row, what's said); Remove asks first (Cancel keeps it); Move back refused with requests and allowed after removing them; Mark as paid starts at $310 and 12.5 hrs; the Projects list's "1 hr free"; Paid and Quoted show no button; no sideways scroll, nothing cut off, and axe with the dialog open on both steps |
| `learns` | Counter learns on screen 1: three paid menus and a 10 hr menu show "about 10% over", the newest-first chart rows, "plan 11 hrs, not 10", the client sentence, and the tally's "Counter suggests 11 hrs" (not on phones, where the tally is hidden); the advice follows the hours live; another job, 2 paid menus, a Working project, and hours with an error hide it; a Quoted project shows it; it sits after 02 The work; no sideways scroll, nothing cut off, and axe at every width |

## Good to know

- The tests open `index.html` straight from the file, the same as double-clicking it.
- They run with reduced motion unless a test is about motion, so results don't depend on timing.
- Tests that need saved projects use `seedProjects` in `lib.mjs`, which writes them to `counter.v2` as version 3 (or as version 2, or for the upgrade test only to `counter.projects`), and `savedProjects` to read back what the app saved.
- On phones that can share files, "Save image" shares instead of downloading; the tests expect that.
