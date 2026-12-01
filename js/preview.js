// Link previews.
//
// findPreview runs inside the page being saved. Chrome copies the function into
// the page, so it must not use anything from outside its own body. It only reads
// tags and returns a short list of image addresses, so it never waits on images.
// resolvePreview runs later, in Tuckmark's own page, when the eye is hovered: it
// loads the candidates in order and keeps the first one that is big enough.

const MIN_SIZE = 200;
// Smaller pictures still beat the site icon when nothing bigger loads.
const SMALL_SIZE = 80;
const SOURCES = ['og:image', 'twitter:image', 'json-ld', 'poster', 'script', 'itemprop', 'image_src', 'img'];

// Raised when the finder learns new places to look, so pages it found nothing
// on before are tried again.
export const FINDER = 2;
export const CHECK_PAGE = 'check';

export function findPreview(doc = document, base = location.href) {
  const SKIP = /(^|[\W_])(logo|avatar|sprite|icon|badge|pixel|tracking|spacer|ads?|advert|banner-ad)([\W_]|$)/i;
  const absolute = (value) => {
    if (!value || typeof value !== 'string') return null;
    try {
      const url = new URL(value.trim(), base);
      if (url.protocol === 'http:') url.protocol = 'https:';
      return url.protocol === 'https:' && url.href.length <= 2048 ? url.href : null;
    } catch {
      return null;
    }
  };
  const attr = (selector, name) => [...doc.querySelectorAll(selector)].map((el) => el.getAttribute(name)).filter(Boolean);
  const number = (selector) => parseInt(doc.querySelector(selector)?.getAttribute('content'), 10) || null;

  const jsonLd = () => {
    const found = [];
    const take = (value) => {
      if (!value) return;
      if (typeof value === 'string') found.push(value);
      else if (Array.isArray(value)) value.forEach(take);
      else if (typeof value === 'object') take(value.url || value.contentUrl);
    };
    const walk = (node, depth = 0) => {
      if (!node || typeof node !== 'object' || depth > 6) return;
      if (Array.isArray(node)) return node.forEach((n) => walk(n, depth + 1));
      take(node.primaryImageOfPage);
      take(node.image);
      take(node.thumbnailUrl);
      walk(node['@graph'], depth + 1);
      walk(node.mainEntity, depth + 1);
    };
    for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        walk(JSON.parse(script.textContent));
      } catch {}
    }
    return found;
  };

  // Lazy-loading pages keep the real picture in a data- attribute or srcset,
  // with a placeholder in src.
  const IMAGE = /\.(jpe?g|png|webp|avif|gif)(\?|#|$)/i;
  const LAZY = ['data-src', 'data-lazy-src', 'data-original', 'data-mediumthumb', 'data-thumb_url', 'data-image', 'data-thumb'];
  const realSrc = (img) => {
    const src = img.getAttribute('src') || '';
    if (src && !src.startsWith('data:') && !/blank|placeholder|spacer|1x1|pixel\.gif/i.test(src)) return img.currentSrc || src;
    const lazy = LAZY.map((n) => img.getAttribute(n)).find((v) => v && !v.startsWith('data:'))
      || [...img.attributes].find((a) => a.name.startsWith('data-') && IMAGE.test(a.value))?.value;
    const set = (img.getAttribute('srcset') || img.getAttribute('data-srcset') || '').split(',')
      .map((part) => part.trim().split(/\s+/)).filter(([u]) => u)
      .sort((a, b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0))[0]?.[0];
    return lazy || set || null;
  };

  const pageImages = () => [...doc.querySelectorAll('img')]
    .map((img) => ({ img, url: realSrc(img) }))
    .filter(({ img, url }) => url && !url.startsWith('data:') && !/\.svg(\?|#|$)/i.test(url) && !SKIP.test(`${url} ${img.className} ${img.id} ${img.alt}`))
    .map(({ img, url }) => {
      const loaded = url === (img.currentSrc || img.getAttribute('src'));
      const box = img.getBoundingClientRect?.() || { width: 0, height: 0 };
      const width = (loaded && img.naturalWidth) || Number(img.getAttribute('width')) || box.width || 0;
      const height = (loaded && img.naturalHeight) || Number(img.getAttribute('height')) || box.height || 0;
      return { url, width, height };
    })
    .filter((x) => !x.width || !x.height || Math.min(x.width, x.height) >= 80)
    .sort((a, b) => b.width * b.height - a.width * a.height)
    .slice(0, 2);

  // Video players often keep the main picture in their settings, not in a tag.
  const scriptImages = () => {
    const text = [...doc.querySelectorAll('script:not([src]):not([type="application/ld+json"])')]
      .map((el) => el.textContent).join('\n').slice(0, 3_000_000);
    return ['posterUrl', 'image_url', 'thumbnailUrl', 'poster', 'thumbnail_url', 'thumbnail']
      .map((key) => text.match(new RegExp(`"${key}"\\s*:\\s*"(https?:[^"]{8,2000})"`))?.[1])
      .filter(Boolean)
      .map((url) => url.replace(/\\\//g, '/'));
  };

  const candidates = [];
  const add = (source, url, width = null, height = null) => {
    const href = absolute(url);
    if (href && !candidates.some((c) => c.url === href)) candidates.push({ url: href, source, width, height });
  };
  const ogWidth = number('meta[property="og:image:width"]');
  const ogHeight = number('meta[property="og:image:height"]');
  attr('meta[property="og:image:secure_url"], meta[property="og:image"], meta[property="og:image:url"]', 'content')
    .forEach((url, i) => add('og:image', url, i === 0 ? ogWidth : null, i === 0 ? ogHeight : null));
  attr('meta[name="twitter:image"], meta[name="twitter:image:src"], meta[property="twitter:image"], meta[property="twitter:image:src"]', 'content')
    .forEach((url) => add('twitter:image', url));
  jsonLd().forEach((url) => add('json-ld', url));
  attr('video[poster]', 'poster').forEach((url) => add('poster', url));
  scriptImages().forEach((url) => add('script', url));
  [...attr('meta[itemprop="image"]', 'content'), ...attr('link[itemprop="image"]', 'href'), ...attr('img[itemprop="image"]', 'src')]
    .forEach((url) => add('itemprop', url));
  attr('link[rel="image_src"]', 'href').forEach((url) => add('image_src', url));
  pageImages().forEach((img) => add('img', img.url, img.width || null, img.height || null));

  const icons = [...doc.querySelectorAll('link[rel~="apple-touch-icon"], link[rel~="icon"]')]
    .map((el) => ({ href: absolute(el.getAttribute('href')), size: parseInt((el.getAttribute('sizes') || '').split('x')[0], 10) || (/apple/.test(el.getAttribute('rel')) ? 180 : 16) }))
    .filter((x) => x.href && !/\.svg(\?|#|$)/i.test(x.href))
    .sort((a, b) => b.size - a.size);

  return { candidates: candidates.slice(0, 6), icon: icons[0]?.href || null };
}

export function cleanPreview(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const url = (value) => (typeof value === 'string' && /^https:\/\//i.test(value) && value.length <= 2048 ? value : null);
  const list = Array.isArray(raw.candidates) ? raw.candidates : raw.url ? [{ url: raw.url, source: raw.sourceTag, width: raw.width, height: raw.height }] : [];
  // Up to three addresses, one of each kind first (sharing tag, poster, player
  // settings…), so a card falls back kind by kind before the site icon.
  // Image sizes aren't stored; they're measured when a card is shown.
  const all = list
    .map((c) => c && { url: url(c.url), source: SOURCES.includes(c.source) ? c.source : null })
    .filter((c, i, arr) => c && c.url && arr.findIndex((d) => d?.url === c.url) === i);
  const firsts = all.filter((c, i) => all.findIndex((d) => d.source === c.source) === i).slice(0, 3);
  const candidates = all.filter((c) => firsts.includes(c) || firsts.length + all.filter((d) => !firsts.includes(d)).indexOf(c) < 3);
  const icon = url(raw.icon);
  const out = candidates.length || icon ? { candidates, icon } : { candidates: [], icon: null, checked: true };
  if (Number.isInteger(raw.v)) out.v = raw.v;
  return out;
}

// Trims image entries saved by older versions, which kept up to six addresses
// with their sizes. Returns whether anything changed.
export function compactPreviews(data) {
  let changed = false;
  for (const b of data.bookmarks) {
    if (!b.preview) continue;
    const lean = cleanPreview(b.preview);
    if (JSON.stringify(lean) === JSON.stringify(b.preview)) continue;
    b.preview = lean;
    changed = true;
  }
  return changed;
}

const sizes = new Map();

function probe(url, wait) {
  if (sizes.has(url)) return Promise.resolve(sizes.get(url));
  return new Promise((resolve) => {
    const img = new Image();
    const done = (size, keep = true) => { clearTimeout(timer); img.onload = img.onerror = null; if (keep) sizes.set(url, size); resolve(size); };
    // A slow image isn't a broken one, so a timeout isn't remembered.
    const timer = setTimeout(() => done(null, false), wait);
    img.referrerPolicy = 'no-referrer';
    img.onload = () => done({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => done(null);
    img.src = url;
  });
}

export async function resolvePreview(preview, { wait = 4000 } = {}) {
  const clean = cleanPreview(preview);
  const candidates = clean?.candidates || [];
  if (!candidates.length) return null;
  const groups = [];
  for (const c of candidates) {
    const last = groups[groups.length - 1];
    if (last && last[0].source === c.source) last.push(c);
    else groups.push([c]);
  }
  const result = (c) => ({ url: c.url, width: c.width, height: c.height, sourceTag: c.source, isHighRes: c.width >= 1200 && c.height >= 630, small: Math.min(c.width, c.height) < MIN_SIZE });
  let fallback = null;
  for (const group of groups) {
    const sized = (await Promise.all(group.map(async (c) => {
      const size = await probe(c.url, wait);
      return size && Math.min(size.width, size.height) >= SMALL_SIZE ? { ...c, ...size } : null;
    }))).filter(Boolean).sort((a, b) => b.width * b.height - a.width * a.height);
    const best = sized.find((c) => Math.min(c.width, c.height) >= MIN_SIZE);
    if (best) return result(best);
    fallback ||= sized[0];
  }
  return fallback ? result(fallback) : null;
}

// Reads a page's preview tags without opening it: the HTML is fetched without
// cookies and parsed here, never run. Needs host access to the page's site.
// With cookies, the request goes out as a visit from this browser would, which
// gets past sites that check visitors first.
export async function fetchPreview(url, { cookies = false, wait = 8000 } = {}) {
  try {
    const res = await fetch(url, { credentials: cookies ? 'include' : 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(wait) });
    if (!res.ok || !/html/i.test(res.headers.get('content-type') || '')) return null;
    const html = (await res.text()).slice(0, 3_000_000);
    // Inline handlers never run here; removing them stops Chrome logging each one it blocks.
    const doc = new DOMParser().parseFromString(html.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ''), 'text/html');
    // A tiny page that is only a script is a visitor check a browser passes by running it.
    if (html.length < 5000 && doc.querySelector('script') && !doc.querySelector('meta, link, img') && !doc.title.trim()) return CHECK_PAGE;
    return { ...cleanPreview(findPreview(doc, res.url || url)), v: FINDER };
  } catch {
    return null;
  }
}

export async function capturePreview(tabId) {
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func: findPreview });
    const preview = cleanPreview(result);
    return preview && { ...preview, v: FINDER };
  } catch {
    return null;
  }
}
