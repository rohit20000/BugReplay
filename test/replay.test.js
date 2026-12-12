const test = require('node:test');
const assert = require('node:assert/strict');
const { generate } = require('../generate');

test('rejects unknown events and unsafe expectations', () => {
  for (const steps of [[], ['navigate'], Array(31).fill('add')]) {
    assert.throws(() => generate(steps, 1800));
  }
  assert.throws(() => generate(['add'], 'process.exit()'));
});

test('exports an executable assertion', () => {
  const source = generate(['add', 'add', 'discount'], 1800);
  assert.match(source, /1800/);
  assert.match(source, /assert.equal/);
});
