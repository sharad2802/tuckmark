import { h, icon, SAVE_FAILED } from '../ui.js';
import { fetchPreview, cleanPreview, CHECK_PAGE, FINDER } from '../preview.js';
import { isWebUrl } from '../vault.js';

// Fullscreen Thumbnails: fetch page images for bookmarks saved without one.
// Chrome is asked for just those sites, and the access is handed back after.

const AT_ONCE = 4;
const tried = new Set();
const broken = new Set();
let redraw = null;

// Thumbnails report bookmarks whose saved images no longer load.
export function noteBroken(bookmark) {
  if (broken.has(bookmark.id) || tried.has(bookmark.id)) return;
  broken.add(bookmark.id);
  redraw?.();
}

// No image yet, images that stopped loading, or nothing found by an older finder.
const needsImage = (b) => isWebUrl(b.url) && !tried.has(b.id) && (!b.preview || broken.has(b.id)
  || (!b.preview.candidates?.length && (b.preview.v || 1) < FINDER));

const origin = (url) => `${new URL(url).origin}/*`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function imageStrip(app) {
  app.ui.images ||= { state: 'idle' };
  const ui = app.ui.images;
  const el = h('div', { class: 'images-strip', role: 'region', 'aria-label': 'Page images', hidden: true });
  let missing = [];

  const close = h('button', {
    type: 'button', class: 'icon-btn', 'aria-label': 'Hide this bar', title: 'Hide this bar until fullscreen opens again',
    onClick: () => { ui.hidden = true; el.hidden = true; }
  }, icon('close', 16));

  function paint(ic, tone, head, sub, ...actions) {
    el.hidden = false;
    el.setAttribute('role', ui.state === 'idle' ? 'region' : 'status');
    el.replaceChildren(...[
      h('span', { class: `strip-tile ${tone || ''}` }, icon(ic, 20)),
      h('span', { class: 'grow clip' }, h('span', { class: 'ellipsis block strong' }, head), h('small', { class: 'ellipsis block' }, sub)),
      ...actions,
      ui.state !== 'working' && close
    ].filter(Boolean));
  }

  function draw() {
    if (ui.hidden || !app.settings.previews) return (el.hidden = true);
    if (ui.state === 'working') return paint('image', '', `Getting images · ${ui.done} of ${ui.total}`, `From ${ui.sites}`);
    if (ui.state === 'finished') {
      const head = ui.found ? `Found ${plural(ui.found, 'image')}` : 'No new images found';
      if (ui.checks.length && ui.cookies) {
        const first = app.data.bookmarks.find((b) => b.id === ui.checks[0]);
        return paint('info', '', 'Still asked for a browser check',
          `The site’s check has expired for this browser. Open the site once so Chrome passes it, then retry within a few minutes.`,
          first && h('button', { type: 'button', class: 'btn small', onClick: () => app.open(first, 'normal') }, 'Open site'),
          h('button', { type: 'button', class: 'btn small solid', onClick: () => start(app.data.bookmarks.filter((b) => ui.checks.includes(b.id)), true) }, 'Retry with cookies'));
      }
      if (ui.checks.length) {
        return paint('info', '', head, `${plural(ui.checks.length, 'page')} asked for a browser check first. Retrying uses this browser’s cookies for ${ui.checks.length === 1 ? 'that site' : 'those sites'}, as when you visit.`,
          h('button', { type: 'button', class: 'btn small solid', onClick: () => start(app.data.bookmarks.filter((b) => ui.checks.includes(b.id)), true) }, 'Retry with cookies'));
      }
      const extra = [ui.none && `${plural(ui.none, 'page')} had none`, ui.failed && `${plural(ui.failed, 'site')} couldn’t be read`].filter(Boolean);
      return paint('check', 'ok', head,
        extra.length ? `${extra.join(', ')}. ${ui.none + ui.failed === 1 ? 'It keeps' : 'They keep'} the site icon.` : 'Every card now has its page image.');
    }
    if (ui.state === 'declined') {
      return paint('info', '', 'Images not fetched', 'You didn’t allow access to these sites.', h('button', { type: 'button', class: 'btn small', onClick: () => start() }, 'Try again'));
    }
    if (!missing.length) return (el.hidden = true);
    const sites = new Set(missing.map((b) => new URL(b.url).hostname));
    paint('image', '', `${plural(missing.length, 'bookmark')} ${missing.length === 1 ? 'needs' : 'need'} a page image`,
      `Tuckmark can fetch them from ${sites.size === 1 ? 'the site' : `${sites.size} sites`}. Chrome asks first, for ${sites.size === 1 ? 'that site' : 'those sites'} only.`,
      h('button', { type: 'button', class: 'btn small solid', onClick: () => start() }, 'Get images'));
  }

  // Chrome only shows its prompt in answer to a click, so nothing is awaited before it.
  function start(marks = missing.slice(), cookies = false) {
    if (!marks.length) return;
    const origins = [...new Set(marks.map((b) => origin(b.url)))];
    chrome.permissions.request({ origins }).catch(() => false).then((granted) => {
      if (!granted) {
        ui.state = 'declined';
        return draw();
      }
      run(marks, origins, cookies);
    });
  }

  async function run(marks, origins, cookies) {
    const hosts = [...new Set(marks.map((b) => new URL(b.url).hostname.replace(/^www\./, '')))];
    Object.assign(ui, { state: 'working', cookies, done: 0, total: marks.length, found: 0, none: 0, failed: 0, checks: [], sites: hosts.slice(0, 3).join(', ') + (hosts.length > 3 ? '…' : '') });
    draw();
    const queue = marks.slice();
    const worker = async () => {
      for (let b = queue.shift(); b; b = queue.shift()) {
        const preview = await fetchPreview(b.url, { cookies });
        tried.add(b.id);
        if (preview === CHECK_PAGE) ui.checks.push(b.id);
        else if (!preview) ui.failed += 1;
        else {
          // Images already saved stay first, so a card keeps the picture it had;
          // when they had stopped loading, the new ones go first.
          const old = b.preview?.candidates || [];
          const order = broken.has(b.id) ? [...preview.candidates, ...old] : [...old, ...preview.candidates];
          b.preview = cleanPreview({ candidates: order, icon: preview.icon || b.preview?.icon, v: preview.v });
          b.updatedAt = Date.now();
          broken.delete(b.id);
          ui[b.preview.candidates.length ? 'found' : 'none'] += 1;
        }
        ui.done += 1;
        if (el.isConnected) draw();
      }
    };
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, marks.length) }, worker));
    await chrome.permissions.remove({ origins }).catch(() => {});
    if (!app.data) return;
    ui.state = 'finished';
    await app.persist().catch(() => app.toast(SAVE_FAILED));
    app.refresh();
  }

  let shown = [];
  el.update = (rows) => {
    shown = rows;
    missing = rows.filter(needsImage);
    draw();
  };
  redraw = () => el.isConnected && el.update(shown);
  return el;
}
