# Counter

[![Tests](https://github.com/kaylatgg/counter/actions/workflows/test.yml/badge.svg)](https://github.com/kaylatgg/counter/actions/workflows/test.yml)

Designed by Kayla Tang

Counter helps creative freelancers count all the work in a job, including the emails, revisions, and file prep that are easy to forget, and see what a client's offer really pays per hour. It suggests a price, shows ways to close the gap with the offer, and writes the reply. Saved projects follow a job from quote to paid, so your next price learns from the last one.

**Live:** https://kaylatgg.github.io/counter/

![count every hour. A chart of 10 hours of work, where a $200 offer covers 7.2 hours and 2.8 hours are not covered.](og-image.png)

## The problem

Counter is for art and design students who are starting to take paid freelance work in graphic design, illustration, photography, and motion, like a restaurant menu, a portrait session, or a logo animation. They're trying to decide whether a client's offer is fair and what to reply, often before they know how many hours the job will really take. Existing pricing calculators are built for established freelancers who already know their rate: they multiply one guessed rate by one guessed number of hours, skip the emails, revisions, and file prep that eat a student's time, and never show what the offer actually pays per hour.

## The insight

Students price the work they can see. In the example menu job, 5.5 of the 11.5 hours are emails, revisions, and file prep, not design. That's almost half the job, and it's the half offers don't cover. Every screen in Counter is built to make those hours visible, then show what the offer really pays for them.

## What's new in v2

- **Project stages.** Mark a saved project Quoted, Working, or Paid as the job moves along, and see the Projects page grouped by stage.
- **Client requests.** When a client asks for more after saying yes, choose to do it free or charge for it, and see what each choice does to your rate. If you charge, Counter writes the message to send.
- **Real hours when paid.** Enter what you received and the hours the job really took, and see what it really paid per hour after expenses.
- **Counter learns.** After 3 paid projects of the same type, Counter compares the hours you planned with the hours you worked and suggests hours for the next quote.
- **Your pricing so far** uses the agreed price plus any charges for Working projects, and the amount received and real hours for Paid ones.
- **Backup, restore, and spreadsheet.** Download a backup file and restore it in another browser or on another device, or download your projects as a spreadsheet (CSV).

Projects saved in v1 carry over unchanged.

## Data visualization

Each visual answers one question a student has while pricing a job.

| Visual | The question it answers | Why this form |
|---|---|---|
| Your work so far (screen 1) | Did I count everything? | A running total and one bar by type of work, updating as you type, so forgotten hours show up before you price. |
| Where your 11.5 hours go | How far does the offer go at my target? | One bar split where the offer, after expenses, stops covering your target rate, then the hours by task, so the work outside production is easy to see. |
| Your rate drops as hours grow | When does this job stop paying my target? | A line chart of pay per hour against hours, crossing the target line. Drag or use arrow keys to scrub any number of hours. |
| Ways to close the gap | What can I change? | Up to three cards, side by side on desktop, each with its option's work on one shared scale, so price and scope trade-offs compare at a glance. |
| Your pricing so far (waterfall) | Where did my money go across every job? | The bridge chart finance teams use in earnings reports, turned into rows on smaller screens: from target pay, each job's shortfall or gain, to what you kept. Every step adds up to the dollar. Working jobs use the agreed price plus any charges, and Paid jobs the amount received and the real hours. |
| Each project vs target | Which projects are underpriced? | A bullet chart: each job as a share of its own target, lowest first, so different targets compare on one scale. |
| Projects by stage | Which jobs pay my target? | A rate bar per project on one dollar scale from $0, with a mark at each project's target, so Working, Quoted, and Paid jobs compare at a glance. |
| The client asked for more | Should I do this free or charge for it? | Three bars on one scale, for now, free, and charge, so the cost of a free favor shows before you answer. |
| Your rate, request by request | What did each request do to my rate? | One bar per request, showing the rate it leaves you, so small free favors add up where you can see them. |
| Counter learns | How long do my jobs really take? | A stacked bar per paid project, with planned, took longer, and client added (not counted), so your own planning stays separate from what the client asked for later. |

![Counter's result screen on desktop: "This offer pays, after expenses, $15.65/hr" on a sunset gradient, then the estimate, the gap, the hours $180 covers at $25/hr, and the rate before expenses](docs/screenshot-result-desktop.png)

![The two result charts: "Where your 11.5 hours go", a bar split at "$180 covers up to here at $25/hr" into 7.2 hrs at your target and 4.3 hrs more than it covers, then the hours by task; and "Your rate drops as hours grow", a curve crossing the $25 target at 7.2 hours](docs/screenshot-charts.png)

![The Projects dashboard: "You kept 69% of your target pay" with a waterfall from $888 target pay to $610 kept, cards for 11.1 hours not covered, 0 of 3 projects at your target, and a biggest fix of +$195, then a bullet chart of each project against its target](docs/screenshot-dashboard.png)

![The Projects page grouped by stage. Working: Luigi's menu, agreed $270, pays $22.73/hr now, 1 hr free. Quoted: a logo at $345 whose offer pays $13.85/hr, and a poster at $260 whose offer pays $18.95/hr. Paid: Luna Café menu, $310 received, really paid $22.31/hr for 13 of 10 planned hrs. Every rate is a bar on one scale with a mark at the $25 target](docs/screenshot-projects-stages.png)

![The "The client asked for more" dialog for one more round of changes, 1.5 hrs: the rate now is $22.73/hr, doing it free gives $20.00/hr (−$2.73), and Charge $40, picked, gives $23.20/hr (+$0.47), all on one scale with the $25 target](docs/screenshot-request.png)

![A Paid project, Luna Café menu: "This project really paid, after expenses, $22.31/hr" for 13 hrs and $310, then "Your rate, request by request": planned $25.00, $22.73 after a free request, $23.20 after a $40 charged request, and $22.31 real](docs/screenshot-project-paid.png)

![Counter learns, from 3 paid menu projects: "Your own work ran about 10% over what you planned," a stacked bar per project with planned hours, the time it took longer, and hours the client added, then "So for this menu, plan 11 hrs, not 10."](docs/screenshot-learns.png)

## Rules every chart follows

- One visual language: the gradient means paid, or the answer, and stripes mean hours not covered.
- Every chart has a sentence that says what it shows, and the main ones state the takeaway.
- Values are labeled directly, not only in a legend.
- Color is never the only cue, so stripes still read in grayscale and for color blindness.
- Every chart has a screen reader summary, and the dashboard charts have a table view.

## Key design decisions

- Hours are grouped by type of work, so the work students forget (emails, revisions, file prep) is visible before they price.
- One visual language across every screen and chart, so nothing has to be learned twice.
- Every number adds up: the price shows its rounding, and the dashboard's waterfall reconciles to the dollar.
- Honest options: ways to close the gap never ask for less than the client offered, and the options and the dashboard compare rates to the target after expenses.

Every decision and the reason for it: [docs/DECISIONS.md](docs/DECISIONS.md).

## Designed for three real situations

**Ideal user:** a design student at a laptop with the client's email open, with time to think it through.
Change: a share link and Save image, so they can send the full breakdown straight to the client, plus a Projects dashboard that shows how their pricing is going across every job.

**Budget user:** an old laptop, no admin rights, spotty wifi.
Change: nothing to install and no account. Plain files load fast, and the fonts are stored with the site, so it doesn't wait on Google and still works on school networks that block it. Projects save in the browser, with no sign-in needed.

**Chaotic real-world user:** on a phone in a hallway between classes, 17 tabs open, no patience.
Change: the calculation autosaves, so closing the tab loses nothing. One-tap + and − buttons change the job's size (pages, posts, or seconds) and its rounds of changes without typing, and a bottom bar keeps the answer one tap away while scrolling.

<img src="docs/screenshot-result-phone.png" alt="Counter's result screen on a phone: the $15.65/hr after-expenses hero, one-tap steppers for pages and rounds, and the stats" width="390">

## What else it does

- A ready-to-send reply to the client, written from the numbers.
- A share link and Save image, to send the breakdown.
- Projects that save in the browser.
- A Projects dashboard with one suggested fix.
- Download a backup of your projects and restore it, with a reminder to back up.
- Download your projects as a spreadsheet (CSV) for Excel, Google Sheets, or Numbers.

## Accessibility

Built to WCAG AA: every text and control contrast passes, everything works with the keyboard only, screen readers hear a short summary of the result after each change, and with reduced motion on, nothing moves.

Lighthouse scores for v1, October 18, 2026, on the live site (from [docs/QA-launch.md](docs/QA-launch.md)):

| Page | Mode | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|---|
| Screen 1 | mobile | 100 | 100 | 100 | 100 |
| Screen 1 | desktop | 100 | 100 | 100 | 100 |
| Screen 2 (result) | mobile | 100 | 100 | 100 | 100 |
| Screen 2 (result) | desktop | 100 | 100 | 100 | 100 |
| Projects | mobile | 100 | 100 | 100 | 100 |
| Projects | desktop | 100 | 100 | 100 | 100 |

Nothing loses points: the favicon and the meta description are in.

## How it's built

Plain HTML, CSS, and JavaScript, with no build step and no frameworks. The fonts are stored in the repo.

368 unit tests (100 for the math, 11 for share links, 64 for projects, 32 for saving, 36 for backups, 76 for stages and requests, 28 for Counter learns, 21 for the spreadsheet) run on every push. 25 browser test files run locally in Chromium and WebKit, at widths from 320 to 1440px.

v2 stores every new amount in whole cents. In a production fintech build, I'd also move the v1 math to cents and use TypeScript.

## Design process

- [docs/DESIGN.md](docs/DESIGN.md): the design system.
- [docs/DECISIONS.md](docs/DECISIONS.md): every decision and why.
- [docs/QA-launch.md](docs/QA-launch.md): the launch audit.

## Versions

- v1, October 2026: tag `v1-final`.
- v2, December 3, 2026: tag `v2.0.0`. [Release note](https://github.com/kaylatgg/counter/releases/tag/v2.0.0).
- v2.1, December 7, 2026: tag `v2.1.0`, a short note after They said yes and Mark as paid. [Release note](https://github.com/kaylatgg/counter/releases/tag/v2.1.0).

## Run it

Open `index.html` in a browser. There's no build step and nothing to install. The live site runs the same files from GitHub Pages.

## Tests

```
npm run test:unit   # all the unit tests (plain Node, no install needed)
npm test            # those, then the browser tests
```

The browser tests need Playwright and axe first:

```
npm install
npx playwright-core install chromium webkit
```

The full browser run takes about 40 minutes. To run some of it, see [tests/e2e/README.md](tests/e2e/README.md).

## Credits

Fonts, test tools, and AI help: [CREDITS.md](CREDITS.md).

## License

© 2026 Kayla Tang. All rights reserved. Fonts are under the SIL Open Font License (see [fonts/OFL.txt](fonts/OFL.txt)).
