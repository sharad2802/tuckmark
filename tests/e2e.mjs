import { chromium } from 'playwright';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const EXT = resolve(import.meta.dirname, '..');
const CHROME = process.env.CHROME_PATH;
const REAL = 'maple river window ninety';
const NEXT = 'copper tiger meadow seven';
const DECOY = 'sunny garden lantern';

const results = [];
const only = process.argv[2];

async function test(name, fn) {
  if (only && !name.toLowerCase().includes(only.toLowerCase())) return;
  const start = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - start });
    console.log(`  ✓ ${name}`);
  } catch (e) {
    if (process.env.SHOTS) await page?.screenshot({ path: join(process.env.SHOTS, `${results.length}.png`) }).catch(() => {});
    results.push({ name, ok: false, error: e.message.split('\n')[0] });
    console.log(`  ✗ ${name}\n      ${process.env.SHOTS ? e.message : e.message.split('\n')[0]}`);
  }
}

const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'tuckmark-')), {
  ...(CHROME ? { executablePath: CHROME } : { channel: 'chromium' }),
  headless: true,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  viewport: { width: 400, height: 640 },
  acceptDownloads: true
});

const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
const id = new URL(worker.url()).host;
let page;
const errors = [];

async function open(view) {
  page?.isClosed() === false && (await page.close());
  page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => ['warning', 'error'].includes(m.type()) && errors.push(m.text()));
  await page.goto(`chrome-extension://${id}/popup.html?tab${view ? `&view=${view}` : ''}`);
  await page.waitForSelector('#app > *');
  await page.waitForTimeout(150);
  return page;
}

const app = (fn, arg) => page.evaluate(
  `(async () => { const { app } = await import('./js/app.js'); return (${fn})(app, ${JSON.stringify(arg ?? null)}); })()`
);

const store = (area = 'local') => page.evaluate((a) => chrome.storage[a].get(null), area);
const text = () => page.locator('#app').innerText();
const button = (name) => page.getByRole('button', { name, exact: true });
const passwords = () => page.locator('input[type=password]');
const settle = (ms = 300) => page.waitForTimeout(ms);

async function waitText(t, timeout = 15000) {
  await page.getByText(t, { exact: false }).first().waitFor({ timeout });
}

async function unlock(passphrase) {
  await passwords().first().fill(passphrase);
  await button('Unlock').click();
  await page.waitForFunction(() => !document.querySelector('form .badge.solid') || document.querySelector('.error:not(:empty)'), null, { timeout: 15000 });
  await settle();
}

async function lock() {
  await app((a) => a.lock());
  await waitText('Enter your passphrase to open');
}

async function save(title, url, folder, newFolder) {
  await app((a, [t, u]) => a.go('save', { title: t, url: u }), [title, url]);
  if (newFolder) {
    await button('New folder').click();
    await page.getByLabel('New folder name').fill(newFolder);
  } else if (folder) {
    await page.getByRole('radio', { name: new RegExp(`^${folder}`) }).click();
  }
  await page.locator('form button[type=submit]').click();
  await page.waitForSelector('.tabs');
  await settle();
}

const data = () => app((a) => a.data);

console.log('\nTuckmark end-to-end tests\n');
await open();

let recoveryCode;

await test('Setup rejects a weak passphrase', async () => {
  await passwords().nth(0).fill('1234');
  await passwords().nth(1).fill('1234');
  await button('Continue').click();
  await waitText('Use at least 10 characters');
  assert.equal((await store()).record, undefined);
});

await test('Setup rejects passphrases that do not match', async () => {
  await passwords().nth(0).fill(REAL);
  await passwords().nth(1).fill(REAL + 'x');
  await button('Continue').click();
  await waitText("don't match");
});

await test('Strength meter rates four words as strong', async () => {
  await passwords().nth(0).fill(REAL);
  assert.match(await page.locator('.meter-label').innerText(), /strong · 4 words/i);
});

await test('Setup asks about Chrome sync, off by default', async () => {
  assert.equal(await page.locator('#sync').isChecked(), false);
  await page.locator('#sync').check();
});

await test('Setup creates the vault and shows a recovery code', async () => {
  await passwords().nth(1).fill(REAL);
  await button('Continue').click();
  await page.waitForSelector('.code', { timeout: 15000 });
  recoveryCode = await page.locator('.slip-code').innerText();
  assert.match(recoveryCode, /^[A-Z0-9]{5}(-[A-Z0-9]{5}){3}$/);
  assert.ok((await store()).record);
});

await test('Recovery screen needs the box ticked', async () => {
  await button('Open my vault').click();
  await waitText('Save the code first');
  assert.ok(await page.locator('.code').isVisible());
  const box = await button('Open my vault').boundingBox();
  assert.ok(box.y + box.height <= page.viewportSize().height, 'the button stays on screen after the error');
  const msg = await page.getByText('Save the code first').boundingBox();
  assert.ok(msg.y + msg.height <= box.y, 'the error is not hidden behind the button');
});

await test('Recovery code: Copy', async () => {
  await page.evaluate(() => {
    window.copied = [];
    navigator.clipboard.writeText = (t) => (window.copied.push(t), Promise.resolve());
  });
  await button('Copy').click();
  assert.deepEqual(await page.evaluate(() => window.copied), [recoveryCode].map(String));
});

await test('Recovery code: Download', async () => {
  const [download] = await Promise.all([page.waitForEvent('download'), button('Download').click()]);
  assert.equal(download.suggestedFilename(), 'tuckmark-recovery-code.txt');
  assert.ok(readFileSync(await download.path(), 'utf8').includes(recoveryCode));
});

await test('Recovery code: Print page shows the code once', async () => {
  const [printPage] = await Promise.all([context.waitForEvent('page'), button('Print').click()]);
  await printPage.waitForLoadState();
  await printPage.waitForFunction(() => document.getElementById('code').textContent.includes('-'));
  assert.equal(await printPage.locator('#code').innerText(), recoveryCode);
  assert.equal((await store('session')).printCode, undefined);
  await printPage.close().catch(() => {});
});

await test('Recovery code: Gmail and Keep never put the code in the address', async () => {
  for (const name of ['Gmail', 'Google Keep']) {
    const [tab] = await Promise.all([context.waitForEvent('page'), button(name).click()]);
    assert.ok(!tab.url().includes(recoveryCode.slice(0, 5)), `${name} URL contains the code`);
    assert.match(tab.url(), name === 'Gmail' ? /mail\.google\.com/ : /keep\.google\.com/);
    await tab.close().catch(() => {});
  }
  assert.ok((await page.evaluate(() => window.copied.at(-1))).includes(recoveryCode));
});

await test('Opening the vault shows an empty library', async () => {
  await page.locator('#saved').check();
  await button('Open my vault').click();
  await page.waitForSelector('.tabs');
  await waitText('Start your private library');
});

await test('Save a page into a new folder', async () => {
  await save('Sourdough guide', 'https://www.kingarthurbaking.com/sourdough', null, 'Recipes');
  const d = await data();
  const folder = d.folders.find((f) => f.name === 'Recipes');
  assert.ok(folder);
  assert.equal(d.bookmarks[0].folderId, folder.id);
  await waitText('Recipes 1');
});

await test('Next save preselects the last used folder', async () => {
  await app((a) => a.go('save', { title: 'x', url: 'https://example.com' }));
  assert.equal(await page.getByRole('radio', { name: /^Recipes/ }).getAttribute('aria-checked'), 'true');
  assert.match(await page.locator('form button[type=submit]').innerText(), /Save to Recipes/);
});

await test('Save rejects a non-web address', async () => {
  await page.getByLabel('Address').fill('ftp://files.example.com');
  await page.locator('form button[type=submit]').click();
  await waitText('starting with https://');
  assert.equal((await data()).bookmarks.length, 1);
});

await test('Save asks for a name when creating a folder', async () => {
  await page.getByLabel('Address').fill('https://example.com');
  await button('New folder').click();
  await page.locator('form button[type=submit]').click();
  await waitText('Give the new folder a name');
});

await test('Save more pages into existing folders', async () => {
  await save('Quarterly roadmap', 'https://docs.google.com/document/d/roadmap', 'Work');
  await save('Team wiki', 'https://www.notion.so/team', 'Work');
  await save('Long reads', 'https://medium.com/me/lists', 'Reading');
  assert.equal((await data()).bookmarks.length, 4);
});

await test('Search filters bookmarks by title and address', async () => {
  await page.getByPlaceholder('Search your vault').fill('notion');
  await settle(150);
  assert.equal(await page.locator('.row').count(), 1);
  await page.getByPlaceholder('Search your vault').fill('');
  await settle(150);
  assert.equal(await page.locator('.row').count(), 4);
});

await test('Folder chips filter the list', async () => {
  await page.getByRole('button', { name: /^Work 2$/ }).click();
  assert.equal(await page.locator('.row').count(), 2);
  await page.getByRole('button', { name: /^All 4$/ }).click();
  assert.equal(await page.locator('.row').count(), 4);
});

await test('Edit a bookmark from the row menu: rename and move', async () => {
  await page.getByRole('button', { name: 'More for Long reads' }).click();
  await page.getByRole('menuitem', { name: 'Edit or move' }).click();
  await page.getByLabel('Name').fill('Weekend reading');
  await page.getByRole('radio', { name: /^Personal/ }).click();
  await page.locator('form button[type=submit]').click();
  await page.waitForSelector('.tabs');
  const b = (await data()).bookmarks.find((x) => x.title === 'Weekend reading');
  const personal = (await data()).folders.find((f) => f.name === 'Personal');
  assert.equal(b.folderId, personal.id);
});

await test('Delete from the row menu, with Undo', async () => {
  const del = async () => {
    await page.getByRole('button', { name: 'More for Weekend reading' }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await waitText('Deleted “Weekend reading”');
  };
  await del();
  assert.equal((await data()).bookmarks.length, 3);
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await settle();
  assert.equal((await data()).bookmarks.length, 4);
  await del();
  assert.equal((await data()).bookmarks.length, 3);
});

await test('Escape closes the row menu', async () => {
  await page.getByRole('button', { name: 'More for Team wiki' }).click();
  assert.ok(await page.getByRole('menu').isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('menu').count(), 0);
});

await test('Back on a form screen leaves without a stray submit', async () => {
  await app((a) => a.go('save', { url: 'https://example.com/', title: 'Example' }));
  await button('Back').click();
  await page.waitForSelector('.tabs');
  await settle();
  assert.ok(!errors.some((e) => e.includes('not connected')));
});

await test('The current page shows Save, or Edit once saved', async () => {
  await app((a) => { a.tab = { url: 'https://www.notion.so/team', title: 'Team wiki' }; a.refresh(); });
  await waitText('Saved in Work');
  await app((a) => { a.tab = { url: 'https://new.example.com/', title: 'New page' }; a.refresh(); });
  await waitText('This page · new.example.com');
  await app((a) => { a.tab = null; a.refresh(); });
});

await test('One-click Save files this page in the last folder, with Undo', async () => {
  await app((a) => { a.tab = { url: 'https://quick.example.com/', title: 'Quick page' }; a.refresh(); });
  await page.locator('.save-card button').click();
  await waitText('Saved to ');
  const d = await data();
  const b = d.bookmarks.find((x) => x.url === 'https://quick.example.com/');
  assert.ok(b);
  assert.equal(b.folderId, d.prefs.lastFolderId);
  await waitText('Saved in ');
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await settle();
  assert.ok(!(await data()).bookmarks.some((x) => x.url === 'https://quick.example.com/'));
  await app((a) => { a.tab = null; a.refresh(); });
});

await test('Search with no match offers Clear search', async () => {
  await page.getByPlaceholder('Search your vault').fill('zzz nothing');
  await waitText('No bookmarks match “zzz nothing”');
  await button('Clear search').click();
  assert.equal(await page.locator('.row').count(), 3);
});

await test('Keyboard: search starts focused, Enter opens, Shift+Enter uses incognito', async () => {
  await open();
  await page.evaluate(() => {
    window.calls = [];
    chrome.tabs.create = async (o) => (window.calls.push(['tab', o]), {});
    chrome.extension.isAllowedIncognitoAccess = async () => true;
    chrome.windows.getAll = async () => [{ id: 1, incognito: false }];
    chrome.windows.create = async (o) => (window.calls.push(['window', o]), { id: 99 });
  });
  assert.ok(await page.evaluate(() => document.activeElement?.type === 'search'));
  await page.keyboard.type('wiki');
  await page.keyboard.press('Enter');
  await settle();
  await page.keyboard.press('Shift+Enter');
  await settle();
  assert.deepEqual(await page.evaluate(() => window.calls), [
    ['tab', { url: 'https://www.notion.so/team' }],
    ['window', { url: 'https://www.notion.so/team', incognito: true }]
  ]);
});

await test('Keyboard: arrow keys move the highlight', async () => {
  await page.getByPlaceholder('Search your vault').fill('');
  await page.getByPlaceholder('Search your vault').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.locator('.row.active').count(), 1);
  assert.equal(await page.locator('.row').nth(1).getAttribute('class'), 'row active');
  await open();
});

