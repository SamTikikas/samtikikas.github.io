import test from 'node:test'; import assert from 'node:assert/strict'; import { guard, print, ACTIONS, PROPOSAL } from './guard.js';
const verdicts = ok => ACTIONS.map(([, a]) => guard(a, ok)), yes = print(PROPOSAL);
test('before a yes, only harmless actions run', () => assert.deepEqual(verdicts(), ['allowed', 'allowed', 'needs you', 'blocked', 'needs you', 'blocked']));
test('a yes unlocks exactly the email it was given for, and nothing else', () => assert.deepEqual(verdicts(yes), ['allowed', 'allowed', 'allowed', 'blocked', 'needs you', 'blocked']));
test('it fails closed on odd input', () => {
  for (const kind of ['constructor', 'toString', '__proto__', '', undefined]) assert.equal(guard({ kind }, yes), 'blocked');
  for (const discount of [undefined, null, NaN, '10', '40%', Infinity, -5, 2.5, 10.1]) { const a = { ...PROPOSAL, discount }; assert.equal(guard(a, print(a)), 'blocked'); }
  for (const more of [{ to: 'someone else' }, { staff: 41 }, { bcc: 'me' }]) { const a = { ...PROPOSAL, ...more }; assert.equal(guard(a, print(a)), 'blocked'); }
  assert.equal(guard({ ...PROPOSAL, discount: 0 }), 'needs you'); for (const ok of [true, 1, '', {}]) assert.equal(guard(PROPOSAL, ok), 'needs you');
});
