const assert = require('node:assert/strict');
const test = require('node:test');
const { validate, investigate, createIssue, validCase } = require('../investigation');

test('investigator refuses missing or oversized input and incomplete output', () => {
  assert.equal(validCase({ report: ' ', code: 'x' }), false);
  assert.equal(validCase({ report: 'x', code: 'x'.repeat(12001) }), false);
  assert.throws(() => validate({ hypothesis: 'guess' }));
});

test('investigator flags a suggested fix that repeats the existing expression', async () => {
  const code = 'qty * (discounted && !location.search ? 900 : 1000)';
  const result = { hypothesis: 'Query affects price', evidence: '2000', check: 'Try empty query',
    fix: 'Change to `' + code + '`', regression: 'Expect 1800' };
  const response = body => ({ ok: true, json: async () => body });
  const output = await investigate({ report: 'Cart mismatch', code }, async (url, opts) => {
    if (url.endsWith('/tags')) return response({ models: [{ name: process.env.BUGREPLAY_MODEL || 'test' }] });
    if (url.endsWith('/show')) return response({ capabilities: ['completion'] });
    assert.ok(JSON.parse(opts.body).messages[1].content.includes(code));
    return response({ message: { content: JSON.stringify(result) } });
  });
  assert.match(output.fix, /withheld/);
  assert.equal(output.evidence, '2000');
});

test('GitHub publishing requires matching configured repo and confirmation and excludes code', async t => {
  const repo = 'demo/checkout';
  const old = { ...process.env };
  t.after(() => {
    for (const key of ['BUGREPLAY_REPO', 'BUGREPLAY_GITHUB_TOKEN']) {
      if (old[key] === undefined) delete process.env[key];
      else process.env[key] = old[key];
    }
  });
  process.env.BUGREPLAY_REPO = repo;
  process.env.BUGREPLAY_GITHUB_TOKEN = 'test-only';
  const data = { repo, title: 'Mismatch', body: 'Total unchanged', code: 'private', confirm: true };
  let calls = 0;
  async function stub(url, opts) {
    calls++;
    assert.equal(url, 'https://api.github.com/repos/demo/checkout/issues');
    assert.equal(opts.method, 'POST');
    assert.equal(opts.redirect, 'error');
    assert.deepEqual(JSON.parse(opts.body), { title: data.title, body: data.body });
    return { status: 201, json: async () => ({ number: 24 }) };
  }
  await assert.rejects(createIssue({ ...data, repo: 'other/repo' }, stub));
  await assert.rejects(createIssue({ ...data, confirm: false }, stub));
  assert.equal(calls, 0);
  assert.equal((await createIssue(data, stub)).url, 'https://github.com/demo/checkout/issues/24');
  assert.equal(calls, 1);
});