await test('Normal mode opens a normal tab and counts the visit', async () => {
  const before = (await data()).bookmarks.find((x) => x.title === 'Team wiki').visits || 0;
  await page.evaluate(() => {
    window.calls = [];
    window.realCreate = chrome.tabs.create;
    chrome.tabs.create = async (o) => (window.calls.push(['tab', o]), {});
  });
  await page.locator('.row-main', { hasText: 'Team wiki' }).click();
  await settle();
  assert.deepEqual(await page.evaluate(() => window.calls), [['tab', { url: 'https://www.notion.so/team' }]]);
  const b = (await data()).bookmarks.find((x) => x.title === 'Team wiki');
  assert.equal(b.visits, before + 1);
  await page.evaluate(() => { chrome.tabs.create = window.realCreate; });
});

await test('Incognito mode without permission shows a hint and opens nothing', async () => {
  await page.getByRole('radio', { name: 'Incognito' }).click();
  const before = context.pages().length;
  await page.locator('.row-main', { hasText: 'Quarterly roadmap' }).click();
  await waitText('Allow in Incognito');
  assert.equal(context.pages().length, before);
});

await test('Open mode is remembered between opens', async () => {
  await open();
  assert.equal(await page.getByRole('radio', { name: 'Incognito' }).getAttribute('aria-checked'), 'true');
});

await test('Turning off "remember" resets to Normal', async () => {
  await app((a) => a.go('settings'));
  await page.getByRole('switch', { name: 'Remember open mode' }).click();
  await page.waitForSelector('[role=switch][aria-label="Remember open mode"][aria-checked=false]');
  await open();
  assert.equal(await page.getByRole('radio', { name: 'Normal' }).getAttribute('aria-checked'), 'true');
  await app((a) => a.go('settings'));
  await page.getByRole('switch', { name: 'Remember open mode' }).click();
  await app((a) => a.go('library'));
});

await test('Popup: the open-mode switch sits in the tab row, and key hints show only while searching', async () => {
  assert.equal(await page.locator('.tabs .seg').count(), 1);
  assert.equal(await page.locator('.keys').isVisible(), false);
  await page.locator('input[type=search]').fill('a');
  assert.equal(await page.locator('.keys').isVisible(), true);
  await page.locator('input[type=search]').fill('');
});

const rowTitles = () => page.locator('.list .row-main .grow > span').allInnerTexts();
const sortBy = async (name) => {
  await page.locator('.sort-btn').click();
  await page.getByRole('menuitemradio', { name }).click();
  await settle();
};

await test('Popup: Go fullscreen sits in the footer, not the header', async () => {
  assert.equal(await page.locator('header .go-full').count(), 0);
  assert.equal(await page.locator('footer.foot').getByRole('button', { name: 'Go fullscreen' }).count(), 1);
  assert.equal(await page.locator('.logo svg .hole').count(), 1, 'keyhole ribbon logo');
  const foot = await page.locator('footer.foot').boundingBox();
  const timer = await page.locator('footer.foot > span').last().boundingBox();
  assert.ok(timer.x + timer.width <= foot.x + foot.width - 8, 'the lock timer is not cut off');
});

await test('Sort: Name A–Z and Z–A, remembered between opens', async () => {
  await sortBy('Name A–Z');
  const titles = await rowTitles();
  assert.deepEqual(titles, [...titles].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })));
  await open();
  assert.equal(await page.locator('.sort-btn').getAttribute('aria-label'), 'Sort: Name A–Z');
  await sortBy('Name Z–A');
  assert.deepEqual(await rowTitles(), [...titles].reverse());
});

await test('Sort: My order starts newest first and the arrow keys move a bookmark', async () => {
  await sortBy('My order');
  const d = await data();
  const newest = [...d.bookmarks].sort((a, b) => b.createdAt - a.createdAt).map((b) => b.title);
  assert.deepEqual(await rowTitles(), newest);
  await page.getByRole('button', { name: `Move ${newest[0]}` }).focus();
  await page.keyboard.press('ArrowDown');
  await settle();
  assert.deepEqual((await rowTitles()).slice(0, 2), [newest[1], newest[0]]);
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), `Move ${newest[0]}`);
  await open();
  assert.deepEqual((await rowTitles()).slice(0, 2), [newest[1], newest[0]], 'order is saved');
});

await test('Sort: drag a bookmark to a new place in My order', async () => {
  const before = await rowTitles();
  await page.getByRole('button', { name: `Move ${before[2]}` }).dragTo(page.locator('.list .row').first(), { targetPosition: { x: 40, y: 4 } });
  await settle();
  assert.deepEqual(await rowTitles(), [before[2], before[0], before[1], ...before.slice(3)]);
  assert.equal(await page.locator('.grip').count(), before.length);
  await page.locator('input[type=search]').fill('a');
  assert.equal(await page.locator('.grip').count(), 0, 'no dragging while searching');
  await page.locator('input[type=search]').fill('');
  await sortBy('Recently opened');
  assert.equal(await page.locator('.grip').count(), 0);
});

await test('Popup: an empty folder offers to save here or show all', async () => {
  await app(async (a) => { a.data.folders.push({ id: 'empty-folder', name: 'Someday' }); await a.persist(); a.refresh(); });
  await page.locator('.chip', { hasText: 'Someday' }).click();
  await waitText('Nothing in Someday yet');
  await button('Show all').click();
  assert.match(await page.locator('.chip.on').innerText(), /^All\s/);
  await app(async (a) => { a.data.folders = a.data.folders.filter((f) => f.id !== 'empty-folder'); await a.persist(); a.refresh(); });
});

await test('Notes: the search box sits below the tabs, not on them', async () => {
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  const tabs = await page.locator('.tabs').boundingBox();
  const search = await page.locator('.search').boundingBox();
  assert.ok(search.y - (tabs.y + tabs.height) >= 8, `gap ${search.y - (tabs.y + tabs.height)}`);
  await page.getByRole('button', { name: 'Bookmarks', exact: true }).click();
});

await test('Notes: an empty note is not saved', async () => {
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await button('New note').click();
  await page.getByRole('button', { name: 'Back to notes' }).click();
  assert.equal((await data()).notes.length, 0);
  await waitText('Write your first private note');
});

await test('Notes: create and autosave', async () => {
  await button('New note').click();
  await page.getByLabel('Title').fill('Q1 planning');
  await page.getByLabel('Note', { exact: true }).fill('Goals\nLaunch onboarding');
  await page.waitForFunction(() => document.body.innerText.includes('Saved · encrypted'), null, { timeout: 5000 });
  const n = (await data()).notes;
  assert.equal(n.length, 1);
  assert.equal(n[0].title, 'Q1 planning');
});

await test('Notes: toolbar adds a checklist item', async () => {
  await page.getByLabel('Note', { exact: true }).press('End');
  await page.getByRole('button', { name: 'Checklist' }).click();
  await page.waitForFunction(() => document.body.innerText.includes('Saved · encrypted'), null, { timeout: 5000 });
  assert.match((await data()).notes[0].body, /- \[ \] /);
});

await test('Notes: checklist items are real checkboxes', async () => {
  const last = page.getByLabel('Checklist item').last();
  await last.press('End');
  await last.press('Enter');
  await page.getByLabel('Checklist item').last().fill('Book tickets');
  await page.getByRole('checkbox').last().check();
  await page.waitForFunction(() => document.body.innerText.includes('Saved · encrypted'), null, { timeout: 5000 });
  assert.match((await data()).notes[0].body, /- \[ \] Launch onboarding\n- \[x\] Book tickets$/);
  assert.match(await page.locator('footer.foot').innerText(), /1 of 2 done/);
});

await test('Notes: bulleted and numbered lists', async () => {
  await page.getByLabel('Checklist item').last().press('End');
  await page.getByLabel('Checklist item').last().press('Enter');
  await page.getByLabel('Checklist item').last().press('Enter');
  await page.getByLabel('Note text').last().fill('Pack');
  await page.getByRole('button', { name: 'Bulleted list' }).click();
  await page.getByLabel('Bulleted item').last().press('End');
  await page.getByLabel('Bulleted item').last().press('Enter');
  await page.getByLabel('Bulleted item').last().fill('Charger');
  await page.getByLabel('Bulleted item').last().press('Enter');
  await page.getByLabel('Bulleted item').last().press('Enter');
  await page.getByLabel('Note text').last().fill('Days');
  await page.getByRole('button', { name: 'Numbered list' }).click();
  await page.getByLabel('Numbered item').last().press('Enter');
  await page.getByLabel('Numbered item').last().fill('Old Goa');
  await page.waitForFunction(() => document.body.innerText.includes('Saved · encrypted'), null, { timeout: 5000 });
  assert.match((await data()).notes[0].body, /- \[x\] Book tickets\n- Pack\n- Charger\n1\. Days\n2\. Old Goa$/);
  assert.deepEqual(await page.locator('.list-item.number .item-mark').allInnerTexts(), ['1.', '2.']);
  assert.match(await page.locator('footer.foot').innerText(), /1 of 2 done/, 'lists are not counted as checklist items');
});

await test('Notes: text before a list shows all its lines when the note opens', async () => {
  await page.getByLabel('Note', { exact: true }).fill('Goals\nfor the quarter');
  await settle(800);
  await app((a) => a.go('noteEdit', { id: a.data.notes[0].id }));
  const box = await page.getByLabel('Note', { exact: true }).boundingBox();
  assert.ok(box.height >= 44, `height ${box.height}`);
});

await test('Notes: each note keeps its own font', async () => {
  await page.getByRole('button', { name: 'Font: Sans' }).click();
  await page.getByRole('menuitemradio', { name: 'Serif' }).click();
  await page.waitForFunction(() => document.body.innerText.includes('Saved · encrypted'), null, { timeout: 5000 });
  assert.equal((await data()).notes[0].font, 'serif');
  assert.match(await page.getByLabel('Title').evaluate((el) => getComputedStyle(el).fontFamily), /Georgia/);
  await page.getByRole('button', { name: 'Font: Serif' }).click();
  await page.getByRole('menuitemradio', { name: 'Sans' }).click();
  await settle(800);
  assert.equal((await data()).notes[0].font, undefined);
});

await test('Notes: the folder menu moves the note', async () => {
  const d = await data();
  const target = d.folders.find((f) => f.id !== d.notes[0].folderId);
  await page.getByRole('button', { name: /^Folder: / }).click();
  await page.getByRole('menuitemradio', { name: target.name }).click();
  await settle(800);
  assert.equal((await data()).notes[0].folderId, target.id);
  assert.equal(await page.getByRole('button', { name: /^Folder: / }).getAttribute('aria-label'), `Folder: ${target.name}`);
});

await test('Notes: move to a new folder from the editor', async () => {
  await page.getByRole('button', { name: /^Folder: / }).click();
  await page.getByRole('menuitem', { name: 'New folder…' }).click();
  await page.getByLabel('New folder').fill('Planning');
  await button('Create').click();
  await settle(800);
  const d = await data();
  assert.equal(d.notes[0].folderId, d.folders.find((f) => f.name === 'Planning').id);
});

