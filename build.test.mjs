import test from 'node:test'; import assert from 'node:assert/strict'; import { draft, fixed, careful, check, hurt, TESTS, ASK_FIRST } from './build.js';
const failed = (f, t) => check(f, t).filter(r => !r.ok).map(r => r.name), all = [...TESTS, ASK_FIRST];
test('the first draft fails only the double tap', () => assert.deepEqual(failed(draft), ['Two quick taps cancel only one']));
test('the fix passes everything it was asked for', () => assert.deepEqual(failed(fixed), []));
test('asking first needs the third version', () => { assert.deepEqual(failed(fixed, all), [ASK_FIRST[0]]); assert.deepEqual(failed(careful, all), []); });
test('the first draft throws away a stranger\'s pizza, the fix does not', () => { assert.deepEqual(hurt(draft), ['Meera']); assert.deepEqual(hurt(fixed), []); });
