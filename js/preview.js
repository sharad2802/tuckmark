// Link previews.
//
// findPreview runs inside the page being saved. Chrome copies the function into
// the page, so it must not use anything from outside its own body. It only reads
// tags and returns a short list of image addresses, so it never waits on images.
// resolvePreview runs later, in Tuckmark's own page, when the eye is hovered: it
// loads the candidates in order and keeps the first one that is big enough.

const MIN_SIZE = 200;
const SOURCES = ['og:image', 'twitter:image', 'json-ld', 'itemprop', 'image_src', 'img'];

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

  const pageImages = () => [...doc.querySelectorAll('img')]
    .filter((img) => {
      const src = img.getAttribute('src') || '';
      const hint = `${src} ${img.className} ${img.id} ${img.alt}`;
      return src && !src.startsWith('data:') && !/\.svg(\?|#|$)/i.test(src) && !SKIP.test(hint);
    })
    .map((img) => {
      const box = img.getBoundingClientRect?.() || { width: 0, height: 0 };
      const width = img.naturalWidth || Number(img.getAttribute('width')) || box.width || 0;
      const height = img.naturalHeight || Number(img.getAttribute('height')) || box.height || 0;
      return { url: img.currentSrc || img.getAttribute('src'), width, height };
    })
    .filter((x) => !x.width || !x.height || Math.min(x.width, x.height) >= 200)
    .sort((a, b) => b.width * b.height - a.width * a.height)
    .slice(0, 2);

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
  // Two addresses are kept: the first almost always loads, the second covers it.
  // Image sizes aren't stored; they're measured when a card is shown.
  const candidates = list
    .map((c) => c && { url: url(c.url), source: SOURCES.includes(c.source) ? c.source : null })
    .filter((c) => c && c.url)
    .slice(0, 2);
  const icon = url(raw.icon);
  return candidates.length || icon ? { candidates, icon } : { candidates: [], icon: null, checked: true };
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
    const done = (size) => { clearTimeout(timer); img.onload = img.onerror = null; sizes.set(url, size); resolve(size); };
    const timer = setTimeout(() => done(null), wait);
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
  for (const group of groups) {
    const sized = await Promise.all(group.map(async (c) => {
      const size = await probe(c.url, wait);
      return size && Math.min(size.width, size.height) >= MIN_SIZE ? { ...c, ...size } : null;
    }));
    const best = sized.filter(Boolean).sort((a, b) => b.width * b.height - a.width * a.height)[0];
    if (!best) continue;
    return { url: best.url, width: best.width, height: best.height, sourceTag: best.source, isHighRes: best.width >= 1200 && best.height >= 630 };
  }
  return null;
}

// Reads a page's preview tags without opening it: the HTML is fetched without
// cookies and parsed here, never run. Needs host access to the page's site.
export async function fetchPreview(url, { wait = 8000 } = {}) {
  try {
    const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(wait) });
    if (!res.ok || !/html/i.test(res.headers.get('content-type') || '')) return null;
    const doc = new DOMParser().parseFromString((await res.text()).slice(0, 2_000_000), 'text/html');
    return cleanPreview(findPreview(doc, res.url || url));
  } catch {
    return null;
  }
}

export async function capturePreview(tabId) {
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func: findPreview });
    return cleanPreview(result);
  } catch {
    return null;
  }
}
