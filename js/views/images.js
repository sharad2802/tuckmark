import { h, icon, SAVE_FAILED } from '../ui.js';
import { fetchPreview } from '../preview.js';
import { isWebUrl } from '../vault.js';

// Fullscreen Thumbnails: fetch page images for bookmarks saved without one.
// Chrome is asked for just those sites, and the access is handed back after.

const AT_ONCE = 4;
const tried = new Set();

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
      const extra = [ui.none && `${plural(ui.none, 'page')} had none`, ui.failed && `${plural(ui.failed, 'site')} couldn’t be read`].filter(Boolean);
      return paint('check', 'ok', ui.found ? `Found ${plural(ui.found, 'image')}` : 'No new images found',
        extra.length ? `${extra.join(', ')}. ${ui.none + ui.failed === 1 ? 'It keeps' : 'They keep'} the site icon.` : 'Every card now has its page image.');
    }
    if (ui.state === 'declined') {
      return paint('info', '', 'Images not fetched', 'You didn’t allow access to these sites.', h('button', { type: 'button', class: 'btn small', onClick: start }, 'Try again'));
    }
    if (!missing.length) return (el.hidden = true);
    const sites = new Set(missing.map((b) => new URL(b.url).hostname));
    paint('image', '', `${plural(missing.length, 'bookmark')} ${missing.length === 1 ? 'has' : 'have'} no page image`,
      `Tuckmark can fetch them from ${sites.size === 1 ? 'the site' : `${sites.size} sites`}. Chrome asks first, for ${sites.size === 1 ? 'that site' : 'those sites'} only.`,
      h('button', { type: 'button', class: 'btn small solid', onClick: start }, 'Get images'));
  }

  // Chrome only shows its prompt in answer to a click, so nothing is awaited before it.
  function start() {
    const marks = missing.slice();
    const origins = [...new Set(marks.map((b) => origin(b.url)))];
    chrome.permissions.request({ origins }).catch(() => false).then((granted) => {
      if (!granted) {
        ui.state = 'declined';
        return draw();
      }
      run(marks, origins);
    });
  }

  async function run(marks, origins) {
    const hosts = [...new Set(marks.map((b) => new URL(b.url).hostname.replace(/^www\./, '')))];
    Object.assign(ui, { state: 'working', done: 0, total: marks.length, found: 0, none: 0, failed: 0, sites: hosts.slice(0, 3).join(', ') + (hosts.length > 3 ? '…' : '') });
    draw();
    const queue = marks.slice();
    const worker = async () => {
      for (let b = queue.shift(); b; b = queue.shift()) {
        const preview = await fetchPreview(b.url);
        tried.add(b.id);
        if (!preview) ui.failed += 1;
        else {
          b.preview = preview;
          b.updatedAt = Date.now();
          ui[preview.candidates.length ? 'found' : 'none'] += 1;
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

  el.update = (rows) => {
    missing = rows.filter((b) => !b.preview && isWebUrl(b.url) && !tried.has(b.id));
    draw();
  };
  return el;
}