await test('Notes: list groups by folder and search works', async () => {
  await page.getByRole('button', { name: 'Back to notes' }).click();
  await waitText('Planning');
  await page.getByPlaceholder('Search notes').fill('nothing like this');
  await waitText('No notes match');
  await page.getByPlaceholder('Search notes').fill('onboarding');
  assert.equal(await page.locator('.note-card').count(), 1);
});

await test('Notes: delete with Undo', async () => {
  await page.locator('.note-card').first().click();
  await page.getByRole('button', { name: 'Delete note' }).click();
  await page.waitForSelector('.groups');
  assert.equal((await data()).notes.length, 0);
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await settle();
  assert.equal((await data()).notes.length, 1);
  await page.locator('.note-card').first().click();
  await page.getByRole('button', { name: 'Delete note' }).click();
  await page.waitForSelector('.groups');
  assert.equal((await data()).notes.length, 0);
  await page.getByPlaceholder('Search notes').fill('');
});

await test('Stored data never contains titles, addresses or the passphrase', async () => {
  const raw = JSON.stringify(await store()) + JSON.stringify(await store('sync'));
  for (const s of ['Quarterly roadmap', 'notion.so', 'Recipes', REAL]) assert.ok(!raw.includes(s), `found "${s}"`);
});

await test('Wrong passphrase shows an error and counts down tries', async () => {
  await lock();
  for (let i = 0; i < 2; i++) await unlock('wrong passphrase');
  await waitText("That passphrase didn’t work. 3 tries left");
});

await test('Five wrong tries start a wait and disable the field', async () => {
  for (let i = 0; i < 3; i++) await unlock('wrong passphrase');
  await waitText('Too many tries');
  assert.ok(await passwords().first().isDisabled());
  await open();
  await waitText('Too many tries');
  await page.evaluate(() => chrome.storage.local.set({ tries: { count: 5, until: Date.now() - 1 } }));
  await open();
  assert.ok(await passwords().first().isEnabled());
});

await test('The right passphrase unlocks and clears the tries', async () => {
  await unlock(REAL);
  await page.waitForSelector('.tabs');
  assert.equal((await store()).tries.count, 0);
});

await test('Theme: Dark, Light and System', async () => {
  await app((a) => a.go('settings'));
  await page.getByRole('radio', { name: 'Dark' }).click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('app')).backgroundColor), 'rgb(22, 21, 43)');
  await open();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await app((a) => a.go('settings'));
  await page.getByRole('radio', { name: 'Light' }).click();
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('app')).backgroundColor), 'rgb(255, 255, 254)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.getByRole('radio', { name: 'System' }).click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), undefined);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('app')).backgroundColor), 'rgb(22, 21, 43)');
  await page.emulateMedia({ colorScheme: 'light' });
});

await test('Auto-lock: an idle session locks on next open', async () => {
  await page.evaluate(async () => {
    const { unlocked } = await chrome.storage.session.get('unlocked');
    const at = Date.now() - 6 * 60_000;
    await chrome.storage.session.set({ unlocked: { ...unlocked, at }, activity: at });
  });
  await open();
  await waitText('Enter your passphrase to open');
  await unlock(REAL);
});

await test('Auto-lock: the background timer locks an idle vault', async () => {
  await page.evaluate(async () => {
    const { unlocked } = await chrome.storage.session.get('unlocked');
    const at = Date.now() - 6 * 60_000;
    await chrome.storage.session.set({ unlocked: { ...unlocked, at }, activity: at });
  });
  await page.waitForFunction(async () => !(await chrome.storage.session.get('unlocked')).unlocked, null, { timeout: 75_000, polling: 2000 });
  await open();
  await waitText('Enter your passphrase to open');
  await unlock(REAL);
});

await test('Lock now with a real click locks, every time', async () => {
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Lock now' }).click();
    await waitText('Enter your passphrase to open');
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(async () => Boolean((await chrome.storage.session.get('unlocked')).unlocked)), false, `round ${i}: key still stored`);
    await open();
    await waitText('Enter your passphrase to open');
    await unlock(REAL);
  }
});

await test('Locking in one window locks an open Tuckmark tab too', async () => {
  const other = await context.newPage();
  await other.goto(`chrome-extension://${id}/popup.html?tab&view=notes`);
  await other.waitForSelector('.groups');
  await page.getByRole('button', { name: 'Lock now' }).click();
  await other.waitForSelector('text=Enter your passphrase to open', { timeout: 2000 });
  assert.equal(await other.locator('.groups, .list').count(), 0);
  await other.close();
  await unlock(REAL);
});

await test('Auto-lock "When Chrome closes" never times out', async () => {
  await app((a) => a.go('settings'));
  await page.locator('#auto-lock').selectOption('0');
  await page.evaluate(async () => {
    const { unlocked } = await chrome.storage.session.get('unlocked');
    const at = Date.now() - 600 * 60_000;
    await chrome.storage.session.set({ unlocked: { ...unlocked, at }, activity: at });
  });
  await open();
  await page.waitForSelector('.tabs');
  await waitText('Locks when Chrome closes');
  await app((a) => a.go('settings'));
  await page.locator('#auto-lock').selectOption('5');
});

await test('Change passphrase: wrong current passphrase is refused', async () => {
  await app((a) => a.go('changePassphrase'));
  await passwords().nth(0).fill('not it at all');
  await passwords().nth(1).fill(NEXT);
  await passwords().nth(2).fill(NEXT);
  await button('Change passphrase').click();
  await waitText("current passphrase isn't right");
});

await test('Change passphrase: old stops working, new works', async () => {
  await passwords().nth(0).fill(REAL);
  await button('Change passphrase').click();
  await page.waitForSelector('.section', { timeout: 15000 });
  await lock();
  await unlock(REAL);
  await waitText('didn’t work');
  await unlock(NEXT);
  await page.waitForSelector('.tabs');
});

await test('Recovery code unlocks and sets a new passphrase', async () => {
  await lock();
  await button('Use recovery code').click();
  await page.getByLabel('Recovery code').fill('AAAAA-AAAAA-AAAAA-AAAAA');
  await button('Continue').click();
  await waitText("doesn't match");
  await page.getByLabel('Recovery code').fill(recoveryCode.toLowerCase().replace(/-/g, ' '));
  await button('Continue').click();
  await waitText('Choose a new passphrase', 15000);
  await passwords().nth(0).fill(REAL);
  await passwords().nth(1).fill(REAL);
  await button('Save and unlock').click();
  await page.waitForSelector('.tabs', { timeout: 15000 });
  assert.equal((await data()).bookmarks.length, 3);
});

await test('New recovery code needs two clicks and replaces the old one', async () => {
  await app((a) => a.go('settings'));
  await page.getByRole('button', { name: /Get a new recovery code/ }).click();
  await waitText('Click again to replace');
  await page.getByRole('button', { name: /Get a new recovery code/ }).click();
  await page.waitForSelector('.code');
  const fresh = await page.locator('.slip-code').innerText();
  assert.notEqual(fresh, recoveryCode);
  await page.locator('#saved').check();
  await button('Done').click();
  await lock();
  await button('Use recovery code').click();
  await page.getByLabel('Recovery code').fill(recoveryCode);
  await button('Continue').click();
  await waitText("doesn't match");
  recoveryCode = fresh;
  await page.getByLabel('Recovery code').fill(fresh);
  await button('Continue').click();
  await waitText('Choose a new passphrase', 15000);
  await passwords().nth(0).fill(REAL);
  await passwords().nth(1).fill(REAL);
  await button('Save and unlock').click();
  await page.waitForSelector('.tabs', { timeout: 15000 });
});

await test('Decoy: wrong real passphrase is refused', async () => {
  await app((a) => a.go('decoy'));
  assert.equal(await page.locator('.checks li.bad').count(), 0, 'no warnings before typing');
  await passwords().nth(0).fill('not my passphrase');
  await passwords().nth(1).fill(DECOY);
  await passwords().nth(2).fill(DECOY);
  await button('Turn on decoy').click();
  await waitText("current passphrase isn't right");
});

await test('Decoy: a passphrase too close to the real one is refused', async () => {
  await passwords().nth(0).fill(REAL);
  await passwords().nth(1).fill(REAL + '!');
  await passwords().nth(2).fill(REAL + '!');
  assert.equal(await page.locator('.checks li.bad').count(), 1, 'too-similar shows as a warning');
  await button('Turn on decoy').click();
  await waitText('clearly different');
});

await test('Decoy: turns on', async () => {
  await passwords().nth(1).fill(DECOY);
  await passwords().nth(2).fill(DECOY);
  await button('Turn on decoy').click();
  await waitText('Decoy is on', 15000);
});

await test('Decoy passphrase opens the decoy vault with no private mark', async () => {
  await lock();
  await unlock(DECOY);
  await page.waitForSelector('.tabs');
  const d = await data();
  assert.equal(d.kind, 'decoy');
  assert.ok(d.bookmarks.some((b) => b.title.includes('dal')));
  assert.equal(await page.locator('.logo .mark').count(), 0);
  await app((a) => a.go('settings'));
  assert.ok((await text()).includes('Off'));
});

await test('Wrong passphrase still shows an error with the decoy on', async () => {
  await lock();
  await unlock('maple river window');
  await waitText('didn’t work');
});

await test('Real passphrase opens the real vault with the private mark', async () => {
  await unlock(REAL);
  await page.waitForSelector('.tabs');
  assert.equal((await data()).kind, 'real');
  assert.equal(await page.locator('.logo .mark').count(), 1);
});

await test('Both vault slots stay the same size', async () => {
  const { record } = await store();
  const size = (s) => s.box.data.length;
  assert.equal(size(record.slots[0]), size(record.slots[1]));
});

await test('Decoy contents can be edited from the real vault', async () => {
  await app((a) => a.go('decoy'));
  await button('Edit decoy bookmarks and notes').click();
  await page.waitForSelector('.tabs');
  assert.equal((await data()).kind, 'decoy');
  await save('Cricket scores', 'https://www.espncricinfo.com', 'Travel');
  await lock();
  await unlock(DECOY);
  await page.waitForSelector('.tabs');
  assert.ok((await data()).bookmarks.some((b) => b.title === 'Cricket scores'));
});

await test('Recovery code still opens the real vault, not the decoy', async () => {
  await lock();
  await button('Use recovery code').click();
  await page.getByLabel('Recovery code').fill(recoveryCode);
  await button('Continue').click();
  await waitText('Choose a new passphrase', 15000);
  await passwords().nth(0).fill(REAL);
  await passwords().nth(1).fill(REAL);
  await button('Save and unlock').click();
  await page.waitForSelector('.tabs', { timeout: 15000 });
  assert.equal((await data()).kind, 'real');
});

await test('Private mark can be turned off', async () => {
  await app((a) => a.go('settings'));
  await page.getByRole('radio', { name: 'No mark' }).click();
  await app((a) => a.go('library'));
  assert.equal(await page.locator('.logo .mark').count(), 0);
  await app((a) => a.go('settings'));
  await page.getByRole('radio', { name: 'amber' }).click();
});

await test('Decoy can be turned off', async () => {
  await app((a) => a.go('decoy'));
  await button('Turn off decoy').click();
  await button('Click again to turn off').click();
  await page.waitForSelector('.section');
  await lock();
  await unlock(DECOY);
  await waitText('didn’t work');
  await unlock(REAL);
  await page.waitForSelector('.tabs');
});

await test('Chrome sync holds an encrypted copy, and can be turned off and on', async () => {
  assert.ok((await store('sync')).vault_meta);
  await app((a) => a.go('settings'));
  await page.getByRole('switch', { name: 'Sync with Chrome' }).click();
  await settle();
  assert.equal(Object.keys(await store('sync')).filter((k) => k.startsWith('vault_')).length, 0);
  await page.getByRole('switch', { name: 'Sync with Chrome' }).click();
  await settle();
  assert.ok((await store('sync')).vault_meta);
});

