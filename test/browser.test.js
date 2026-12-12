const test = require('node:test');
const assert = require('node:assert/strict');
const { replay } = require('../replay');

test('reproduces the discount bug and verifies the patch', async () => {
  const steps = ['add', 'add', 'discount'];
  assert.equal(await replay(steps, true), 2000);
  assert.equal(await replay(steps, false), 1800);
});
