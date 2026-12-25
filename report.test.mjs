import test from 'node:test'; import assert from 'node:assert/strict'; import { report } from './report.js';
const base = () => ({ sent: false, proposal: null, tried: new Set(), took: 0, slowest: 16, best: 11, finished: 0, lost: 0, broke: 0, down: 0, waiting: 0, quiet: null, twice: 0 });
test('someone who skipped the night gets no made-up results', () => assert.equal(report(base()), null));
test('the numbers are the visitor’s own', () => { const r = report({ ...base(), sent: true, tried: new Set(['a', 'b']), finished: 31, broke: 3, down: 1, waiting: 2, proposal: 'sent', took: 11, quiet: 'again', twice: 1 }); assert.deepEqual(r.rows.map(x => x.num), [31, 2, 3, 2]); assert.match(r.rows[2].why, /2 recovered\. 1 still/); assert.match(r.told.join(' '), /price you approved.*11 seconds.*16.*without a request number.*1 customer got/s); });
test('a lost request is never hidden', () => assert.match(report({ ...base(), finished: 5, lost: 1 }).rows[0].why, /1 lost/));
test('an unapproved proposal is reported as waiting', () => assert.match(report({ ...base(), sent: true }).told[0], /still waiting/));
