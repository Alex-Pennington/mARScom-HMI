// A stand-in for the mARScom page, with the tags that mARScom-contracts#26, mARScom-web#60 and #61 ask for.
// Page Down and Page Up step through the screens. #<screen>/<language> opens one.
const F = [['F1', 'guide'], ['F2', 'compose'], ['F3', 'inbox'], ['F5', 'outbox'], ['F10', 'main'], ['F11', 'emcon']].map(([k, a]) => [`fkeys.${a}`, k]);
const LIST = [['read', 'Enter'], ['gotItQsl', 'k'], ['gotItReceipt', 'K'], ['doneProcessed', 'x'], ['export', 'e'], ['reply', 'r']].map(([a, k]) => [`msg-inbox.${a}`, k]);
const SCREENS = {
  main: { id: 'MAIN', keys: [['screens.MSG-INBOX', 'm'], ['screens.NET', 'z'], ['main.guide', '?']] },
  inbox: { id: 'MSG-INBOX', keys: LIST, off: true },
  selected: { id: 'MSG-INBOX', keys: LIST },
  compose: { id: 'COMPOSE', keys: [['compose.more', 'Alt+m'], ['chat.send', 'Ctrl+Enter'], ['chat.back', 'Escape']], field: true },
  question: { id: 'MSG-INBOX', keys: LIST, confirm: [['confirm.yes', 'y'], ['confirm.no', 'N']] },
  word: { id: 'KEYS', keys: LIST, confirm: [['confirm.yes', 'y'], ['confirm.no', 'N']], word: true },
};
const WORDS = { en: { read: 'Read', y: 'yes' }, ste: { read: 'Open the message', y: 'YES' } };

const make = (tag, attrs, ...inside) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) e.setAttribute(k, v);
  e.append(...inside); return e;
};
function draw() {
  const [name, lang] = (location.hash.slice(1) || 'main/en').split('/');
  const s = SCREENS[name], words = WORDS[lang ?? 'en'];
  const key = ([id, k], off) => make('button', { 'data-key-id': id, 'data-testid': `action-${k}`, 'aria-disabled': off ? 'true' : undefined }, `${k} ${words[id.split('.')[1]] ?? id.split('.')[1]}`);
  const frame = document.getElementById('frame');
  frame.setAttribute('data-screen-id', s.id);
  frame.replaceChildren(make('h1', {}, `${s.id} (${name})`), make('nav', {}, ...F.map((f) => key(f))));
  if (s.confirm) frame.append(make('div', { 'data-testid': 'confirm', tabindex: '-1' }, ...s.confirm.map((k) => key(k))));
  if (s.word) document.querySelector('[data-testid="confirm"]').prepend(make('div', { 'data-testid': 'confirm-typed', 'data-done': 'false' }, 'type ZEROIZE, then Enter'));
  if (s.field) frame.append(make('input', { id: 'text' }));
  frame.append(make('div', { 'data-testid': 'action-bar' }, ...s.keys.map((k) => key(k, s.off))));
  (document.getElementById('text') ?? document.querySelector('[data-testid="confirm"]') ?? document.body).focus();
}
addEventListener('hashchange', draw);
addEventListener('keydown', (e) => {
  const step = { PageDown: 1, PageUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  const [name, lang] = (location.hash.slice(1) || 'main/en').split('/'), all = Object.keys(SCREENS);
  location.hash = `${all[(all.indexOf(name) + step + all.length) % all.length]}/${lang ?? 'en'}`;
});
draw();
