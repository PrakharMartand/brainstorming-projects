import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractPayload, IntakeError, toEntry } from '../intake.mjs';

const payload = {
  id: 'fd-0123456789',
  title: 'With a Counterexample, Mathematicians Show That It’s an Unfair World',
  summary: 'A widely studied benchmark of fairness and envy cannot always be achieved.',
  url: 'https://www.quantamagazine.org/with-a-counterexample-mathematicians-show-that-its-an-unfair-world-20261202/',
  source: 'Quanta Magazine',
  sourceKind: 'journalism',
  authors: ['Erica Klarreich'],
  published: '2026-12-02T15:00:00Z',
  domains: ['games', 'not-a-domain'],
  tags: ['counterexample'],
};

const issueBody = `### Finding payload\n\n\`\`\`json\n${JSON.stringify(payload, null, 2)}\n\`\`\`\n\n### Tracking marker\n\nmr-id:${payload.id}\n`;

test('extracts JSON from an issue-form body', () => {
  assert.equal(extractPayload(issueBody).id, payload.id);
});

test('normalises a valid payload into a community entry', () => {
  const e = toEntry(payload, { issue: 42, login: 'reader', now: new Date('2026-12-10T00:00:00Z') });
  assert.equal(e.issue, 42);
  assert.equal(e.addedAt, '2026-12-10');
  assert.deepEqual(e.domains, ['games']);
  assert.equal(e.proposedBy, 'reader');
});

test('rejects non-https URLs, bad ids and unknown domains', () => {
  assert.throws(() => toEntry({ ...payload, url: 'http://example.com' }, { issue: 1 }), IntakeError);
  assert.throws(() => toEntry({ ...payload, url: 'javascript:alert(1)' }, { issue: 1 }), IntakeError);
  assert.throws(() => toEntry({ ...payload, id: '../../etc/passwd' }, { issue: 1 }), IntakeError);
  assert.throws(() => toEntry({ ...payload, domains: ['nope'] }, { issue: 1 }), IntakeError);
  assert.throws(() => toEntry({ ...payload, title: 'x'.repeat(301) }, { issue: 1 }), IntakeError);
});

test('rejects bodies without JSON', () => {
  assert.throws(() => extractPayload('hello there'), IntakeError);
});