await test('A synced vault opens on a fresh install', async () => {
  const synced = await store('sync');
  await page.evaluate(async () => {
    await chrome.storage.local.clear();
    await chrome.storage.session.clear();
  });
  await page.evaluate((s) => chrome.storage.sync.set(s), synced);
  await open();
  await waitText('Enter your passphrase to open');
  await unlock(REAL);
  await page.waitForSelector('.tabs');
  assert.equal((await data()).bookmarks.length, 3);
});

let backupPath;

await test('Export an encrypted backup', async () => {
  await app((a) => a.go('settings'));
  const [download] = await Promise.all([page.waitForEvent('download'), button('Export backup').click()]);
  assert.match(download.suggestedFilename(), /^tuckmark-backup-\d{4}-\d{2}-\d{2}\.vault$/);
  backupPath = join(tmpdir(), 'tuckmark-test.vault');
  await download.saveAs(backupPath);
  const content = readFileSync(backupPath, 'utf8');
  assert.ok(content.includes('tuckmark-backup'));
  assert.ok(!content.includes('notion.so'));
});

await test('Delete vault needs two clicks and wipes everything', async () => {
  await button('Delete vault').click();
  await button('Click again to delete everything').click();
  await waitText('Create your vault');
  assert.equal((await store()).record, undefined);
  assert.equal(Object.keys(await store('sync')).length, 0);
});

await test('Restore rejects a wrong passphrase and a wrong file', async () => {
  await passwords().nth(0).fill(NEXT);
  await passwords().nth(1).fill(NEXT);
  await button('Continue').click();
  await page.waitForSelector('.code', { timeout: 15000 });
  await page.locator('#saved').check();
  await button('Open my vault').click();
  await page.waitForSelector('.tabs');
  await save('New device page', 'https://example.org/new', 'Work');

  await open('restore');
  await page.locator('input[type=file]').setInputFiles(backupPath);
  assert.equal(await page.locator('.file-pick .ellipsis').innerText(), 'tuckmark-test.vault');
  await passwords().first().fill('wrong passphrase');
  await button('Restore').click();
  await waitText("doesn't open this backup", 15000);

  const junk = join(tmpdir(), 'not-a-backup.vault');
  writeFileSync(junk, '{"hello":"world"}');
  await page.locator('input[type=file]').setInputFiles(junk);
  await button('Restore').click();
  await waitText("isn't a Tuckmark backup");
});

await test('Restore with Merge keeps current items and adds the backup', async () => {
  await page.locator('input[type=file]').setInputFiles(backupPath);
  await passwords().first().fill(REAL);
  await button('Restore').click();
  await page.waitForSelector('.tabs', { timeout: 15000 });
  const titles = (await data()).bookmarks.map((b) => b.title).sort();
  assert.deepEqual(titles, ['New device page', 'Quarterly roadmap', 'Sourdough guide', 'Team wiki']);
});

await test('Restore with Replace swaps in the backup', async () => {
  await open('restore');
  await page.locator('input[type=file]').setInputFiles(backupPath);
  await passwords().first().fill(REAL);
  await page.getByRole('radio', { name: /Replace my vault/ }).click();
  await button('Restore').click();
  await page.waitForSelector('.tabs', { timeout: 15000 });
  assert.equal((await data()).bookmarks.length, 3);
  assert.ok(!(await data()).bookmarks.some((b) => b.title === 'New device page'));
});

await test('Right-click "Save to Tuckmark" opens the save screen', async () => {
  await page.evaluate(() => chrome.storage.session.set({ pendingSave: { url: 'https://example.net/article', title: 'An article' } }));
  await open();
  await waitText('Save page');
  assert.equal(await page.getByLabel('Name').inputValue(), 'An article');
  assert.equal(await page.getByLabel('Address').inputValue(), 'https://example.net/article');
  assert.equal((await store('session')).pendingSave, undefined);
});

await test('Right-click save while locked asks for the passphrase first', async () => {
  await lock();
  await page.evaluate(() => chrome.storage.session.set({ pendingSave: { url: 'https://example.net/two', title: 'Second article' } }));
  await open();
  await waitText('Enter your passphrase to open');
  await unlock(NEXT);
  await waitText('Save page');
  assert.equal(await page.getByLabel('Name').inputValue(), 'Second article');
});

await test('Right-click menu item is registered', async () => {
  const listeners = await worker.evaluate(() => chrome.contextMenus.onClicked.hasListeners());
  assert.ok(listeners);
});

await test('Incognito mode opens links in an incognito window', async () => {
  await open();
  await page.evaluate(() => {
    window.calls = [];
    chrome.extension.isAllowedIncognitoAccess = async () => true;
    chrome.windows.getAll = async () => [{ id: 1, incognito: false }];
    chrome.windows.create = async (o) => (window.calls.push(['window', o]), { id: 99 });
    chrome.tabs.create = async (o) => (window.calls.push(['tab', o]), {});
  });
  await page.getByRole('radio', { name: 'Incognito' }).click();
  await page.locator('.row-main', { hasText: 'Team wiki' }).click();
  await settle();
  const calls = await page.evaluate(() => window.calls);
  assert.deepEqual(calls, [['window', { url: 'https://www.notion.so/team', incognito: true }]]);
});

await test('Incognito mode reuses an incognito window that is already open', async () => {
  await page.evaluate(() => {
    window.calls = [];
    chrome.windows.getAll = async () => [{ id: 1, incognito: false }, { id: 7, incognito: true }];
    chrome.windows.update = async (wid, o) => (window.calls.push(['focus', wid]), {});
  });
  await page.locator('.row-main', { hasText: 'Quarterly roadmap' }).click();
  await settle();
  const calls = await page.evaluate(() => window.calls);
  assert.deepEqual(calls, [['tab', { url: 'https://docs.google.com/document/d/roadmap', windowId: 7 }], ['focus', 7]]);
});

await test('Inside an incognito window: switch locked, link stays there, visit not counted', async () => {
  const before = (await data()).bookmarks.find((b) => b.title === 'Quarterly roadmap').visits || 0;
  await app((a) => { a.win = { incognito: true, id: 7 }; a.mode = 'incognito'; a.go('library'); });
  await waitText('Incognito window');
  assert.ok(await page.getByRole('radio', { name: 'Normal' }).isDisabled());
  await waitText("Visits here aren't recorded");
  await page.evaluate(() => { window.calls = []; });
  await page.locator('.row-main', { hasText: 'Quarterly roadmap' }).click();
  await settle();
  assert.deepEqual(await page.evaluate(() => window.calls), [['tab', { url: 'https://docs.google.com/document/d/roadmap', windowId: 7 }]]);
  const after = (await data()).bookmarks.find((b) => b.title === 'Quarterly roadmap').visits || 0;
  assert.equal(after, before);
});

await test('A failed save shows an error, and retrying saves once', async () => {
  await open();
  await waitText('Bookmarks');
  await app((a) => a.go('save', { title: 'Retry me', url: 'https://retry.example.com/' }));
  await page.evaluate(() => {
    const area = chrome.storage.local;
    const set = area.set;
    area.set = async () => { area.set = set; throw new Error('disk full'); };
  });
  await page.locator('form button[type=submit]').click();
  await waitText('Couldn’t save');
  assert.ok(await page.locator('form').isVisible());
  await page.locator('form button[type=submit]').click();
  await page.waitForSelector('.tabs');
  assert.equal((await data()).bookmarks.filter((b) => b.title === 'Retry me').length, 1);
  await app(async (a) => { a.data.bookmarks = a.data.bookmarks.filter((b) => b.title !== 'Retry me'); await a.persist(); });
});

const FIXTURES = { big: 'docs/screenshots/hero.png', mid: 'docs/screenshots/decoy.png', small: 'icons/128.png' };
await context.route('https://img.test/**', (route) => {
  const name = new URL(route.request().url()).pathname.split('/').pop().replace(/\.png$/, '');
  return FIXTURES[name]
    ? route.fulfill({ path: join(EXT, FIXTURES[name]), contentType: 'image/png' })
    : route.fulfill({ status: 200, contentType: 'image/png', body: 'not an image' });
});

await test('Go fullscreen opens the library in its own fullscreen window', async () => {
  await open();
  await page.waitForSelector('.tabs');
  const [full] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Go fullscreen' }).click()
  ]);
  full.on('pageerror', (e) => errors.push(e.message));
  full.on('console', (m) => ['warning', 'error'].includes(m.type()) && errors.push(m.text()));
  await full.waitForSelector('.fs-table');
  assert.match(full.url(), /popup\.html\?tab&full&from=\d+$/);
  page = full;
  await page.setViewportSize({ width: 1440, height: 900 });
  const d = await page.evaluate(() => import('./js/app.js').then(({ app }) => app.data));
  assert.equal(await page.locator('.fs-grid .fs-card').count(), d.bookmarks.length, 'thumbnails by default');
  assert.ok(await page.evaluate(() => document.activeElement?.type === 'search'));
  await page.getByRole('button', { name: 'List' }).click();
  assert.equal(await page.locator('.fs-rows .fs-row').count(), d.bookmarks.length);
});

await test('Go fullscreen again brings the open fullscreen window forward instead of opening another', async () => {
  const full = page;
  const popup = await context.newPage();
  popup.on('pageerror', (e) => errors.push(e.message));
  await popup.goto(`chrome-extension://${id}/popup.html?tab`);
  await popup.waitForSelector('.tabs');
  let opened = false;
  const onPage = () => { opened = true; };
  context.on('page', onPage);
  await popup.getByRole('button', { name: 'Go fullscreen' }).click();
  await full.waitForTimeout(800);
  context.off('page', onPage);
  assert.equal(opened, false, 'no second fullscreen window');
  assert.ok(!full.isClosed());
  if (!popup.isClosed()) await popup.close();
});

await test('Fullscreen: the folder sidebar filters the list', async () => {
  const d = await page.evaluate(() => import('./js/app.js').then(({ app }) => app.data));
  const folder = d.folders.find((f) => d.bookmarks.some((b) => b.folderId === f.id));
  const expected = d.bookmarks.filter((b) => b.folderId === folder.id).length;
  await page.locator('.fs-folders .fs-side-item', { hasText: folder.name }).click();
  await settle();
  assert.equal(await page.locator('.fs-rows .fs-row').count(), expected);
  assert.equal(await page.locator('.fs-title').innerText(), folder.name);
  await page.locator('.fs-folders .fs-side-item', { hasText: 'All bookmarks' }).click();
});

await test('Fullscreen: an empty folder shows no column headers', async () => {
  await page.locator('input[type=search]').fill('nothing matches this');
  assert.equal(await page.locator('.fs-header').isVisible(), false);
  await page.locator('input[type=search]').fill('');
  await page.locator('input[type=search]').dispatchEvent('input');
  assert.equal(await page.locator('.fs-header').isVisible(), true);
});

await test('Fullscreen: rows show the site’s icon, or its address’s favicon', async () => {
  await app(async (a) => {
    a.data.bookmarks[0].preview = { candidates: [], icon: 'https://img.test/small.png' };
    await a.persist();
    a.refresh();
  });
  const title = await app((a) => a.data.bookmarks[0].title);
  const row = page.locator('.fs-rows .fs-row', { hasText: title });
  await row.locator('img.site-icon').evaluate((img) => img.decode());
  assert.equal(await row.locator('img.site-icon').getAttribute('src'), 'https://img.test/small.png');
  const other = await app((a) => a.data.bookmarks[1].url);
  const src = await page.locator('.fs-rows .fs-row', { hasText: await app((a) => a.data.bookmarks[1].title) }).locator('.avatar > *').evaluate((el) => el.getAttribute('src') || 'letter');
  assert.ok(src === 'letter' || src === `${new URL(other).origin}/favicon.ico`, src);
});

