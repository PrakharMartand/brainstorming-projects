// Optional Cloudflare Worker that files archive-submission issues on behalf of
// visitors, so proposing a finding never leaves the site and needs no GitHub
// account. Deploy with Wrangler and set:
//   GITHUB_TOKEN    (secret) fine-grained token: this repo only, "Issues: read & write"
//   REPO            e.g. "PrakharMartand/brainstorming-projects"
//   ALLOWED_ORIGIN  e.g. "https://prakharmartand.github.io"
// Then set the repository variable MATHS_SUBMIT_ENDPOINT to the worker URL.

const KINDS = ['journalism', 'journal', 'preprint', 'research-blog', 'encyclopedia', 'news', 'paper-digest'];
const DOMAINS = ['llm-training', 'llm-inference', 'optimization', 'probability', 'information-theory', 'linear-algebra', 'reinforcement-learning', 'games', 'finance', 'complexity'];
const RATE = new Map(); // best-effort per-isolate limiter: 5 submissions / 10 min / IP

function cors(env) {
  return {
    'access-control-allow-origin': env.ALLOWED_ORIGIN,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    vary: 'origin',
  };
}

const json = (body, status, env) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...cors(env) } });

function validate(p) {
  const s = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
  if (!p || typeof p !== 'object') return 'payload must be an object';
  if (!/^[a-z0-9][a-z0-9-]{3,39}$/.test(p.id ?? '')) return 'bad id';
  if (!s(p.title, 300) || !s(p.summary, 1200) || !s(p.source, 80)) return 'missing text fields';
  try {
    if (new URL(p.url).protocol !== 'https:') return 'url must be https';
  } catch {
    return 'bad url';
  }
  if (!KINDS.includes(p.sourceKind)) return 'bad sourceKind';
  if (!Array.isArray(p.domains) || !p.domains.some((d) => DOMAINS.includes(d))) return 'bad domains';
  return null;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(env) });
    if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405, env);
    if (request.headers.get('origin') !== env.ALLOWED_ORIGIN) return json({ error: 'forbidden origin' }, 403, env);

    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
    const now = Date.now();
    const recent = (RATE.get(ip) ?? []).filter((t) => now - t < 600_000);
    if (recent.length >= 5) return json({ error: 'too many submissions, try later' }, 429, env);
    RATE.set(ip, [...recent, now]);

    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ error: 'invalid json' }, 400, env);
    }
    const problem = validate(payload);
    if (problem) return json({ error: problem }, 422, env);

    const clean = {
      id: payload.id, title: payload.title, summary: payload.summary, url: payload.url, source: payload.source,
      sourceKind: payload.sourceKind, authors: (payload.authors ?? []).slice(0, 12), published: payload.published,
      domains: payload.domains.filter((d) => DOMAINS.includes(d)), tags: (payload.tags ?? []).slice(0, 8),
    };
    const body = [
      '### Finding payload', '', '```json', JSON.stringify(clean, null, 2), '```', '',
      '### Tracking marker', '', `mr-id:${clean.id}`, '',
      '_Filed by the Maths Rediscovered site on behalf of a reader._',
    ].join('\n');

    const gh = await fetch(`https://api.github.com/repos/${env.REPO}/issues`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
        accept: 'application/vnd.github+json',
        'user-agent': 'maths-rediscovered-submit',
      },
      body: JSON.stringify({ title: `[Archive] ${clean.title}`.slice(0, 250), body, labels: ['archive-submission'] }),
    });
    if (!gh.ok) return json({ error: `github error ${gh.status}` }, 502, env);
    const issue = await gh.json();
    return json({ issue: issue.number, url: issue.html_url }, 201, env);
  },
};
