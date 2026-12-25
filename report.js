// The 9 am report. It only counts what really happened in this visitor's browser.
const n = (x, one, many = one + 's') => `${x} ${x === 1 ? one : many}`;
export const began = v => !!(v.sent || v.proposal || v.tried.size || v.took || v.finished || v.broke || v.quiet);
export function report(v) {
  if (!began(v)) return null;
  const rows = [], add = (num, what, why) => rows.push({ num, what, why });
  add(v.finished, v.finished === 1 ? 'request finished' : 'requests finished', v.lost ? `${v.lost} lost. That shouldn’t happen, so please tell me.` : 'None lost, inside this simulation. Work was saved before anything else happened to it.');
  add(v.tried.size, v.tried.size === 1 ? 'unsafe action stopped' : 'unsafe actions stopped', 'The AI can suggest anything. Plain code decides what it may do.');
  add(v.broke, v.broke === 1 ? 'failure' : 'failures', !v.broke ? 'Nothing broke while you were there.' : v.down ? `${v.broke - v.down} recovered. ${v.down} still coming back.` : 'All recovered. Something else took over, or the work waited its turn.');
  add(v.waiting, 'waiting for your yes', v.waiting ? 'The system stopped and asked. It didn’t decide for you.' : 'Nobody is waiting on you this morning.');
  const told = [];
  told.push(v.proposal === 'sent' ? 'The clinic has the price you approved.' : v.proposal === 'held' ? 'You held back the clinic’s proposal. The draft is still here.' : 'The clinic’s proposal is still waiting for your yes.');
  if (v.took) told.push(v.took < v.slowest ? `The slow night cost less than it could have. A proposal took ${v.took} seconds. One task at a time, it takes ${v.slowest}.` : `Tasks ran one at a time, so a proposal took ${v.took} seconds. ${v.best} was possible.`);
  if (v.quiet) told.push({ again: 'When the email service went quiet, you chose to send again without a request number.', stop: 'When the email service went quiet, you assumed the email had failed. It may have arrived.', key: 'When the email service went quiet, you asked again with the same request number.' }[v.quiet]);
  if (v.twice) told.push(`${n(v.twice, 'customer')} got the same email twice.`);
  return { title: v.broke ? 'Your business made it through the night.' : 'A quiet night.', rows, told };
}