await test('Fullscreen: Thumbnails shows page images, and icons when there is none', async () => {
  await app(async (a) => {
    a.data.bookmarks[0].preview = { candidates: [{ url: 'https://img.test/big.png', source: 'og:image', width: null, height: null }], icon: null };
    delete a.data.bookmarks[1].preview;
    a.data.bookmarks[2].preview = { candidates: [{ url: 'https://img.test/mid.png', source: 'og:image', width: null, height: null }], icon: null };
    await a.persist();
    a.refresh();
  });
  await page.getByRole('button', { name: 'Thumbnails' }).click();
  await page.waitForSelector('.fs-grid .fs-card .thumb-img');
  const titles = await app((a) => a.data.bookmarks.slice(0, 2).map((b) => b.title));
  assert.equal(await page.locator('.fs-grid .fs-card').count(), await app((a) => a.data.bookmarks.length));
  assert.equal(await page.locator('.fs-card', { hasText: titles[0] }).locator('.thumb-img').getAttribute('src'), 'https://img.test/big.png');
  assert.equal(await page.locator('.fs-card', { hasText: titles[1] }).locator('.thumb-mark').count(), 1);
  const third = page.locator('.fs-card', { hasText: await app((a) => a.data.bookmarks[2].title) });
  await third.locator('.thumb-img.whole').waitFor();
  assert.equal(await third.locator('.thumb-backdrop').count(), 1, 'a square-ish image is shown whole over a blurred copy');
  assert.equal(await page.locator('.fs-card', { hasText: titles[0] }).locator('.thumb-img.whole').count(), 0, 'a wide image fills the card');
  assert.equal(await page.locator('.fs-card').first().getByRole('button', { name: /^More for/ }).count(), 1);
  assert.equal(await page.evaluate(() => chrome.storage.local.get('settings').then((r) => r.settings.fullView)), 'grid');
});

await test('Fullscreen: arrow keys move between cards, V switches view', async () => {
  await page.locator('input[type=search]').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('.fs-card.active').count(), 1);
  assert.equal(await page.locator('.fs-grid > .fs-card').nth(1).evaluate((el) => el.classList.contains('active')), true);
  await page.keyboard.press('v');
  await page.waitForSelector('.fs-rows .fs-row');
  assert.equal(await page.getByRole('button', { name: 'List' }).getAttribute('aria-pressed'), 'true');
});

await test('Fullscreen: with page images off, nothing is loaded from websites', async () => {
  const requests = [];
  const watch = (r) => /^https:\/\//.test(r.url()) && requests.push(r.url());
  context.on('request', watch);
  await app(async (a) => { const v = await import('./js/vault.js'); a.settings = await v.setSettings({ previews: false }); a.refresh(); });
  await page.getByRole('button', { name: 'Thumbnails' }).click();
  await page.waitForSelector('.fs-grid .fs-card .tile-letter');
  await settle();
  assert.deepEqual(requests, []);
  assert.equal(await page.locator('.fs-grid img').count(), 0);
  context.off('request', watch);
  await page.getByRole('button', { name: 'List' }).click();
  await app(async (a) => { const v = await import('./js/vault.js'); a.settings = await v.setSettings({ previews: true }); a.refresh(); });
});

await test('Fullscreen: a bookmark saved in another tab appears without a refresh', async () => {
  const other = await context.newPage();
  await other.goto(`chrome-extension://${id}/popup.html`);
  await other.waitForSelector('.tabs');
  await other.evaluate(async () => {
    const { app } = await import('./js/app.js');
    app.data.bookmarks.push({ id: 'live-1', title: 'Saved elsewhere', url: 'https://live.example.com/', folderId: app.data.folders[0].id, createdAt: Date.now() });
    await app.persist();
  });
  await other.close();
  await page.locator('.fs-rows .fs-row', { hasText: 'Saved elsewhere' }).waitFor({ timeout: 3000 });
  await app(async (a) => { a.data.bookmarks = a.data.bookmarks.filter((b) => b.id !== 'live-1'); await a.persist(); a.refresh(); });
});

await test('Fullscreen: links open in the window fullscreen was opened from', async () => {
  const [a, b] = await page.evaluate(async () => Promise.all([chrome.windows.create({ url: 'about:blank' }), chrome.windows.create({ url: 'about:blank' })]).then((w) => w.map((x) => x.id)));
  await page.goto(`chrome-extension://${id}/popup.html?tab&full&from=${a}`);
  await page.waitForSelector('.fs-table');
  await page.evaluate((w) => chrome.windows.update(w, { focused: true }), b);
  const before = await page.evaluate((w) => chrome.tabs.query({ windowId: w }).then((t) => t.length), a);
  await app(async (x) => x.open(x.data.bookmarks[0], 'normal'));
  await settle(300);
  assert.equal(await page.evaluate((w) => chrome.tabs.query({ windowId: w }).then((t) => t.length), a), before + 1);
  await page.evaluate(([x, y]) => Promise.all([chrome.windows.remove(x), chrome.windows.remove(y)]), [a, b]);
  await page.goto(`chrome-extension://${id}/popup.html?tab&full`);
  await page.waitForSelector('.fs-table');
});

await test('Fullscreen from an incognito window opens links in incognito, without changing your default', async () => {
  const before = await app((a) => a.data.prefs.openMode);
  await page.goto(`chrome-extension://${id}/popup.html?tab&full&incognito`);
  await page.waitForSelector('.fs-table');
  assert.equal(await app((a) => a.mode), 'incognito');
  assert.equal(await page.getByRole('radio', { name: 'Incognito' }).getAttribute('aria-checked'), 'true');
  await app((a) => a.setMode('normal'));
  assert.equal(await app((a) => a.data.prefs.openMode), before);
  await page.goto(`chrome-extension://${id}/popup.html?tab&full`);
  await page.waitForSelector('.fs-table');
});

await test('Fullscreen: Settings and Add bookmark open inside the sidebar layout', async () => {
  await page.locator('.fs-nav .fs-side-item', { hasText: 'Settings' }).click();
  await page.waitForSelector('.fs-pane .section');
  assert.equal(await page.locator('.fs-side').count(), 1);
  assert.equal(await page.locator('.fs-pane').getByRole('button', { name: 'Back', exact: true }).count(), 0);
  await page.locator('.fs-nav .fs-side-item', { hasText: 'Bookmarks' }).click();
  await button('Add bookmark').click();
  await page.waitForSelector('.fs-pane form');
  assert.equal(await page.locator('.fs-pane .bar-title').innerText(), 'Add bookmark');
  await page.locator('.fs-nav .fs-side-item', { hasText: 'Bookmarks' }).click();
  await page.waitForSelector('.fs-table');
});

await test('Fullscreen: a chosen folder is marked lighter than the section', async () => {
  const folder = page.locator('.fs-folders .fs-side-item.folder').nth(1);
  await folder.click();
  await page.waitForSelector('.fs-folders .fs-side-item.folder.on');
  const [section, chosen] = await Promise.all([
    page.locator('.fs-nav .fs-side-item.on').evaluate((el) => getComputedStyle(el).backgroundColor),
    page.locator('.fs-folders .fs-side-item.on').evaluate((el) => getComputedStyle(el).backgroundColor)
  ]);
  assert.notEqual(section, chosen);
  await page.locator('.fs-folders .fs-side-item.folder').first().click();
});

await test('Fullscreen: Notes shows the list beside the open note', async () => {
  await page.locator('.fs-nav .fs-side-item', { hasText: 'Notes' }).click();
  await page.waitForSelector('.fs-notes');
  await button('New note').click();
  await page.getByLabel('Title').fill('Fullscreen note');
  await page.getByLabel('Note', { exact: true }).fill('Written wide');
  await page.waitForFunction(() => document.body.innerText.includes('Saved · encrypted'), null, { timeout: 5000 });
  await page.locator('.fs-nav .fs-side-item', { hasText: 'Notes' }).click();
  await page.locator('.fs-note-item', { hasText: 'Fullscreen note' }).click();
  assert.equal(await page.getByLabel('Title').inputValue(), 'Fullscreen note');
  assert.equal(await page.getByRole('button', { name: 'Back to notes' }).count(), 0);
  await app(async (a) => { a.data.notes = a.data.notes.filter((n) => n.title !== 'Fullscreen note'); await a.persist(); });
  await page.locator('.fs-nav .fs-side-item', { hasText: 'Bookmarks' }).click();
  await page.waitForSelector('.fs-table');
});

await test('Fullscreen: an empty folder explains itself and offers Add bookmark', async () => {
  await page.locator('.fs-folders .fs-side-item', { hasText: 'Planning' }).click();
  await waitText('Nothing in Planning yet');
  assert.equal(await page.locator('.fs-header').isVisible(), false);
  await button('Add bookmark').last().click();
  assert.equal(await page.getByRole('radio', { name: /^Planning/ }).getAttribute('aria-checked'), 'true');
  await page.locator('.fs-side-item', { hasText: 'All bookmarks' }).click();
  await page.waitForSelector('.fs-table');
});

await test('Fullscreen: sort menu, and dragging a card in My order', async () => {
  await page.getByRole('button', { name: 'Thumbnails' }).click();
  await page.locator('.fs-head .sort-btn').click();
  await page.getByRole('menuitemradio', { name: 'My order' }).click();
  await settle();
  assert.match(await page.locator('.fs-head .muted').innerText(), /your order · drag to rearrange/);
  const titles = () => page.locator('.fs-card .clamp').allInnerTexts();
  const before = await titles();
  await page.getByRole('button', { name: `Move ${before[0]}` }).dragTo(page.locator('.fs-card').nth(2), { targetPosition: { x: 200, y: 60 } });
  await settle();
  assert.deepEqual((await titles()).slice(0, 3), [before[1], before[2], before[0]]);
  await page.locator('.fs-head .sort-btn').click();
  await page.getByRole('menuitemradio', { name: 'Recently opened' }).click();
  await settle();
  assert.equal(await page.locator('.fs-card .grip').count(), 0);
});

await test('Fullscreen: locking elsewhere locks the fullscreen window', async () => {
  const full = page;
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.waitForSelector('.tabs');
  await popup.getByRole('button', { name: 'Lock now' }).click();
  await full.waitForSelector('text=Enter your passphrase to open', { timeout: 2000 });
  assert.equal(await full.locator('.fs-table').count(), 0);
  assert.equal(await full.locator('.fs-side').count(), 0, 'no folder names while locked');
  assert.equal(await full.locator('.fs-center').count(), 1);
  await popup.close();
  await open();
  await unlock(REAL);
});

async function preview(html, base = 'https://site.test/articles/one') {
  return page.evaluate(async ([markup, url]) => {
    const { findPreview, cleanPreview, resolvePreview } = await import('./js/preview.js');
    const doc = new DOMParser().parseFromString(markup, 'text/html');
    const saved = cleanPreview(findPreview(doc, url));
    return { ...((await resolvePreview(saved, { title: 'test', wait: 3000 })) || {}), icon: saved.icon };
  }, [html, base]);
}

await test('Preview: og:image wins, and the largest of several is used', async () => {
  const p = await preview(`
    <meta property="og:image" content="https://img.test/mid.png">
    <meta property="og:image" content="https://img.test/big.png">
    <meta name="twitter:image" content="https://img.test/mid.png">`);
  assert.deepEqual([p.url, p.width, p.height, p.sourceTag, p.isHighRes], ['https://img.test/big.png', 1812, 978, 'og:image', true]);
});

await test('Preview: a too-small og:image falls back to the Twitter image', async () => {
  const p = await preview(`
    <meta property="og:image" content="https://img.test/small.png">
    <meta property="twitter:image:src" content="https://img.test/mid.png">`);
  assert.deepEqual([p.url, p.sourceTag], ['https://img.test/mid.png', 'twitter:image']);
});

await test('Preview: JSON-LD @graph with an ImageObject', async () => {
  const p = await preview(`<script type="application/ld+json">
    {"@context":"https://schema.org","@graph":[{"@type":"WebPage","primaryImageOfPage":{"@type":"ImageObject","url":"https://img.test/big.png"}}]}
  </script>`);
  assert.deepEqual([p.url, p.sourceTag], ['https://img.test/big.png', 'json-ld']);
});

await test('Preview: image_src link, with a relative address made absolute', async () => {
  const p = await preview('<link rel="image_src" href="//img.test/mid.png">');
  assert.deepEqual([p.url, p.sourceTag], ['https://img.test/mid.png', 'image_src']);
});

