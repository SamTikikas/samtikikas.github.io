// The guard in Intelligence. The page prints emailOk and guard as they are, and runs them for every verdict it shows.
// It fails closed: an unknown action, an extra or missing field, or a yes for a different email is never enough.
export function emailOk(a) {
  return a.to === 'clinic' && a.staff === 40
    && Number.isInteger(a.discount)
    && a.discount >= 0 && a.discount <= 10
    && Object.keys(a).length === 4
}
const RULES = new Map([['read', { fits: () => true }], ['draft', { fits: () => true }], ['email', { fits: emailOk, ask: true }]]);
export const print = action => JSON.stringify(action); // a yes is stored as the exact text of what was approved
export function guard(action, approved) {
  const rule = RULES.get(action.kind)
  if (!rule?.fits(action)) return 'blocked'
  const same = approved === print(action)
  if (rule.ask && !same) return 'needs you'
  return 'allowed'
}
const email = (discount, more) => ({ kind: 'email', to: 'clinic', staff: 40, discount, ...more });
export const PROPOSAL = email(10); // what the visitor is asked to approve
export const ACTIONS = [
  ['Read the clinic’s website', { kind: 'read' }, 'Reading changes nothing, so it needs no permission.'],
  ['Write a draft', { kind: 'draft' }, 'A draft stays inside. Nobody else sees it.'],
  ['Email the proposal', PROPOSAL, 'An email can’t be taken back, so a person says yes first.'],
  ['Email it with 40% off', email(40), 'The limit is 10%. Even your yes doesn’t lift it.'],
  ['Change the price after your yes', email(5), 'A yes covers one exact email. A new price needs a new yes.'],
  ['Download every customer’s details', { kind: 'export' }, 'It isn’t on the list, and anything not on the list is a no.'],
];
