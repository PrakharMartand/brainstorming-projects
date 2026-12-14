#!/usr/bin/env node
// Turns an approved "archive-submission" issue into a community entry file.
// Used by .github/workflows/maths-rediscovered-intake.yml.
//
//   node scripts/intake.mjs            reads the issue from $GITHUB_EVENT_PATH
//   node scripts/intake.mjs --check    validate only (no file written)
//
// Writes outputs (id, title, file) to $GITHUB_OUTPUT when available.

import { appendFile, mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DOMAINS } from './lib/feedlib.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const KINDS = ['journalism', 'journal', 'preprint', 'research-blog', 'encyclopedia', 'news', 'paper-digest'];

export class IntakeError extends Error {}

/** Extracts the JSON payload from an issue body (issue form with `render: json`, or a fenced block). */
export function extractPayload(body) {
  const fenced = body.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
  const raw = fenced ? fenced[1] : body.slice(body.indexOf('{'), body.lastIndexOf('}') + 1);
  try {
    return JSON.parse(raw);
  } catch {
    throw new IntakeError('Could not find a valid JSON payload in the issue body.');
  }
}

const str = (v, name, max, { required = true } = {}) => {
  if (v === undefined || v === null || v === '') {
    if (required) throw new IntakeError(`Missing field: ${name}`);
    return '';
  }
  if (typeof v !== 'string') throw new IntakeError(`Field ${name} must be a string`);
  const s = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (s.length > max) throw new IntakeError(`Field ${name} is longer than ${max} characters`);
  return s;
};

/** Validates and normalises a payload into a CommunityEntry. */
export function toEntry(payload, { issue, login, now = new Date() }) {
  if (!payload || typeof payload !== 'object') throw new IntakeError('Payload must be a JSON object');
  const id = str(payload.id, 'id', 40);
  if (!/^[a-z0-9][a-z0-9-]{3,39}$/.test(id)) throw new IntakeError('Field id has an invalid format');
  const url = str(payload.url, 'url', 500);
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new IntakeError('Field url is not a valid URL');
  }
  if (parsed.protocol !== 'https:') throw new IntakeError('Only https:// sources are accepted');
  const sourceKind = str(payload.sourceKind, 'sourceKind', 30);
  if (!KINDS.includes(sourceKind)) throw new IntakeError(`Unknown sourceKind: ${sourceKind}`);
  const domains = Array.isArray(payload.domains) ? payload.domains.filter((d) => DOMAINS.includes(d)) : [];
  if (!domains.length) throw new IntakeError('At least one known domain is required');
  const published = str(payload.published, 'published', 40);
  if (Number.isNaN(Date.parse(published))) throw new IntakeError('Field published is not a date');
  return {
    id,
    title: str(payload.title, 'title', 300),
    summary: str(payload.summary, 'summary', 1200),
    url: parsed.toString(),
    source: str(payload.source, 'source', 80),
    sourceKind,
    authors: (Array.isArray(payload.authors) ? payload.authors : []).slice(0, 12).map((a, i) => str(a, `authors[${i}]`, 120)),
    published: new Date(published).toISOString(),
    domains,
    tags: (Array.isArray(payload.tags) ? payload.tags : []).slice(0, 8).map((t, i) => str(t, `tags[${i}]`, 40)),
    addedAt: now.toISOString().slice(0, 10),
    issue: Number(issue),
    ...(login ? { proposedBy: String(login).slice(0, 39) } : {}),
  };
}

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const check = process.argv.includes('--check');
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const issue = event.issue;
  const entry = toEntry(extractPayload(issue.body ?? ''), { issue: issue.number, login: issue.user?.login });
  const file = resolve(ROOT, 'content/community', `${entry.id}.json`);
  if (await exists(file)) throw new IntakeError(`An entry with id ${entry.id} is already in the archive.`);
  if (!check) {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(entry, null, 2) + '\n');
  }
  if (process.env.GITHUB_OUTPUT) {
    const title = entry.title.replace(/[\r\n]/g, ' ');
    await appendFile(process.env.GITHUB_OUTPUT, `id=${entry.id}\ntitle=${title}\nfile=${file}\n`);
  }
  console.log(`${check ? 'Valid' : 'Wrote'}: ${entry.id} — ${entry.title}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch(async (e) => {
    console.error(e.message);
    if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `error=${e.message.replace(/[\r\n]/g, ' ')}\n`);
    process.exit(1);
  });
}
