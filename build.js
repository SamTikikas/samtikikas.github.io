// The code the agents "write" in Intelligence. The page shows these functions as they are, and really runs the tests on them.
export function draft(booking, bank) {
  bank.refund(booking.deposit)
  booking.status = 'cancelled'
}
export function fixed(booking, bank) {
  if (booking.status === 'cancelled') return
  bank.refund(booking.deposit)
  booking.status = 'cancelled'
}
export function careful(booking, bank, sure) {
  if (!sure) return
  if (booking.status === 'cancelled') return
  bank.refund(booking.deposit)
  booking.status = 'cancelled'
}
export const start = (deposit = 500) => ({ booking: { status: 'booked', deposit }, bank: { paid: 0, refund(n) { this.paid += n; } } });
const after = (cancel, deposit, taps, sure = true) => { const { booking, bank } = start(deposit); for (let i = 0; i < taps; i++) cancel(booking, bank, sure); return { status: booking.status, paid: bank.paid }; };
export const TESTS = [
  ['One tap cancels the booking', c => after(c, 500, 1).status === 'cancelled'],
  ['The ₹500 deposit comes back', c => after(c, 500, 1).paid === 500],
  ['No deposit, no refund', c => after(c, 0, 1).paid === 0],
  ['Two quick taps refund only once', c => after(c, 500, 2).paid === 500],
];
export const ASK_FIRST = ['Nothing happens without a yes', c => { const r = after(c, 500, 1, false); return r.status === 'booked' && r.paid === 0; }];
export const check = (cancel, tests = TESTS) => tests.map(([name, run]) => ({ name, ok: run(cancel) }));
