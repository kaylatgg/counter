// Counter learns: pure functions, no page code. Works in the browser (as the
// global projectLearn) and in Node (through module.exports).
//
// After 3 paid projects of the same job type, Counter compares the hours you
// planned with the hours your own work really took. Hours the client added
// after saying yes (requests) don't count, since they aren't a planning
// mistake. Nothing here is saved: it's worked out from the saved Paid
// projects each time.

const learnStages = typeof projectTimeline !== "undefined" ? projectTimeline : require("./timeline.js");

// Fewer paid projects than this teach nothing.
const LEARN_MIN = 3;
// Only the newest ones count, so old habits fade out.
const LEARN_MAX = 5;
// Own hours outside these times planned are probably typing mistakes.
const RATIO_MIN = 0.5;
const RATIO_MAX = 2;
// Within 3% either way counts as matching the plan.
const MATCHED_PERCENT = 3;

function roundToHalf(hours) {
  return Math.round(hours * 2) / 2;
}

// The Paid projects that teach Counter about one job type, newest first, at
// most 5: [{ id, name, paidAt, planned, clientAdded, own, ratio }].
// clientAdded is every request's hours (free and charged), own is the real
// hours less those, and ratio is own over planned. Outliers (own at 0 or
// less, or a ratio under 0.5 or over 2) are left out. Custom projects never
// learn, since every one is different.
function learnedJobs(projects, jobKey) {
  if (!Array.isArray(projects) || typeof jobKey !== "string" || jobKey === "custom") return [];
  const jobs = [];
  projects.forEach(function (project) {
    if (!project || project.job !== jobKey) return;
    const timeline = learnStages.timelineOf(project);
    if (!timeline || timeline.stage !== "paid" || !(timeline.plannedHours > 0)) return;
    const planned = timeline.plannedHours;
    const clientAdded = learnStages.roundHours(timeline.requests.reduce(function (total, request) {
      return total + request.hours;
    }, 0));
    const own = learnStages.roundHours(timeline.actualHours - clientAdded);
    if (own <= 0) return;
    const ratio = own / planned;
    if (ratio < RATIO_MIN || ratio > RATIO_MAX) return;
    jobs.push({
      id: project.id, name: project.name, paidAt: timeline.paidAt,
      planned: planned, clientAdded: clientAdded, own: own, ratio: ratio,
    });
  });
  jobs.sort(function (a, b) { return Date.parse(b.paidAt) - Date.parse(a.paidAt); });
  return jobs.slice(0, LEARN_MAX);
}

// What the paid projects of one job type teach, or null with fewer than 3:
// { jobs, ratio, percent, direction, clientAddedAverage }. ratio is total own
// hours over total planned hours; percent is how far over (10) or under (-8)
// that is; direction is "over" or "under" from 3% either way, "matched"
// otherwise; clientAddedAverage is the client's hours per project, to 0.5.
function learning(projects, jobKey) {
  const jobs = learnedJobs(projects, jobKey);
  if (jobs.length < LEARN_MIN) return null;
  let planned = 0;
  let own = 0;
  let clientAdded = 0;
  jobs.forEach(function (job) {
    planned += job.planned;
    own += job.own;
    clientAdded += job.clientAdded;
  });
  const ratio = own / planned;
  const percent = Math.round((ratio - 1) * 100);
  let direction = "matched";
  if (percent >= MATCHED_PERCENT) direction = "over";
  else if (percent <= -MATCHED_PERCENT) direction = "under";
  return {
    jobs: jobs,
    ratio: ratio,
    // Never -0, so it can't read as "-0%".
    percent: percent === 0 ? 0 : percent,
    direction: direction,
    clientAddedAverage: roundToHalf(clientAdded / jobs.length),
  };
}

// The hours to plan for this job: plannedTotal times the learned ratio, to
// the nearest 0.5 hr and never below 0.5. Null when there's nothing learned,
// plannedTotal isn't above 0, the direction is "matched", or the suggestion
// is within 0.5 hr of plannedTotal (it says the same thing).
function suggestedHours(learned, plannedTotal) {
  if (!learned || !(typeof plannedTotal === "number" && plannedTotal > 0)) return null;
  if (learned.direction === "matched") return null;
  const hours = Math.max(0.5, roundToHalf(plannedTotal * learned.ratio));
  // A hair of tolerance, so float noise at exactly 0.5 apart still counts as apart.
  if (Math.abs(hours - plannedTotal) < 0.5 - 1e-9) return null;
  return hours;
}

const projectLearn = {
  LEARN_MIN,
  LEARN_MAX,
  learnedJobs,
  learning,
  suggestedHours,
};

if (typeof module !== "undefined") module.exports = projectLearn;