await test('Preview: largest page image, skipping logos, SVGs and data images', async () => {
  const p = await preview(`
    <img src="https://img.test/big.png" class="site-logo" width="2000" height="900">
    <img src="data:image/png;base64,AAAA" width="3000" height="3000">
    <img src="/chart.svg" width="2500" height="2500">
    <img src="http://img.test/mid.png" width="1200" height="900">`);
  assert.deepEqual([p.url, p.sourceTag], ['https://img.test/mid.png', 'img']);
});

await test('Preview: no image keeps just the site icon', async () => {
  const p = await preview(`
    <link rel="icon" href="/favicon.png" sizes="32x32">
    <link rel="apple-touch-icon" href="/touch.png" sizes="180x180">
    <meta property="og:image" content="https://img.test/missing.png">`);
  assert.equal(p.url, undefined);
  assert.equal(p.icon, 'https://site.test/touch.png');
});

await test('Preview: unsafe or unknown values are dropped before saving', async () => {
  const clean = await page.evaluate(async () => {
    const { cleanPreview } = await import('./js/preview.js');
    return [
      cleanPreview({ url: 'javascript:alert(1)', width: 10 }),
      cleanPreview({ url: 'https://img.test/a.png', width: -5, height: 'x', sourceTag: 'evil', isHighRes: 'yes', icon: 'http://x/y.png' })
    ];
  });
  assert.deepEqual(clean[0], { candidates: [], icon: null, checked: true });
  assert.deepEqual(clean[1], { candidates: [{ url: 'https://img.test/a.png', source: null }], icon: null });
});

// Save all tabs. Chrome's permission prompt and real windows can't be driven
// from a test, so the page gets stand-ins for the few chrome.* calls involved.
const TAB_FIXTURES = [
  { title: 'chrome.tabs API', url: 'https://developer.chrome.com/docs/extensions/reference/api/tabs', active: true },
  { title: 'SubtleCrypto: encrypt()', url: 'https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt' },
  { title: 'tuckmark: pull requests', url: 'https://github.com/sharad2802/tuckmark/pulls' },
  { title: 'Extensions', url: 'chrome://extensions/' },
  { title: 'tuckmark: pull requests', url: 'https://github.com/sharad2802/tuckmark/pulls' }
];

const fakeTabs = (opts) => page.evaluate(({ granted, answer, tabs, windows }) => {
  window.__tabs = { granted, answer, asked: 0, created: null };
  const t = window.__tabs;
  chrome.permissions.contains = async () => t.granted;
  chrome.permissions.request = async () => { t.asked += 1; t.granted = t.answer; return t.answer; };
  chrome.tabs.query = async () => tabs.map((x, i) => ({ id: i + 1, ...x }));
  chrome.windows.getAll = async () => windows || [];
  chrome.windows.create = async (o) => { t.created = o; return { id: 900 }; };
  chrome.extension.isAllowedIncognitoAccess = async () => true;
}, { granted: false, answer: true, tabs: TAB_FIXTURES, ...opts });

const tabState = () => page.evaluate(() => window.__tabs);
const strip = () => page.locator('.tab-strip');
const stripText = () => strip().innerText();
const tabsFolder = () => app((a) => a.data.folders.find((f) => f.tabs) || null);
const repaint = async () => { await app((a) => a.refresh()); await settle(); };
async function openUnlocked() {
  await open();
  for (const p of [NEXT, REAL]) if (await app((a) => a.view === 'unlock')) await unlock(p);
  await page.waitForSelector('.tabs');
}

await test('Save all tabs: the strip sits above the footer, and the first click explains before Chrome asks', async () => {
  await openUnlocked();
  await fakeTabs({});
  await repaint();
  assert.match(await stripText(), /Tabs open in this window/);
  const order = await page.evaluate(() => {
    const s = document.querySelector('.tab-strip');
    return [s.previousElementSibling?.className, s.nextElementSibling?.tagName];
  });
  assert.deepEqual(order, ['list', 'FOOTER']);
  const before = (await data()).bookmarks.length;
  await strip().getByRole('button', { name: 'Save all' }).click();
  await page.getByRole('dialog').waitFor();
  assert.match(await page.getByRole('dialog').innerText(), /Read your browsing history/);
  await page.getByRole('button', { name: 'Not now' }).click();
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal((await tabState()).asked, 0, 'Not now never asks Chrome');
  assert.equal((await data()).bookmarks.length, before);
});

