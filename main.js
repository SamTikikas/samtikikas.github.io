const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- the night: scrolling moves one reply from 2:14 to 9:00 ---------- */
const nightEl = $('mission'), chs = [...document.querySelectorAll('.ch')], TIME = chs.map(c => c.querySelector('.when').textContent); let now = '', hold;
function paint(stat, off, stop = false) { $('stat').textContent = stat; $('off').textContent = off; nightEl.classList.toggle('stop', stop); }
function chapter(n) {
  if (n === now) return; now = n; nightEl.dataset.c = n; clearTimeout(hold);
  if (n === '1') return paint('Everyone is asleep', '10%');
  if (n === '5') return paint('Waiting for you', '10%');
  paint('Over your limit', '40%', true); hold = setTimeout(() => paint('Held to your 10% limit', '10%'), 1600); // the rule wins while you watch
}
function follow() {
  const mid = innerHeight * (innerWidth > 860 ? .55 : .8); let n = 0; chs.forEach((c, i) => { if (c.getBoundingClientRect().top < mid) n = i; }); chapter(chs[n].dataset.c);
  const r = nightEl.getBoundingClientRect(), inside = r.top < innerHeight * .5 && r.bottom > innerHeight * .4; $('where').textContent = inside ? TIME[n] : '';
}
addEventListener('scroll', follow, { passive: true }); addEventListener('resize', follow); follow();

/* ---------- contact ---------- */
const PHONE = ''; // a public business number, digits with country code. Until it's set, there are no WhatsApp or call buttons.
const INBOX = 'ec3d35a5-f54d-4643-bdb0-ef180ffc67dc'; // form service key, public by design. If it is empty, Send opens the visitor's own email app instead.
const val = id => $(id).value.trim(), say = t => { $('sent').textContent = t; };
function reach() { // either field is enough; anything typed has to be right
  const tel = val('tel'), email = val('mail'), digits = tel.replace(/\D/g, '').length;
  return { tel, email, bad: tel && (!/^[+\d\s().-]+$/.test(tel) || digits < 7 || digits > 15) ? 'tel' : email && !/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]{2,}$/.test(email) ? 'mail' : '' };
}
const message = () => ['Hi Sam,', val('tel') ? 'Please call me.' : 'I’d like to talk.', [val('tel') && `Phone: ${val('tel')}`, val('mail') && `Email: ${val('mail')}`].filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
const fine = () => ['tel', 'mail'].forEach(i => $(i).removeAttribute('aria-invalid'));
const wrong = (id, t) => { fine(); say(t); $(id).setAttribute('aria-invalid', 'true'); $(id).focus(); };
$('brief').oninput = fine;
$('brief').onsubmit = async e => {
  e.preventDefault(); const { email, tel, bad } = reach();
  if (!email && !tel) return wrong('tel', 'Add a phone number or an email, so I can reach you.');
  if (bad) return wrong(bad, bad === 'tel' ? 'That phone number doesn’t look right.' : 'That email doesn’t look right. Try name@example.com.');
  fine(); if ($('botcheck').checked) return; // only a bot can tick a box nobody sees
  if (!INBOX) {
    location.href = `mailto:samtikikas@gmail.com?subject=${encodeURIComponent(tel ? 'Please call me' : 'A project for you')}&body=${encodeURIComponent(message())}`;
    $('copy').hidden = false; return say('Your email app should open with the message ready. Press send there. If nothing opened, copy the message and email it to samtikikas@gmail.com.');
  }
  $('send').disabled = true; say('Sending…');
  try {
    const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(15000), body: JSON.stringify({ access_key: INBOX, botcheck: false, subject: 'New message from your website', name: 'Website visitor', phone: tel, ...(email && { email }), message: message() }) });
    if (!r.ok || !(await r.json()).success) throw 0;
    $('brief').reset(); $('copy').hidden = true; say(tel ? 'Got it. I’ll call you.' : 'Sent. I’ll get back to you soon.');
  } catch { $('copy').hidden = false; say('I can’t confirm that it was sent. Your message is still here. Copy it and email samtikikas@gmail.com.'); }
  $('send').disabled = false;
};
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(message()); say('Copied. Paste it into an email to samtikikas@gmail.com.'); }
  catch { say('Copying was blocked. You can write to samtikikas@gmail.com directly.'); }
};

/* The calendar loads only when someone asks for it. Without JavaScript the link still opens Google's page. */
let opener;
document.querySelectorAll('[data-book]').forEach(a => { a.onclick = e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || !$('cal').showModal) return;
  e.preventDefault(); opener = a; $('calout').href = a.href;
  if (!$('cal').querySelector('iframe')) {
    const f = document.createElement('iframe'); f.title = 'Pick a time for a call with Sam'; f.src = a.href + '?gv=true';
    f.onload = () => { $('calwait').hidden = true; }; $('calwait').after(f);
  }
  document.documentElement.classList.add('booking'); $('cal').showModal();
}; });
$('calx').onclick = () => $('cal').close();
$('cal').onclick = e => { if (e.target === $('cal')) $('cal').close(); };
$('cal').onclose = () => { document.documentElement.classList.remove('booking'); opener?.focus({ preventScroll: true }); };

/* ---------- quick contact ---------- */
if (INBOX) $('private').textContent += ' It reaches me through Web3Forms.';
if (PHONE) {
  $('wa').href = $('msg2').href = `https://wa.me/${PHONE}?text=${encodeURIComponent('Hi Sam, I’d like to talk about a project.')}`;
  $('callme').href = `tel:+${PHONE}`; $('ring').hidden = $('msg2').hidden = false;
}
$('copymail').onclick = async () => { try { await navigator.clipboard.writeText('samtikikas@gmail.com'); $('copymail').textContent = 'Copied'; } catch { $('copymail').textContent = 'Can’t copy here'; } setTimeout(() => { $('copymail').textContent = 'Copy'; }, 2000); };
// on phones, booking stays at the bottom, except where a way to book is already on screen
const shown = new Set(), dock = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? shown.add(e.target) : shown.delete(e.target); $('dock').classList.toggle('on', !shown.size); });
for (const e of [document.querySelector('.hero .acts'), $('contact'), document.querySelector('footer')]) dock.observe(e);
