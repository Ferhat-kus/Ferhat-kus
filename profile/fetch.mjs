import fs from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const config = JSON.parse(await fs.readFile(path.join(root, 'profile/config.json'), 'utf8'));
const username = config.username;
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;

const outDir = path.join(root, 'profile/data');
await fs.mkdir(outDir, { recursive: true });
const outFile = path.join(outDir, 'github.json');

if (!token) {
  console.log('No GITHUB_TOKEN found. Skipping fetch and keeping existing/sample data.');
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    name
    login
    followers { totalCount }
    following { totalCount }
    repositories(privacy: PUBLIC, isFork: false, ownerAffiliations: OWNER, first: 100) {
      totalCount
      nodes {
        name
        stargazerCount
        forkCount
        primaryLanguage { name color }
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name color } }
        }
      }
    }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            color
            weekday
          }
        }
      }
      totalCommitContributions
      restrictedContributionsCount
    }
  }
}
`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    'Authorization': `bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'profile-card-generator'
  },
  body: JSON.stringify({ query, variables: { login: username } })
});

if (!res.ok) {
  const txt = await res.text();
  console.error('GitHub API error', res.status, txt);
  process.exit(1);
}

const json = await res.json();
if (json.errors) {
  console.error('GraphQL errors:', JSON.stringify(json.errors, null, 2));
  process.exit(1);
}

const user = json.data.user;
const calendar = user.contributionsCollection.contributionCalendar;
const days = calendar.weeks.flatMap(w => w.contributionDays);

// compute streaks
let currentStreak = 0;
let longestStreak = 0;
let longestStart = null;
let longestEnd = null;
let tempStreak = 0;
let tempStart = null;
let prevDate = null;

const today = new Date().toISOString().slice(0, 10);
const sorted = [...days].sort((a,b)=>a.date.localeCompare(b.date));

// longest
for (const d of sorted) {
  if (d.contributionCount > 0) {
    if (tempStreak === 0) tempStart = d.date;
    tempStreak++;
    if (tempStreak > longestStreak) {
      longestStreak = tempStreak;
      longestStart = tempStart;
      longestEnd = d.date;
    }
  } else {
    tempStreak = 0;
    tempStart = null;
  }
}

// current streak (ending today or yesterday)
let cur = 0;
for (let i = sorted.length - 1; i >= 0; i--) {
  const d = sorted[i];
  // skip future? shouldn't happen
  if (d.date > today) continue;
  if (cur === 0) {
    // allow today to be zero if yesterday had contributions? common rule
    if (d.contributionCount === 0) {
      if (d.date === today) continue; // allow missing today
      else break;
    } else {
      cur = 1;
    }
  } else {
    // expect previous day
    const prev = new Date(sorted[i+1 - (sorted[i+1].date===today && sorted[i+1].contributionCount===0 ? 1:0)]?.date || d.date);
    // simpler: check consecutive by date diff
    const nextDay = new Date(sorted[i+1]?.date);
    const thisDay = new Date(d.date);
    const diff = Math.round((nextDay - thisDay) / 86400000);
    if (diff === 1 && d.contributionCount > 0) cur++;
    else break;
  }
}
// simpler current streak calc
{
  let s = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    const d = sorted[i];
    if (d.date > today) continue;
    if (d.contributionCount > 0) s++;
    else if (d.date === today) continue;
    else break;
  }
  // but need to handle gaps properly; recompute carefully
  let s2 = 0;
  let i = sorted.length - 1;
  // skip today if zero
  if (i >= 0 && sorted[i].date === today && sorted[i].contributionCount === 0) i--;
  while (i >= 0) {
    const d = sorted[i];
    if (d.contributionCount > 0) { s2++; i--; }
    else break;
  }
  currentStreak = s2;
}

// languages aggregate
const langMap = new Map();
let totalStars = 0;
for (const repo of user.repositories.nodes) {
  totalStars += repo.stargazerCount;
  for (const edge of repo.languages.edges) {
    const name = edge.node.name;
    const prev = langMap.get(name) || { name, color: edge.node.color || '#8b949e', size: 0 };
    prev.size += edge.size;
    langMap.set(name, prev);
  }
}
const languages = [...langMap.values()].sort((a,b)=>b.size-a.size).slice(0, 6);
const langTotal = languages.reduce((a,b)=>a+b.size,0) || 1;
const langPercent = languages.map(l => ({...l, percent: Math.round(l.size / langTotal * 100)}));
// fix rounding
let pctSum = langPercent.reduce((a,b)=>a+b.percent,0);
if (langPercent.length && pctSum !== 100) langPercent[0].percent += (100 - pctSum);

const output = {
  fetchedAt: new Date().toISOString(),
  username: user.login,
  name: user.name,
  followers: user.followers.totalCount,
  publicRepos: user.repositories.totalCount,
  totalStars,
  totalCommits: user.contributionsCollection.totalCommitContributions + user.contributionsCollection.restrictedContributionsCount,
  totalPRs: user.pullRequests.totalCount,
  totalIssues: user.issues.totalCount,
  totalContributions: calendar.totalContributions,
  currentStreak,
  longestStreak,
  longestStreakStart: longestStart,
  longestStreakEnd: longestEnd,
  languages: langPercent,
  contributionDays: days, // full year
  weeks: calendar.weeks
};

await fs.writeFile(outFile, JSON.stringify(output, null, 2));
console.log('Wrote', outFile);
console.log(`Stats: commits=${output.totalCommits} prs=${output.totalPRs} issues=${output.totalIssues} stars=${output.totalStars} repos=${output.publicRepos}`);
console.log(`Streak: current=${currentStreak} longest=${longestStreak} contributions=${output.totalContributions}`);
