// The code the agents "write" in Intelligence. The page shows these functions as they are, and really runs the tests on them.
// The bug is a real JavaScript trap: indexOf gives -1 when nothing is found, and splice(-1, 1) removes the last item.
export function draft(order, kitchen) {
  const place = kitchen.indexOf(order)
  kitchen.splice(place, 1)
}
export function fixed(order, kitchen) {
  const place = kitchen.indexOf(order)
  if (place === -1) return
  kitchen.splice(place, 1)
}
export function careful(order, kitchen, sure) {
  if (!sure) return
  const place = kitchen.indexOf(order)
  if (place === -1) return
  kitchen.splice(place, 1)
}
export const start = () => ['Asha', 'You', 'Ravi', 'Meera'];
export const after = (cancel, taps, kitchen = start(), sure = true) => { for (let i = 0; i < taps; i++) cancel('You', kitchen, sure); return kitchen; };
export const hurt = cancel => { const left = after(cancel, 2); return start().filter(n => n !== 'You' && !left.includes(n)); }; // who loses a pizza when you tap twice
export const TESTS = [
  ['One tap cancels your pizza', c => !after(c, 1).includes('You')],
  ['Everyone else still gets theirs', c => after(c, 1).length === 3],
  ['It works when yours is the only one', c => after(c, 1, ['You']).length === 0],
  ['Two quick taps cancel only one', c => after(c, 2).length === 3],
];
export const ASK_FIRST = ['Nothing happens without a yes', c => after(c, 1, start(), false).length === 4];
export const check = (cancel, tests = TESTS) => tests.map(([name, run]) => ({ name, ok: run(cancel) }));