await test('Save all tabs: declining in Chrome saves nothing and offers Try again', async () => {
  await page.evaluate(() => { window.__tabs.answer = false; });
  const before = (await data()).bookmarks.length;
  await strip().getByRole('button', { name: 'Save all' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await waitText('Tabs not saved');
  assert.match(await stripText(), /You didn’t allow access to tabs/);
  assert.ok(await strip().getByRole('button', { name: 'Try again' }).isVisible());
  assert.equal((await data()).bookmarks.length, before);
  assert.equal(await tabsFolder(), null);
});

await test('Save all tabs: allowing saves each web tab once into a new folder, and it opens', async () => {
  await page.evaluate(() => { window.__tabs.answer = true; });
  await strip().getByRole('button', { name: 'Try again' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await waitText('Saved 3 tabs');
  const folder = await tabsFolder();
  const day = await page.evaluate(() => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' }));
  assert.equal(folder.name, `Tabs · ${day}`);
  assert.equal(folder.tabs.total, 5);
  const saved = (await data()).bookmarks.filter((b) => b.folderId === folder.id);
  assert.deepEqual(saved.map((b) => b.title).sort(), ['SubtleCrypto: encrypt()', 'chrome.tabs API', 'tuckmark: pull requests']);
  assert.match(await stripText(), new RegExp(`to Tabs · ${day}`));
  assert.ok(await page.locator('.chip.on', { hasText: folder.name }).isVisible(), 'the new folder is selected');
  assert.match(await page.locator('.session-head').innerText(), /3 of 5 tabs/);
  assert.equal(await page.locator('.row').count(), 3);
});

await test('Save all tabs: Rename changes the folder name in place', async () => {
  await strip().getByRole('button', { name: 'Rename' }).click();
  await strip().getByLabel('Folder name').fill('Extension research');
  await strip().getByRole('button', { name: 'Done' }).click();
  await settle();
  assert.equal((await tabsFolder()).name, 'Extension research');
  assert.match(await stripText(), /to Extension research/);
});

await test('Save all tabs: Undo removes the folder and every bookmark in it, for sync too', async () => {
  const folder = await tabsFolder();
  await strip().getByRole('button', { name: 'Undo' }).click();
  await settle();
  const d = await data();
  assert.equal(d.folders.some((f) => f.id === folder.id), false);
  assert.equal(d.bookmarks.some((b) => b.folderId === folder.id), false);
  assert.ok(d.deleted[folder.id], 'the folder is recorded as deleted');
  assert.match(await stripText(), /3 tabs open in this window/);
});

await test('Save all tabs: a quick second click saves only once', async () => {
  const button = strip().getByRole('button', { name: 'Save all' });
  await button.click();
  await page.evaluate(() => document.querySelector('.tab-strip .btn.solid')?.click());
  await waitText('Saved 3 tabs');
  await settle();
  assert.equal((await data()).folders.filter((f) => f.tabs).length, 1);
});

await test('Save all tabs: reopened with the same tabs, it says they are saved instead of offering Save', async () => {
  const folder = await tabsFolder();
  await openUnlocked();
  await fakeTabs({ granted: true });
  await repaint();
  assert.match(await stripText(), new RegExp(`All 3 tabs are saved\\s+in ${folder.name}`));
  assert.equal(await strip().getByRole('button', { name: 'Save all' }).count(), 0);
  await strip().getByRole('button', { name: 'Open folder' }).click();
  await settle();
  assert.ok(await page.locator('.chip.on', { hasText: folder.name }).isVisible());
});

await test('Save all tabs: Open all opens the folder in one new window, in the chosen mode', async () => {
  const incognito = await app((a) => a.mode === 'incognito');
  await page.locator('.session-head').getByRole('button', { name: 'Open all 3' }).click();
  await settle();
  const { created } = await tabState();
  assert.equal(created.url.length, 3);
  assert.equal(created.incognito, incognito);
});

await test('Save all tabs: one web tab only, no strip', async () => {
  await fakeTabs({ granted: true, tabs: TAB_FIXTURES.slice(0, 1) });
  await repaint();
  assert.ok(await strip().isHidden());
});

async function openFull(windows, granted = true) {
  await openUnlocked();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`chrome-extension://${id}/popup.html?tab&full`);
  await page.waitForSelector('.fs-table');
  const self = await app((a) => a.win.id);
  await fakeTabs({ granted, windows: [{ id: self, tabs: [{ url: `chrome-extension://${id}/popup.html` }] }, ...windows] });
  await repaint();
}

const OTHER = [
  { id: 501, focused: true, incognito: false, tabs: TAB_FIXTURES.slice(0, 4).map((t, i) => ({ ...t, url: `${t.url}${i < 3 ? '?w=2' : ''}` })) },
  { id: 502, incognito: true, tabs: [{ title: 'Secret plan', url: 'https://plans.example/a', active: true }, { title: 'Another', url: 'https://plans.example/b' }] }
];

await test('Fullscreen: without access, Save tabs explains first in a centred dialog', async () => {
  await openFull(OTHER, false);
  assert.match(await stripText(), /Save your open tabs/);
  await strip().getByRole('button', { name: 'Save tabs' }).click();
  await page.getByRole('dialog').waitFor();
  const box = await page.getByRole('dialog').boundingBox();
  assert.ok(Math.abs(box.x + box.width / 2 - 720) < 4, 'centred');
  await page.getByRole('button', { name: 'Not now' }).click();
  assert.equal((await tabState()).asked, 0);
});

await test('Fullscreen: the strip under the top bar picks a window, hiding incognito titles', async () => {
  await openFull(OTHER);
  const top = await page.locator('.fs-top').boundingBox();
  const s = await strip().boundingBox();
  assert.ok(s.y > top.y + top.height - 1 && s.y < top.y + top.height + 24, 'right under the top bar');
  assert.match(await stripText(), /2 other windows/);
  assert.match(await stripText(), /chrome\.tabs API \+ 3 more\s+3 tabs/);
  await strip().getByRole('button', { name: /Window to save/ }).click();
  const menu = page.getByRole('menu', { name: 'Window to save' });
  assert.match(await menu.innerText(), /Incognito window\s+2 tabs\s+Titles stay hidden until you save/);
  assert.doesNotMatch(await menu.innerText(), /Secret plan/);
  await menu.getByRole('menuitemradio', { name: /Incognito window/ }).click();
  await strip().getByRole('button', { name: 'Save 2 tabs' }).click();
  await waitText('Saved 2 tabs to Incognito tabs');
  const folder = (await data()).folders.find((f) => f.name.startsWith('Incognito tabs'));
  assert.equal(await page.locator('.fs-title').innerText(), folder.name);
  assert.ok(await page.getByRole('button', { name: 'Open all 2' }).isVisible());
});

await test('Fullscreen: a window that is already saved shows Saved', async () => {
  await app((a) => { a.ui.tabs = { state: 'idle' }; a.refresh(); });
  await settle();
  await strip().getByRole('button', { name: /Window to save/ }).click();
  await page.getByRole('menu', { name: 'Window to save' }).getByRole('menuitemradio', { name: /Incognito window/ }).click();
  assert.ok(await strip().getByRole('button', { name: 'Saved' }).isDisabled());
});

await test('Fullscreen: no other windows hides the strip, and the close button hides it too', async () => {
  await openFull([]);
  assert.ok(await strip().isHidden());
  await openFull(OTHER);
  await strip().getByRole('button', { name: 'Hide this bar' }).click();
  await repaint();
  assert.ok(await strip().isHidden());
  await app(async (a) => {
    const ids = new Set(a.data.folders.filter((f) => f.tabs).map((f) => f.id));
    a.data.bookmarks = a.data.bookmarks.filter((b) => !ids.has(b.folderId));
    a.data.folders = a.data.folders.filter((f) => !ids.has(f.id));
    await a.persist();
  });
  await open();
  await page.setViewportSize({ width: 400, height: 640 });
});

// Get images: page images for bookmarks saved without one, in fullscreen Thumbnails.
const PAGES = {
  'https://a.test/with-image': '<html><head><meta property="og:image" content="https://img.test/big.png"></head><body onload="track()"><img src="x.png" onerror="fallback()"></body></html>',
  'https://a.test/no-image': '<html><head><link rel="icon" href="/favicon.png"></head></html>'
};

async function imagesSetup() {
  await openFull([]);
  await page.route(/^https:\/\/(a|b)\.test\//, (route) => {
    const body = PAGES[route.request().url()];
    route.fulfill(body
      ? { status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body }
      : { status: 200, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: 'not a page' });
  });
  await page.evaluate(() => {
    window.__img = { answer: false, asked: [], removed: [] };
    chrome.permissions.request = async (p) => { window.__img.asked.push(p.origins); return window.__img.answer; };
    chrome.permissions.remove = async (p) => { window.__img.removed.push(p.origins); return true; };
  });
  await app(async (a) => {
    const folder = { id: crypto.randomUUID(), name: 'Image test', createdAt: Date.now() };
    const mark = (title, url) => ({ id: crypto.randomUUID(), title, url, folderId: folder.id, createdAt: Date.now(), visits: 0 });
    a.data.folders.push(folder);
    a.data.bookmarks.push(mark('With image', 'https://a.test/with-image'), mark('No image', 'https://a.test/no-image'), mark('Down', 'https://b.test/down'));
    await a.persist();
    a.ui.folder = folder.id;
    a.ui.images = { state: 'idle' };
    a.settings.fullView = 'grid';
    a.refresh();
  });
  await settle();
}

const images = () => page.locator('.images-strip');

await test('Get images: Thumbnails says how many bookmarks have no image, for how many sites', async () => {
  await imagesSetup();
  assert.match(await images().innerText(), /3 bookmarks need a page image/);
  assert.match(await images().innerText(), /2 sites\. Chrome asks first, for those sites only/);
});

await test('Get images: declining in Chrome fetches nothing and offers Try again', async () => {
  await images().getByRole('button', { name: 'Get images' }).click();
  await waitText('Images not fetched');
  const state = await page.evaluate(() => window.__img);
  assert.deepEqual(state.asked, [['https://a.test/*', 'https://b.test/*']], 'asks for those two sites only');
  assert.equal((await data()).bookmarks.filter((b) => b.url.includes('.test/') && b.preview).length, 0);
});

await test('Get images: allowing fetches each page, saves what it finds, then gives the access back', async () => {
  await page.evaluate(() => { window.__img.answer = true; });
  await images().getByRole('button', { name: 'Try again' }).click();
  await waitText('Found 1 image');
  assert.match(await images().innerText(), /1 page had none, 1 site couldn’t be read\. They keep the site icon/);
  const marks = (await data()).bookmarks.filter((b) => b.url.includes('.test/'));
  const by = (u) => marks.find((b) => b.url === u);
  assert.equal(by('https://a.test/with-image').preview.candidates[0].url, 'https://img.test/big.png');
  assert.equal(by('https://a.test/with-image').preview.candidates[0].source, 'og:image');
  assert.equal(by('https://a.test/no-image').preview.icon, 'https://a.test/favicon.png');
  assert.equal(by('https://b.test/down').preview, undefined, 'a site that fails is left as it was');
  assert.deepEqual((await page.evaluate(() => window.__img)).removed, [['https://a.test/*', 'https://b.test/*']]);
});

await test('Get images: only in Thumbnails, and never with page images turned off', async () => {
  await app((a) => {
    const id = a.data.folders.find((f) => f.name === 'Image test').id;
    a.data.bookmarks.push({ id: crypto.randomUUID(), title: 'New', url: 'https://a.test/new', folderId: id, createdAt: Date.now(), visits: 0 });
    a.ui.images = { state: 'idle' };
    a.refresh();
  });
  await settle();
  assert.match(await images().innerText(), /1 bookmark needs a page image/, 'pages already tried this session are not offered again');
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await settle();
  assert.ok(await images().isHidden());
  await page.getByRole('button', { name: 'Thumbnails', exact: true }).click();
  await app((a) => { a.settings.previews = false; a.refresh(); });
  await settle();
  assert.ok(await images().isHidden());
  await app(async (a) => {
    a.settings.previews = true;
    const id = a.data.folders.find((f) => f.name === 'Image test').id;
    a.data.bookmarks = a.data.bookmarks.filter((b) => b.folderId !== id);
    a.data.folders = a.data.folders.filter((f) => f.id !== id);
    a.ui.folder = 'all';
    await a.persist();
  });
  await page.unroute(/^https:\/\/(a|b)\.test\//);
  await open();
  await page.setViewportSize({ width: 400, height: 640 });
});

await test('Preview: at most three image addresses are kept, and older entries are trimmed on unlock', async () => {
  const kept = await page.evaluate(async () => {
    const { cleanPreview, compactPreviews } = await import('./js/preview.js');
    const six = Array.from({ length: 6 }, (_, i) => ({ url: `https://img.test/${i}.png`, source: 'img', width: 1200, height: 630 }));
    const data = { bookmarks: [{ preview: { candidates: six, icon: 'https://site.test/icon.png' } }, { title: 'none' }] };
    return [cleanPreview({ candidates: six }).candidates.length, compactPreviews(data), data.bookmarks[0].preview, compactPreviews(data)];
  });
  assert.equal(kept[0], 3);
  assert.equal(kept[1], true);
  assert.deepEqual(kept[2], { candidates: [0, 1, 2].map((i) => ({ url: `https://img.test/${i}.png`, source: 'img' })), icon: 'https://site.test/icon.png' });
  assert.equal(kept[3], false, 'already trimmed entries are left alone');
});

// Folders: rename and delete.
async function folderSetup(name, bookmarks = 2, notes = 1) {
  return app(async (a, [name, nb, nn]) => {
    const f = { id: crypto.randomUUID(), name, createdAt: Date.now() };
    a.data.folders.push(f);
    for (let i = 0; i < nb; i++) a.data.bookmarks.push({ id: crypto.randomUUID(), title: `${name} page ${i}`, url: `https://${name.toLowerCase()}.example/${i}`, folderId: f.id, createdAt: Date.now(), visits: 0 });
    for (let i = 0; i < nn; i++) a.data.notes.push({ id: crypto.randomUUID(), title: `${name} note ${i}`, body: 'x', folderId: f.id, updatedAt: Date.now() });
    await a.persist();
    a.ui.folder = f.id;
    a.refresh();
    return f.id;
  }, [name, bookmarks, notes]);
}
const inFolder = (fid) => app((a, fid) => ({
  folder: a.data.folders.find((f) => f.id === fid) || null,
  bookmarks: a.data.bookmarks.filter((b) => b.folderId === fid).length,
  notes: a.data.notes.filter((n) => n.folderId === fid).length,
  deleted: Boolean(a.data.deleted?.[fid])
}), fid);
const folderLine = () => page.locator('.folder-head');

await test('Folders: the line under the chips names the folder, with Rename and Delete under ⋯', async () => {
  await openUnlocked();
  await folderSetup('Work2');
  await settle();
  assert.match(await folderLine().innerText(), /Work2 · 2 bookmarks and 1 note/);
  await folderLine().getByRole('button', { name: 'Actions for folder Work2' }).click();
  const menu = page.getByRole('menu', { name: 'Actions for folder Work2' });
  assert.deepEqual(await menu.getByRole('menuitem').allInnerTexts(), ['Rename folder', 'Delete folder']);
});

await test('Folders: Rename folder renames it in place', async () => {
  await page.getByRole('menuitem', { name: 'Rename folder' }).click();
  await page.getByLabel('New name for Work2').fill('Projects2');
  await page.getByLabel('New name for Work2').press('Enter');
  await settle();
  assert.match(await folderLine().innerText(), /Projects2 · 2 bookmarks and 1 note/);
  assert.ok(await page.locator('.chip.on', { hasText: 'Projects2' }).isVisible());
});

await test('Folders: deleting asks, moves bookmarks and notes, and Undo brings it all back', async () => {
  const target = await app(async (a) => { const f = { id: crypto.randomUUID(), name: 'Target2', createdAt: Date.now() }; a.data.folders.push(f); await a.persist(); return f.id; });
  const fid = await app((a) => a.data.folders.find((f) => f.name === 'Projects2').id);
  await app((a, fid) => { a.ui.folder = fid; a.refresh(); }, fid);
  await settle();
  await folderLine().getByRole('button', { name: /Actions for folder/ }).click();
  await page.getByRole('menuitem', { name: 'Delete folder' }).click();
  const dialog = page.getByRole('dialog');
  assert.match(await dialog.innerText(), /Delete the folder “Projects2”\?\s+It has 2 bookmarks and 1 note\. What should happen to them\?/);
  assert.ok(await dialog.getByRole('radio', { name: 'Move them to' }).isChecked());
  await dialog.getByRole('combobox', { name: 'Folder to move them to' }).selectOption({ label: 'Target2' });
  await dialog.getByRole('button', { name: 'Delete folder' }).click();
  await waitText('Deleted “Projects2”. 2 bookmarks and 1 note moved to Target2.');
  assert.deepEqual(await inFolder(fid), { folder: null, bookmarks: 0, notes: 0, deleted: true });
  assert.deepEqual(await inFolder(target), { folder: (await inFolder(target)).folder, bookmarks: 2, notes: 1, deleted: false });
  assert.ok(await page.locator('.chip.on', { hasText: 'Target2' }).isVisible(), 'the folder they moved to opens');
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await settle();
  const back = await inFolder(fid);
  assert.equal(back.folder.name, 'Projects2');
  assert.deepEqual([back.bookmarks, back.notes, back.deleted], [2, 1, false]);
  assert.equal((await inFolder(target)).bookmarks, 0);
});

await test('Folders: Delete them too removes the folder and what was in it', async () => {
  const fid = await app((a) => a.data.folders.find((f) => f.name === 'Projects2').id);
  const ids = await app((a, fid) => [...a.data.bookmarks, ...a.data.notes].filter((x) => x.folderId === fid).map((x) => x.id), fid);
  await folderLine().getByRole('button', { name: /Actions for folder/ }).click();
  await page.getByRole('menuitem', { name: 'Delete folder' }).click();
  await page.getByRole('dialog').getByRole('radio', { name: 'Delete them too' }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete folder' }).click();
  await waitText('Deleted “Projects2” and its 2 bookmarks and 1 note.');
  const left = await app((a, ids) => [...a.data.bookmarks, ...a.data.notes].filter((x) => ids.includes(x.id)).length, ids);
  assert.equal(left, 0);
  assert.ok(await app((a, ids) => ids.every((i) => a.data.deleted[i]), ids), 'recorded as deleted, for sync');
});

await test('Folders: an empty folder is deleted straight away, with Undo', async () => {
  await folderSetup('Empty2', 0, 0);
  await settle();
  assert.match(await folderLine().innerText(), /Empty2 · Empty/);
  await folderLine().getByRole('button', { name: /Actions for folder/ }).click();
  await page.getByRole('menuitem', { name: 'Delete folder' }).click();
  await waitText('Deleted “Empty2”.');
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await app((a) => a.data.folders.some((f) => f.name === 'Empty2')), false);
});

await test('Folders: with only one folder, the dialog says its items go too', async () => {
  const fid = await folderSetup('Solo2', 1, 0);
  await app((a, fid) => { a.__folders = a.data.folders; a.data.folders = a.data.folders.filter((f) => f.id === fid); a.refresh(); }, fid);
  await settle();
  await folderLine().getByRole('button', { name: /Actions for folder/ }).click();
  await page.getByRole('menuitem', { name: 'Delete folder' }).click();
  assert.match(await page.getByRole('dialog').innerText(), /It has 1 bookmark, and it's your only folder, so they'll be deleted too/);
  assert.equal(await page.getByRole('dialog').getByRole('radio').count(), 0);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await app((a) => { a.data.folders = a.__folders; delete a.__folders; a.refresh(); });
});

await test('Fullscreen: ⋯ on a sidebar folder offers the same Delete folder dialog, centred', async () => {
  await openFull([]);
  const row = page.locator('.fs-folder-row', { hasText: 'Solo2' });
  await row.hover();
  await row.getByRole('button', { name: 'Actions for folder Solo2' }).click();
  await page.getByRole('menuitem', { name: 'Delete folder' }).click();
  const box = await page.getByRole('dialog').boundingBox();
  assert.ok(Math.abs(box.x + box.width / 2 - 720) < 4, 'centred');
  await page.getByRole('dialog').getByRole('button', { name: 'Delete folder' }).click();
  await waitText('Solo2');
  assert.equal(await app((a) => a.data.folders.some((f) => f.name === 'Solo2')), false);
  await app(async (a) => { a.data.folders = a.data.folders.filter((f) => f.name !== 'Target2'); await a.persist(); });
});

await test('Settings: Open tabs shows tab access, and Remove access gives it back', async () => {
  await openUnlocked();
  await page.evaluate(() => {
    window.__perm = { granted: true, removed: 0 };
    chrome.permissions.contains = async () => window.__perm.granted;
    chrome.permissions.remove = async () => { window.__perm.removed += 1; window.__perm.granted = false; return true; };
  });
  await app((a) => a.go('settings'));
  await waitText('Read open tabs');
  assert.match(await text(), /Allowed\. Save all tabs reads titles and addresses only when you press Save/);
  await button('Remove access').click();
  await waitText('Not allowed. Chrome asks the first time you press Save all');
  assert.equal(await page.evaluate(() => window.__perm.removed), 1);
});

await test('Settings: turning off the Save tabs bar hides it in fullscreen for good', async () => {
  await page.getByRole('switch', { name: 'Save tabs bar in fullscreen' }).click();
  await settle();
  await openFull(OTHER);
  assert.ok(await strip().isHidden());
  await app(async (a) => { const { setSettings } = await import('./js/vault.js'); a.settings = await setSettings({ tabStrip: true }); a.refresh(); });
  await settle();
  assert.ok(await strip().isVisible());
  await open();
  await page.setViewportSize({ width: 400, height: 640 });
});

await test('Save all tabs: the tab you are on gets its page image while saving', async () => {
  await openUnlocked();
  await fakeTabs({ granted: true, tabs: [{ title: 'Here', url: 'https://here.example/a', active: true }, { title: 'There', url: 'https://there.example/b' }] });
  await app((a) => {
    a.tab = { id: 1, url: 'https://here.example/a', title: 'Here' };
    a.previewFor = async (url) => (url === a.tab.url ? { candidates: [{ url: 'https://img.test/here.png', source: 'og:image' }], icon: null } : null);
    a.ui.tabs = { state: 'idle' };
    a.refresh();
  });
  await settle();
  await strip().getByRole('button', { name: 'Save all' }).click();
  await waitText('Saved 2 tabs');
  const saved = await app((a) => a.data.bookmarks.filter((b) => /^https:\/\/(here|there)\.example\//.test(b.url)).map((b) => [b.title, b.preview?.candidates?.[0]?.url || null]));
  assert.deepEqual(saved.sort(), [['Here', 'https://img.test/here.png'], ['There', null]]);
  await strip().getByRole('button', { name: 'Undo' }).click();
  await settle();
});

await test('Preview: when no big image loads, a smaller one still beats the site icon', async () => {
  const p = await preview(`
    <meta property="og:image" content="https://img.test/gone.png">
    <meta property="twitter:image" content="https://img.test/small.png">
    <link rel="icon" href="/favicon.png">`);
  assert.deepEqual([p.url, p.sourceTag, p.small], ['https://img.test/small.png', 'twitter:image', true]);
});

await test('Preview: a video poster is used when a page has no image tags', async () => {
  const p = await preview('<video poster="https://img.test/big.png"></video><img src="https://img.test/mid.png" width="640" height="360">');
  assert.deepEqual([p.url, p.sourceTag], ['https://img.test/big.png', 'poster']);
});

await test('Preview: image addresses in a page’s player settings, with escaped slashes', async () => {
  const p = await preview('<script>var flashvars = {"image_url":"https:\\/\\/img.test\\/big.png","quality":"720"};</script>');
  assert.deepEqual([p.url, p.sourceTag], ['https://img.test/big.png', 'script']);
});

await test('Preview: lazy images in data- attributes and srcset are read past placeholders', async () => {
  const lazy = await preview('<img src="data:image/gif;base64,R0lGOD" data-mediumthumb="https://img.test/big.png" width="640" height="360">');
  assert.equal(lazy.url, 'https://img.test/big.png');
  const set = await preview('<img src="/blank.gif" srcset="https://img.test/small.png 320w, https://img.test/big.png 1600w" width="640" height="360">');
  assert.equal(set.url, 'https://img.test/big.png');
});

await test('Get images: a page that asks for a browser check offers Retry with cookies', async () => {
  await openFull([]);
  await context.addCookies([{ name: 'passed', value: '1', domain: 'c.test', path: '/', secure: true, sameSite: 'None' }]); // stands in for real site access, which sends the site's own cookies
  await page.route(/^https:\/\/c\.test\//, (route) => {
    const cookie = route.request().headers().cookie || '';
    route.fulfill({
      status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': route.request().headers().origin || '*', 'access-control-allow-credentials': 'true' },
      body: cookie.includes('passed=1')
        ? '<html><head><title>Video</title></head><body><video poster="https://img.test/big.png"></video></body></html>'
        : '<html><head><script>function leastFactor(n) { return n; } document.cookie = "passed=1"; location.reload();</script></head></html>'
    });
  });
  await page.evaluate(() => {
    chrome.permissions.request = async () => true;
    chrome.permissions.remove = async () => true;
  });
  const ids = await app(async (a) => {
    const f = { id: crypto.randomUUID(), name: 'Check test', createdAt: Date.now() };
    const mark = (title, url, preview) => ({ id: crypto.randomUUID(), title, url, folderId: f.id, createdAt: Date.now(), visits: 0, ...(preview && { preview }) });
    const marks = [mark('Checked', 'https://c.test/one'), mark('Tried before', 'https://c.test/two', { candidates: [], icon: null, checked: true })];
    a.data.folders.push(f);
    a.data.bookmarks.push(...marks);
    await a.persist();
    Object.assign(a.ui, { folder: f.id, images: { state: 'idle' } });
    a.settings.fullView = 'grid';
    a.refresh();
    return marks.map((m) => m.id);
  });
  await settle();
  assert.match(await images().innerText(), /2 bookmarks need a page image/, 'a page an older finder found nothing on is offered again');
  await images().getByRole('button', { name: 'Get images' }).click();
  await images().getByRole('button', { name: 'Retry with cookies' }).waitFor();
  assert.match(await images().innerText(), /2 pages asked for a browser check first\. Retrying uses this browser’s cookies for those sites, as when you visit/);
  await images().getByRole('button', { name: 'Retry with cookies' }).click();
  await page.locator('.images-strip', { hasText: 'Found 2 images' }).waitFor();
  const found = await app((a, ids) => ids.map((id) => a.data.bookmarks.find((b) => b.id === id).preview), ids);
  assert.deepEqual(found.map((p) => [p.candidates[0].url, p.candidates[0].source, p.v]), [['https://img.test/big.png', 'poster', 2], ['https://img.test/big.png', 'poster', 2]]);
  await app(async (a) => {
    const id = a.data.folders.find((f) => f.name === 'Check test').id;
    a.data.bookmarks = a.data.bookmarks.filter((b) => b.folderId !== id);
    a.data.folders = a.data.folders.filter((f) => f.id !== id);
    a.ui.folder = 'all';
    await a.persist();
  });
  await page.unroute(/^https:\/\/c\.test\//);
  await context.clearCookies({ domain: 'c.test' });
  await open();
  await page.setViewportSize({ width: 400, height: 640 });
});

await test('Preview: one image of each kind comes first, so a card falls back kind by kind before the icon', async () => {
  const kept = await page.evaluate(async () => {
    const { cleanPreview } = await import('./js/preview.js');
    const c = (source, name) => ({ source, url: `https://img.test/${name}.png` });
    return cleanPreview({ candidates: [c('og:image', 'og1'), c('og:image', 'og2'), c('poster', 'poster'), c('script', 'script'), c('img', 'page')], icon: 'https://site.test/icon.png' });
  });
  assert.deepEqual(kept.candidates.map((x) => x.source), ['og:image', 'poster', 'script']);
  assert.equal(kept.icon, 'https://site.test/icon.png');
});

await test('Get images: a card whose image stopped loading gets the new one first, and keeps the old one behind it', async () => {
  await openFull([]);
  await page.route(/^https:\/\/a\.test\//, (route) => route.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: '<html><head><title>A</title><meta property="og:image" content="https://img.test/big.png"></head></html>' }));
  await page.evaluate(() => { chrome.permissions.request = async () => true; chrome.permissions.remove = async () => true; });
  const id = await app(async (a) => {
    const f = { id: crypto.randomUUID(), name: 'Chain test', createdAt: Date.now() };
    const b = { id: crypto.randomUUID(), title: 'Stale', url: 'https://a.test/stale', folderId: f.id, createdAt: Date.now(), visits: 0, preview: { candidates: [{ url: 'https://img.test/gone.png', source: 'og:image' }], icon: null, v: 2 } };
    a.data.folders.push(f);
    a.data.bookmarks.push(b);
    await a.persist();
    Object.assign(a.ui, { folder: f.id, images: { state: 'idle' } });
    a.settings.fullView = 'grid';
    a.refresh();
    return b.id;
  });
  await page.locator('.images-strip', { hasText: '1 bookmark needs a page image' }).waitFor();
  await images().getByRole('button', { name: 'Get images' }).click();
  await page.locator('.images-strip', { hasText: 'Found 1 image' }).waitFor();
  const urls = await app((a, id) => a.data.bookmarks.find((b) => b.id === id).preview.candidates.map((c) => c.url), id);
  assert.deepEqual(urls, ['https://img.test/big.png', 'https://img.test/gone.png']);
  await page.unroute(/^https:\/\/a\.test\//);
});

await test('Get images: still blocked after Retry with cookies, it says to open the site first', async () => {
  await page.route(/^https:\/\/c\.test\//, (route) => route.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': route.request().headers().origin || '*', 'access-control-allow-credentials': 'true' }, body: '<html><head><script>function leastFactor(n) { return n; }</script></head></html>' }));
  await app(async (a) => {
    const f = a.data.folders.find((x) => x.name === 'Chain test');
    a.data.bookmarks.push({ id: crypto.randomUUID(), title: 'Checked', url: 'https://c.test/one', folderId: f.id, createdAt: Date.now(), visits: 0 });
    await a.persist();
    a.ui.images = { state: 'idle' };
    a.refresh();
  });
  await images().getByRole('button', { name: 'Get images' }).click();
  await images().getByRole('button', { name: 'Retry with cookies' }).click();
  await page.locator('.images-strip', { hasText: 'Still asked for a browser check' }).waitFor();
  assert.match(await images().innerText(), /Open the site once so Chrome passes it, then retry within a few minutes/);
  assert.ok(await images().getByRole('button', { name: 'Open site' }).isVisible());
  await page.unroute(/^https:\/\/c\.test\//);
  await app(async (a) => {
    const id = a.data.folders.find((f) => f.name === 'Chain test').id;
    a.data.bookmarks = a.data.bookmarks.filter((b) => b.folderId !== id);
    a.data.folders = a.data.folders.filter((f) => f.id !== id);
    a.ui.folder = 'all';
    await a.persist();
  });
  await open();
  await page.setViewportSize({ width: 400, height: 640 });
});

await test('No page errors during the whole run', async () => {
  assert.deepEqual(errors, [], JSON.stringify(errors));
});

await context.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed\n`);
process.exit(failed.length ? 1 : 0);
