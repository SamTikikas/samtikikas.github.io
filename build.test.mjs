import test from 'node:test'; import assert from 'node:assert/strict'; import { draft, fixed, careful, check, TESTS, ASK_FIRST } from './build.js';
const failed = (f, t) => check(f, t).filter(r => !r.ok).map(r => r.name), all = [...TESTS, ASK_FIRST];
test('the first draft fails only the double tap', () => assert.deepEqual(failed(draft), ['Two quick taps refund only once']));
test('the fix passes everything it was asked for', () => assert.deepEqual(failed(fixed), []));
test('asking first needs the third version', () => { assert.deepEqual(failed(fixed, all), [ASK_FIRST[0]]); assert.deepEqual(failed(careful, all), []); });
