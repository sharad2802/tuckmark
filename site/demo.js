const vaults = {
  real: {
    rows: [
      ['Q', 'Quarterly roadmap', 'docs.google.com'],
      ['S', 'Salary benchmarks 2026', 'levels.fyi'],
      ['J', 'Job applications tracker', 'notion.so'],
      ['P', 'Surprise party plans', 'docs.google.com'],
      ['F', 'Flight to Goa, Dec 18', 'makemytrip.com'],
    ],
    caption: 'Your real passphrase opens your real bookmarks. The yellow dot on the icon, which only you know about, tells you this is the real one.',
  },
  decoy: {
    rows: [
      ['L', 'Lemon rice in 20 minutes', 'hebbarskitchen.com'],
      ['B', 'Best beaches in North Goa', 'lonelyplanet.com'],
      ['S', 'Sourdough starter basics', 'kingarthurbaking.com'],
      ['M', 'Monsoon treks near Pune', 'trekkingindia.in'],
      ['P', 'Paneer tikka, oven method', 'vegrecipesofindia.com'],
    ],
    caption: 'The decoy passphrase opens an ordinary-looking vault of recipes and trips. Nothing on screen or in storage shows that another vault exists.',
  },
};

const buttons = document.querySelectorAll('[data-vault]');
const list = document.getElementById('rows');
const mark = document.getElementById('mark');
const caption = document.getElementById('caption');

function row([letter, title, site]) {
  const li = document.createElement('li');
  const badge = document.createElement('span');
  badge.className = 'letter';
  badge.setAttribute('aria-hidden', 'true');
  badge.textContent = letter;
  const text = document.createElement('span');
  text.className = 'text';
  const t = document.createElement('span');
  t.className = 'title';
  t.textContent = title;
  const s = document.createElement('span');
  s.className = 'site';
  s.textContent = site;
  text.append(t, s);
  li.append(badge, text);
  return li;
}

function show(name) {
  const vault = vaults[name];
  list.replaceChildren(...vault.rows.map(row));
  mark.hidden = name !== 'real';
  caption.textContent = vault.caption;
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vault === name)));
}

buttons.forEach((b) => b.addEventListener('click', () => show(b.dataset.vault)));
