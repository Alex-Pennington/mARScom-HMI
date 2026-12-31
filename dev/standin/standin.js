// A stand-in for the mARScom page, with the hidden key list that mARScom-web#60 asks for.
// Page Down and Page Up step through the screens. #<screen>/<language> opens one.
const F = [['F1', 'guide'], ['F2', 'compose'], ['F3', 'inbox'], ['F5', 'outbox'], ['F10', 'main'], ['F11', 'emcon']];
// An entry of the list: name, key, whether it works now.
const fkeys = (...off) => F.map(([k, a]) => [`fkeys.${a}`, k, !off.includes(k)]);
const INBOX = [...[['read', 'Enter'], ['gotItQsl', 'k'], ['gotItReceipt', 'K'], ['doneProcessed', 'x'], ['export', 'e'], ['reply', 'r'], ['back', 'Escape']]
  .map(([a, k]) => [`msg-inbox.${a}`, k, true]), ['msg-list.down', 'ArrowDown', true], ['msg-list.up', 'ArrowUp', true]];
const answers = (yes, no) => [['confirm.yes', 'y', yes], ['confirm.no', 'n', no], ['confirm.cancel', 'Escape', true]];
const under = [...INBOX.filter(([, k]) => k !== 'Escape'), ...fkeys()].map(([id, k]) => [id, k, false]);
const SCREENS = {
  main: { id: 'MAIN', keys: [['screens.MSG-INBOX', 'm', true], ['screens.NET', 'z', true], ['radio-HELP-frame.guide', '?', true], ...fkeys('F10')] },
  inbox: { id: 'MSG-INBOX', keys: [...INBOX, ...fkeys('F3')] },
  compose: { id: 'COMPOSE', keys: [['compose.more', 'Alt+m', true], ['chat.send', 'Ctrl+Enter', true], ['frame.leave-field', 'Escape', true], ['fkeys.guide', 'F1', true]], field: true },
  question: { id: 'MSG-INBOX', keys: [...answers(true, true), ...under], confirm: true },
  word: { id: 'KEYS', keys: [...answers(false, false), ['confirm.enter', 'Enter', true], ...under.filter(([, k]) => k !== 'Enter')], confirm: true, word: true },
  empty: { id: 'MAIN', keys: [] },
};
const WORDS = { en: { read: 'Read', yes: 'yes' }, ste: { read: 'Open the message', yes: 'YES' } };

const make = (tag, attrs, ...inside) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) e.setAttribute(k, v);
  e.append(...inside); return e;
};
const list = make('div', { hidden: '', 'aria-hidden': 'true', 'data-testid': 'key-list' });
document.body.append(list);
function draw() {
  const [name, lang] = (location.hash.slice(1) || 'main/en').split('/');
  const s = SCREENS[name], words = WORDS[lang ?? 'en'];
  const frame = document.getElementById('frame');
  list.setAttribute('data-screen-id', s.id);
  list.replaceChildren(...s.keys.map(([id, k, ready]) => make('i', { 'data-key-id': id, 'data-key': k, 'data-key-ready': String(ready) })));
  // What a person sees: the keys that work, in words the add-on never reads.
  frame.replaceChildren(make('h1', {}, `${s.id} (${name})`),
    ...s.keys.filter((k) => k[2]).map(([id, k]) => make('button', {}, `${k} ${words[id.split('.')[1]] ?? id.split('.')[1]}`)));
  if (s.confirm) frame.prepend(make('div', { id: 'confirm', tabindex: '-1' }, 'Are you sure?'));
  if (s.word) frame.prepend(make('div', { 'data-testid': 'confirm-typed', 'data-done': 'false' }, 'type ZEROIZE, then Enter'));
  if (s.field) frame.append(make('input', { id: 'text' }));
  (document.getElementById('text') ?? document.getElementById('confirm') ?? document.body).focus();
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
