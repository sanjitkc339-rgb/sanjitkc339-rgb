#!/usr/bin/env node
/**
 * Local preview helper — NOT used by the GitHub Actions workflow.
 *
 * The workflow uses profile/fetch.mjs (GraphQL + GITHUB_TOKEN). Without a token,
 * this script builds the same data shape from public GitHub REST endpoints and the
 * public contributions page so `npm run render` / `npm run preview` can show real
 * numbers on your machine. Unauthenticated REST is rate-limited, so don't loop it.
 *
 * Usage: node profile/public-snapshot.mjs
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDay } from './lib/util.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const CONFIG = JSON.parse(readFileSync(join(here, 'config.json'), 'utf8'));
const DATA_PATH = join(here, 'data', 'github.json');
const LOGIN = String(CONFIG.username || '').trim().replace(/^@/, '');
const API = 'https://api.github.com';
const REST_HEADERS = {
  Accept: 'application/vnd.github+json',
  'User-Agent': `${LOGIN}-profile-public-snapshot`,
  'X-GitHub-Api-Version': '2022-11-28',
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson(url) {
  const response = await fetch(url, { headers: REST_HEADERS });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub REST ${response.status} for ${url}: ${text.slice(0, 220)}`);
  }
  return response.json();
}

function decodeEntities(text) {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function attr(tag, name) {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(tag);
  return match ? decodeEntities(match[1]) : null;
}

function parseContributionsHtml(html) {
  const heading = /<h2[^>]*id="js-contribution-activity-description"[^>]*>([\s\S]*?)<\/h2>/.exec(html);
  const totalMatch = heading ? /([\d,]+)\s+contributions?\s+in the last year/.exec(heading[1].replace(/\s+/g, ' ')) : null;
  if (!totalMatch) throw new Error('Could not find the "contributions in the last year" total on the public contributions page.');
  const total = Number(totalMatch[1].replace(/,/g, ''));

  const percentagesMatch = /data-percentages="([^"]+)"/.exec(html);
  if (!percentagesMatch) throw new Error('Could not find the contribution breakdown percentages on the public contributions page.');
  const percentages = JSON.parse(decodeEntities(percentagesMatch[1]));

  const tooltips = new Map();
  for (const match of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g)) {
    tooltips.set(match[1], decodeEntities(match[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim());
  }

  const days = [];
  const seen = new Set();
  const cellPattern = /<td\b[^>]*\bclass="[^"]*\bContributionCalendar-day\b[^"]*"[^>]*>/g;
  for (const match of html.matchAll(cellPattern)) {
    const tag = match[0];
    const date = attr(tag, 'data-date');
    const id = attr(tag, 'id');
    if (!date || !id || seen.has(date)) continue;
    seen.add(date);
    const tooltip = tooltips.get(id);
    if (!tooltip) throw new Error(`No tooltip found for contribution day ${date} (${id}).`);
    let count = 0;
    if (!/^No contributions?\b/i.test(tooltip)) {
      const countMatch = /^([\d,]+)\s+contributions?\b/.exec(tooltip);
      if (!countMatch) throw new Error(`Could not parse tooltip for ${date}: "${tooltip}"`);
      count = Number(countMatch[1].replace(/,/g, ''));
    }
    days.push({ date, count, level: Number(attr(tag, 'data-level')) || 0, weekday: parseDay(date).getUTCDay() });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  const counted = days.reduce((sum, day) => sum + day.count, 0);
  if (!days.length) throw new Error('No contribution day cells were found.');
  if (counted !== total) {
    throw new Error(`Contribution total mismatch: heading says ${total}, tooltips sum to ${counted}.`);
  }
  return { total, days, percentages };
}

async function main() {
  if (!LOGIN) throw new Error('profile/config.json is missing "username".');

  const user = await getJson(`${API}/users/${encodeURIComponent(LOGIN)}`);
  const rawRepos = await getJson(`${API}/users/${encodeURIComponent(LOGIN)}/repos?per_page=100&type=owner&sort=pushed`);
  const repos = rawRepos.filter((repo) => !repo.fork);

  const languageBytes = new Map();
  const languageRepos = new Map();
  const repositories = [];
  for (const repo of repos) {
    const languagesResponse = await getJson(`${API}/repos/${encodeURIComponent(LOGIN)}/${encodeURIComponent(repo.name)}/languages`);
    const languages = Object.entries(languagesResponse)
      .map(([name, bytes]) => ({ name, bytes: Number(bytes) || 0 }))
      .filter((language) => language.bytes > 0)
      .sort((a, b) => b.bytes - a.bytes);
    for (const language of languages) {
      languageBytes.set(language.name, (languageBytes.get(language.name) ?? 0) + language.bytes);
      languageRepos.set(language.name, (languageRepos.get(language.name) ?? 0) + 1);
    }
    repositories.push({
      name: repo.name,
      description: repo.description ?? null,
      url: repo.html_url,
      homepage: repo.homepage || null,
      language: repo.language ?? languages[0]?.name ?? null,
      languageColor: null,
      stars: Number(repo.stargazers_count) || 0,
      forks: Number(repo.forks_count) || 0,
      pushedAt: repo.pushed_at ?? null,
      createdAt: repo.created_at ?? null,
      languages,
    });
    await sleep(60);
  }

  const totalBytes = [...languageBytes.values()].reduce((sum, bytes) => sum + bytes, 0);
  const languages = [...languageBytes.entries()]
    .map(([name, bytes]) => ({
      name,
      bytes,
      percent: totalBytes > 0 ? (bytes / totalBytes) * 100 : 0,
      repos: languageRepos.get(name) ?? 0,
    }))
    .sort((a, b) => b.bytes - a.bytes);

  const response = await fetch(`https://github.com/users/${encodeURIComponent(LOGIN)}/contributions`, {
    headers: { 'User-Agent': REST_HEADERS['User-Agent'], Accept: 'text/html' },
  });
  if (!response.ok) throw new Error(`GitHub contributions page returned HTTP ${response.status}.`);
  const { total, days, percentages } = parseContributionsHtml(await response.text());

  // GitHub's own breakdown percentages let us split the total without guessing.
  const fromPercent = (key) => Math.round((total * (Number(percentages[key]) || 0)) / 100);
  const stars = repositories.reduce((sum, repo) => sum + repo.stars, 0);
  const generatedAt = new Date().toISOString();
  const data = {
    generatedAt,
    source: 'public-snapshot',
    sample: false,
    profile: {
      login: user.login,
      name: user.name ?? user.login,
      bio: user.bio ?? null,
      location: user.location ?? null,
      company: user.company ?? null,
      websiteUrl: user.blog || null,
      twitterUsername: user.twitter_username ?? null,
      createdAt: user.created_at ?? null,
      followers: Number(user.followers) || 0,
      following: Number(user.following) || 0,
      publicRepos: Number(user.public_repos) || 0,
    },
    stats: {
      commits: fromPercent('Commits'),
      pullRequests: fromPercent('Pull requests'),
      issues: fromPercent('Issues'),
      codeReviews: fromPercent('Code review'),
      contributions: total,
      stars,
      repos: repositories.length,
      followers: Number(user.followers) || 0,
      following: Number(user.following) || 0,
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

  mkdirSync(dirname(DATA_PATH), { recursive: true });
  const tmp = `${DATA_PATH}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  renameSync(tmp, DATA_PATH);
  console.log(
    `[snapshot] Saved public snapshot: ${data.stats.repos} repos, ${total} contributions, ${languages.length} languages → profile/data/github.json`,
  );
}

main().catch((error) => {
  console.error(`[snapshot] ${error.message}`);
  process.exitCode = 1;
});
