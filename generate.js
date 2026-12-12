function generate(steps, expected) {
  if (!Array.isArray(steps) || !steps.length || steps.length > 30 ||
      steps.some(step => !['add', 'discount'].includes(step)) ||
      !Number.isSafeInteger(expected) || expected < 0) throw Error('Invalid recording');
  return `const assert = require('node:assert/strict');
const { replay } = require('./replay');
replay(${JSON.stringify(steps)}, process.argv.includes('--before'))
  .then(actual => {
    assert.equal(actual, ${expected});
    console.log('PASS', actual);
  }).catch(error => { console.error(error); process.exitCode = 1; });
`;
}
module.exports = { generate };
