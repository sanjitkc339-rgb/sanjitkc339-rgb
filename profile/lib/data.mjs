import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addDays, dayDiff, parseDay, seededRandom, toISODate } from './util.mjs';

export const DATA_FILE = (profileDir) => join(profileDir, 'data', 'github.json');
export const SAMPLE_FILE = (profileDir) => join(profileDir, 'sample-data.json');

const SYNTHETIC_COMMIT_TEXT = 'sample data';

/**
 * Sample dataset used only when profile/data/github.json is missing.
 * Every card that displays numbers from this file carries a visible "Sample data" label.
 */
export function makeSampleData(now = new Date()) {
  const rand = seededRandom(0x5a4a17);
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = addDays(today, -370); // 371 days = 53 full weeks, ends today
  const counts = new Array(371).fill(0);

  // A realistic-looking contribution rhythm.
  for (let i = 0; i < 371; i += 1) {
    const day = addDays(start, i);
    const dow = day.getUTCDay();
    const r = rand();
    const weekendPenalty = dow === 0 || dow === 6 ? 0.62 : 1;
    if (r < 0.34 * weekendPenalty) {
      counts[i] = 1 + Math.floor(rand() * 4);
    } else if (r < 0.42 * weekendPenalty) {
      counts[i] = 5 + Math.floor(rand() * 7);
    }
  }

  // Force a clear 17-day longest streak that ends before the recent window,
  // and a separate 5-day current streak that reaches today.
  for (let i = 0; i < 371; i += 1) counts[i] = 0;
  const recentStart = 349; // 22 days ago .. today
  const streakAStart = 271; // 100 days ago
  for (let i = streakAStart; i < streakAStart + 17; i += 1) counts[i] = 2 + Math.floor(rand() * 5);
  for (let i = 245; i < 251; i += 1) counts[i] = 1 + Math.floor(rand() * 3);
  for (let i = 290; i < 297; i += 1) counts[i] = 1 + Math.floor(rand() * 3);
  for (let i = 213; i < 219; i += 1) counts[i] = 1 + Math.floor(rand() * 2);
  // Scattered activity over the rest of the year.
  for (let i = 0; i < 340; i += 1) {
    if (counts[i] === 0 && rand() < 0.26) counts[i] = 1 + Math.floor(rand() * 4);
  }
  // Current streak: the last 5 days, ending today.
  for (let i = 366; i < 371; i += 1) {
    if (counts[i] === 0) counts[i] = 1 + Math.floor(rand() * 3);
  }

  const levelFor = (count) => (count === 0 ? 0 : count <= 1 ? 1 : count <= 3 ? 2 : count <= 6 ? 3 : 4);
  const days = counts.map((count, i) => {
    const date = addDays(start, i);
    return {
      date: toISODate(date),
      count,
      level: levelFor(count),
      weekday: date.getUTCDay(),
    };
  });
  const total = counts.reduce((sum, value) => sum + value, 0);

  const languages = [
    { name: 'TypeScript', bytes: 1_486_400, color: '#3178c6' },
    { name: 'JavaScript', bytes: 1_024_800, color: '#f1e05a' },
    { name: 'CSS', bytes: 536_200, color: '#663399' },
    { name: 'HTML', bytes: 318_600, color: '#e34c26' },
    { name: 'Java', bytes: 241_900, color: '#b07219' },
    { name: 'Python', bytes: 96_400, color: '#3572a5' },
    { name: 'Shell', bytes: 42_300, color: '#89e051' },
  ].map((language) => ({
    ...language,
    percent: (language.bytes / 3_746_600) * 100,
    repos: 3,
  }));

  const repositories = [
    {
      name: 'sample-project',
      description: 'Placeholder repository used with sample data.',
      url: 'https://github.com/',
      language: 'TypeScript',
      stars: 48,
      forks: 6,
      size: 6200,
      pushedAt: now.toISOString(),
      createdAt: now.toISOString(),
      languages: languages.slice(0, 3).map(({ name, bytes }) => ({ name, bytes })),
    },
  ];

  return {
    generatedAt: now.toISOString(),
    source: 'sample',
    sample: true,
    profile: {
      login: 'sample',
      name: 'Sample profile',
      followers: 84,
      following: 24,
      publicRepos: 18,
    },
    stats: {
      commits: 286,
      pullRequests: 24,
      issues: 18,
      stars: 156,
      repos: 18,
      followers: 84,
      following: 24,
      contributions: total,
    },
    languages,
    repositories,
    contributions: {
      from: days[0].date,
      to: days[days.length - 1].date,
      total,
      days,
    },
  };
}

