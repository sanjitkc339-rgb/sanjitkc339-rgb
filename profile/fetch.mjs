#!/usr/bin/env node
/**
 * Fetch Sanjit's public GitHub data with the GitHub GraphQL API and save it to
 * profile/data/github.json.
 *
 * Requires GITHUB_TOKEN (the workflow passes secrets.GITHUB_TOKEN automatically).
 * With no token, prints a friendly message and exits 0 without error, leaving any
 * existing data file untouched.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');
const CONFIG_PATH = join(here, 'config.json');
const DATA_PATH = join(here, 'data', 'github.json');
const API = 'https://api.github.com/graphql';

const PROFILE_QUERY = `
  query ProfileCards($login: String!, $cursor: String) {
    user(login: $login) {
      login
      name
      bio
      location
      company
      websiteUrl
      twitterUsername
      createdAt
      followers { totalCount }
      following { totalCount }
      repositories(
        first: 100
        after: $cursor
        ownerAffiliations: OWNER
        isFork: false
        privacy: PUBLIC
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes {
          name
          description
          url
          homepageUrl
          stargazerCount
          forkCount
          pushedAt
          createdAt
          primaryLanguage { name color }
          languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name color } }
          }
        }
      }
      contributionsCollection {
        restrictedContributionsCount
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalPullRequestReviewContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
              weekday
            }
          }
        }
      }
    }
  }
`;

const LEVELS = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

function plainLogin(value) {
  return String(value ?? '').trim().replace(/^@/, '');
}

function normalizeDays(calendar) {
  const seen = new Set();
  const days = [];
  for (const week of calendar.weeks ?? []) {
    for (const day of week.contributionDays ?? []) {
      if (!day?.date || seen.has(day.date)) continue;
      seen.add(day.date);
      days.push({
        date: day.date.slice(0, 10),
        count: Number(day.contributionCount) || 0,
        level: LEVELS[day.contributionLevel] ?? 0,
        weekday: Number.isInteger(day.weekday) ? day.weekday : null,
      });
    }
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  return days;
}

function buildData(user, generatedAt) {
  const repoNodes = user.repositories.nodes ?? [];
  const days = normalizeDays(user.contributionsCollection.contributionCalendar);
  const calendarTotal = Number(user.contributionsCollection.contributionCalendar.totalContributions) || 0;
  const countedTotal = days.reduce((sum, day) => sum + day.count, 0);
  if (calendarTotal !== countedTotal) {
    throw new Error(
      `Contribution calendar is inconsistent: totalContributions=${calendarTotal}, sum of daily counts=${countedTotal}. Refusing to write guessed numbers.`,
    );
  }

  const languageBytes = new Map();
  const languageRepos = new Map();
  const repositories = repoNodes.map((repo) => {
    const languages = (repo.languages?.edges ?? [])
      .map((edge) => ({ name: edge.node.name, color: edge.node.color ?? null, bytes: Number(edge.size) || 0 }))
      .filter((language) => language.bytes > 0)
      .sort((a, b) => b.bytes - a.bytes);
    for (const language of languages) {
      languageBytes.set(language.name, (languageBytes.get(language.name) ?? 0) + language.bytes);
      languageRepos.set(language.name, (languageRepos.get(language.name) ?? 0) + 1);
    }
    return {
      name: repo.name,
      description: repo.description ?? null,
      url: repo.url,
      homepage: repo.homepageUrl || null,
      language: repo.primaryLanguage?.name ?? languages[0]?.name ?? null,
      languageColor: repo.primaryLanguage?.color ?? null,
      stars: Number(repo.stargazerCount) || 0,
      forks: Number(repo.forkCount) || 0,
      pushedAt: repo.pushedAt ?? null,
      createdAt: repo.createdAt ?? null,
      languages,
    };
  });

  const totalBytes = [...languageBytes.values()].reduce((sum, bytes) => sum + bytes, 0);
  const languages = [...languageBytes.entries()]
    .map(([name, bytes]) => ({
      name,
      bytes,
      percent: totalBytes > 0 ? (bytes / totalBytes) * 100 : 0,
      repos: languageRepos.get(name) ?? 0,
    }))
    .sort((a, b) => b.bytes - a.bytes);

  const cc = user.contributionsCollection;
  const stars = repositories.reduce((sum, repo) => sum + repo.stars, 0);

  return {
    generatedAt,
    source: 'github-graphql',
    sample: false,
    profile: {
      login: user.login,
      name: user.name ?? user.login,
      bio: user.bio ?? null,
      location: user.location ?? null,
      company: user.company ?? null,
      websiteUrl: user.websiteUrl ?? null,
      twitterUsername: user.twitterUsername ?? null,
      createdAt: user.createdAt ?? null,
      followers: Number(user.followers?.totalCount) || 0,
      following: Number(user.following?.totalCount) || 0,
      publicRepos: Number(user.repositories.totalCount) || 0,
    },
    stats: {
      // Contribution counts cover the last 12 months; stars and repos are current public totals.
      commits: Number(cc.totalCommitContributions) || 0,
      pullRequests: Number(cc.totalPullRequestContributions) || 0,
      issues: Number(cc.totalIssueContributions) || 0,
      codeReviews: Number(cc.totalPullRequestReviewContributions) || 0,
      restrictedContributions: Number(cc.restrictedContributionsCount) || 0,
      contributions: calendarTotal,
      stars,
      repos: Number(user.repositories.totalCount) || 0,
      followers: Number(user.followers?.totalCount) || 0,
      following: Number(user.following?.totalCount) || 0,
    },
    languages,
    repositories,
    contributions: {
      from: days[0]?.date ?? null,
      to: days[days.length - 1]?.date ?? null,
      total: calendarTotal,
      days,
    },
  };
}

async function graphql(token, variables) {
  const response = await fetch(API, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'sanjitkc339-rgb-profile-cards',
    },
    body: JSON.stringify({ query: PROFILE_QUERY, variables }),
  });
  const text = await response.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error(`GitHub GraphQL returned HTTP ${response.status} with non-JSON body: ${text.slice(0, 200)}`);
  }
  if (!response.ok) {
    throw new Error(`GitHub GraphQL HTTP ${response.status}: ${payload.message ?? text.slice(0, 200)}`);
  }
  if (Array.isArray(payload.errors) && payload.errors.length) {
    throw new Error(`GitHub GraphQL error: ${payload.errors.map((error) => error.message).join('; ')}`);
  }
  if (!payload.data?.user) {
    throw new Error('GitHub GraphQL returned no user. Check the username in profile/config.json.');
  }
  return payload.data.user;
}

async function main() {
  const config = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));
  const login = plainLogin(config.username);
  const token = (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '').trim();
  if (!token) {
    console.log(
      '[fetch] No GITHUB_TOKEN found: skipping the GraphQL fetch. Any existing profile/data/github.json was kept.',
    );
    return;
  }
  if (!login) throw new Error('profile/config.json is missing "username".');

  let cursor = null;
  let user = null;
  let allNodes = [];
  let totalCount = 0;
  for (let page = 0; page < 10; page += 1) {
    const pageUser = await graphql(token, { login, cursor });
    if (!user) user = pageUser;
    const nodes = pageUser.repositories.nodes ?? [];
    allNodes = allNodes.concat(nodes);
    totalCount = Number(pageUser.repositories.totalCount) || totalCount;
    if (page === 0) {
      user = { ...pageUser, repositories: { ...pageUser.repositories, nodes: allNodes } };
    } else {
      user.repositories.nodes = allNodes;
    }
    cursor = pageUser.repositories.pageInfo?.endCursor ?? null;
    if (!pageUser.repositories.pageInfo?.hasNextPage || !cursor) break;
  }
  user.repositories.totalCount = totalCount;
  user.repositories.nodes = allNodes;

  const generatedAt = new Date().toISOString();
  const data = buildData(user, generatedAt);
  mkdirSync(dirname(DATA_PATH), { recursive: true });
  const tmp = `${DATA_PATH}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  renameSync(tmp, DATA_PATH);
  console.log(
    `[fetch] Saved ${data.profile.publicRepos} public repos, ${data.stats.contributions} contributions (last 12 months) and ${data.languages.length} languages to profile/data/github.json.`,
  );
}

main().catch((error) => {
  console.error(`[fetch] ${error.message}`);
  process.exitCode = 1;
});
