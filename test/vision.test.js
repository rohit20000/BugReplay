const test = require('node:test');
const assert = require('node:assert/strict');
const { analyze, validateDraft, validRequest } = require('../vision');

const input = { expected: 'Price changes', images: ['/9j/AA=='] };
test('rejects malformed or excessive frame payloads and incomplete drafts', () => {
  for (const images of [[], Array(6).fill('/9j/AA=='), ['http://example.invalid'], ['abc']]) {
    assert.equal(validRequest({ ...input, images }), false);
  }
  assert.throws(() => validateDraft({ steps: ['x'] }));
  assert.throws(() => validateDraft({ title: 'x', steps: [], observed: 'y' }));
});

test('never submits frames to a model advertised as remote', async () => {
  const calls = [];
  await assert.rejects(analyze(input, async url => {
    calls.push(url);
    return { ok: true, json: async () => ({ models: [{ name: 'vision', remote_host: 'remote' }] }) };
  }), /No local vision model/);
  assert.deepEqual(calls, ['http://127.0.0.1:11434/api/tags']);
});

test('sends frames only to the local vision endpoint and returns validated text', async () => {
  const draft = { title: 'No change', steps: ['Total remains 100'], observed: '100' };
  const name = process.env.BUGREPLAY_MODEL || 'test-vision';
  const result = await analyze(input, async (url, options) => {
    const reply = value => ({ ok: true, json: async () => value });
    if (url.endsWith('/tags')) return reply({ models: [{ name }] });
    if (url.endsWith('/show')) return reply({ capabilities: ['vision'] });
    assert.equal(url, 'http://127.0.0.1:11434/api/chat');
    assert.equal(options.redirect, 'error');
    assert.deepEqual(JSON.parse(options.body).messages[1].images, input.images);
    return reply({ message: { content: JSON.stringify(draft) } });
  });
  assert.deepEqual(result, draft);
});