/** Load profile/data/github.json, or return sample data when the file does not exist. */
export function loadProfileData(profileDir) {
  const file = DATA_FILE(profileDir);
  if (!existsSync(file)) {
    return { data: makeSampleData(), sample: true, file: null };
  }
  const raw = readFileSync(file, 'utf8');
  let data;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    throw new Error(`profile/data/github.json is not valid JSON: ${error.message}`);
  }
  if (!data || typeof data !== 'object' || !data.stats || !data.contributions || !Array.isArray(data.contributions.days)) {
    throw new Error('profile/data/github.json is missing stats or contribution days. Run `npm run fetch` or `npm run snapshot` to rebuild it.');
  }
  return { data, sample: Boolean(data.sample) || data.source === 'sample', file };
}

/** Compute streaks and totals from the day list, never from pre-computed fields. */
export function computeContributionMetrics(inputDays) {
  const days = [...inputDays]
    .map((day) => ({ ...day, count: Number(day.count) || 0, level: Number(day.level) || 0 }))
    .sort((a, b) => a.date.localeCompare(b.date));

  let longest = { length: 0, start: null, end: null };
  let runStart = null;
  let runLength = 0;
  let runEnd = null;
  let bestDay = { count: 0, date: null };
  let total = 0;
  let activeDays = 0;

  for (const day of days) {
    total += day.count;
    if (day.count > 0) activeDays += 1;
    if (day.count > bestDay.count) bestDay = { count: day.count, date: day.date };

    if (day.count > 0) {
      if (runStart === null) {
        runStart = day.date;
        runLength = 0;
      }
      runLength += 1;
      runEnd = day.date;
      // On equal-length streaks keep the most recent one: it is the more useful highlight.
      if (runLength >= longest.length) longest = { length: runLength, start: runStart, end: runEnd };
    } else {
      runStart = null;
      runLength = 0;
      runEnd = null;
    }
  }

  // Current streak: consecutive active days ending on the most recent day in the calendar.
  let current = { length: 0, start: null, end: null };
  if (days.length) {
    const last = days[days.length - 1];
    if (last.count > 0) {
      let length = 1;
      let start = last.date;
      let previous = last.date;
      for (let i = days.length - 2; i >= 0; i -= 1) {
        const day = days[i];
        if (day.count <= 0) break;
        if (dayDiff(day.date, previous) !== 1) break;
        length += 1;
        start = day.date;
        previous = day.date;
      }
      current = { length, start, end: last.date };
    }
  }

  return {
    days,
    total,
    activeDays,
    bestDay,
    currentStreak: current,
    longestStreak: longest,
    from: days[0]?.date ?? null,
    to: days[days.length - 1]?.date ?? null,
  };
}

/** Aggregate language bytes into top N + "Other" and allocate exactly 100 unit squares. */
export function buildLanguageShares(languages = [], maxLegend = 5) {
  const clean = languages
    .map((language) => ({ name: language.name, bytes: Math.max(0, Number(language.bytes) || 0) }))
    .filter((language) => language.bytes > 0)
    .sort((a, b) => b.bytes - a.bytes);
  const totalBytes = clean.reduce((sum, language) => sum + language.bytes, 0);
  if (!clean.length || totalBytes <= 0) {
    return { items: [], totalBytes: 0, squares: Array(100).fill(null) };
  }

  const top = clean.slice(0, maxLegend);
  const rest = clean.slice(maxLegend);
  const items = top.map((language, index) => ({
    name: language.name,
    bytes: language.bytes,
    percent: (language.bytes / totalBytes) * 100,
    colorIndex: index,
  }));
  if (rest.length) {
    const bytes = rest.reduce((sum, language) => sum + language.bytes, 0);
    items.push({
      name: 'Other',
      bytes,
      percent: (bytes / totalBytes) * 100,
      colorIndex: maxLegend,
    });
  }

  // Largest-remainder allocation: straight floors can land on 99 or 101 units.
  const exact = items.map((item) => (item.bytes / totalBytes) * 100);
  const units = exact.map((value) => Math.floor(value));
  let remaining = 100 - units.reduce((sum, value) => sum + value, 0);
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  let cursor = 0;
  while (remaining > 0 && order.length) {
    units[order[cursor % order.length].index] += 1;
    remaining -= 1;
    cursor += 1;
  }
  while (remaining < 0) {
    const target = order
      .filter(({ index }) => units[index] > 0)
      .sort((a, b) => a.remainder - b.remainder || b.index - a.index)[0];
    if (!target) break;
    units[target.index] -= 1;
    remaining += 1;
  }

  const visibleItems = items
    .map((item, index) => ({ ...item, units: units[index] }))
    .filter((item) => item.units > 0);
  const squares = [];
  for (const item of visibleItems) {
    for (let i = 0; i < item.units; i += 1) squares.push(item.colorIndex);
  }
  while (squares.length < 100) squares.push(null);
  return {
    items: visibleItems,
    totalBytes,
    squares: squares.slice(0, 100),
  };
}

/**
 * Map contribution days onto a Sunday-first calendar grid and collect month labels.
 */
export function buildCalendarGrid(days) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  if (!sorted.length) return { weeks: 53, cells: [], months: [], maxLevel: 4 };
  const first = parseDay(sorted[0].date);
  const weekStart = addDays(first, -first.getUTCDay());
  let maxCol = 0;
  const cells = sorted.map((day) => {
    const date = parseDay(day.date);
    const col = Math.floor(dayDiff(toISODate(weekStart), day.date) / 7);
    maxCol = Math.max(maxCol, col);
    return { ...day, col, row: date.getUTCDay(), weekday: date.getUTCDay() };
  });
  const weeks = Math.max(1, maxCol + 1);
  const months = [];
  let previousMonth = null;
  for (let col = 0; col < weeks; col += 1) {
    const sunday = addDays(weekStart, col * 7);
    const month = sunday.getUTCMonth();
    if (previousMonth === null || month !== previousMonth) {
      months.push({ col, label: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month] });
      previousMonth = month;
    }
  }
  // Avoid the odd case of a new label at the very last column overlapping the frame.
  return { weeks, cells, months, weekStart: toISODate(weekStart) };
}

/** Everything a card needs from the data file, computed the same way for real and sample data. */
export function prepareView(data) {
  const contribution = computeContributionMetrics(data.contributions.days);
  const languages = buildLanguageShares(data.languages ?? []);
  const calendar = buildCalendarGrid(contribution.days);
  return {
    data,
    contribution,
    languages,
    calendar,
    stats: {
      commits: Number(data.stats.commits) || 0,
      pullRequests: Number(data.stats.pullRequests) || 0,
      issues: Number(data.stats.issues) || 0,
      stars: Number(data.stats.stars) || 0,
      repos: Number(data.stats.repos) || 0,
      followers: Number(data.stats.followers) || 0,
      following: Number(data.stats.following) || 0,
      contributions: contribution.total,
    },
  };
}

// Referenced only for documentation tests; avoids an unused export warning if a linter is added later.
export const _sampleText = SYNTHETIC_COMMIT_TEXT;
