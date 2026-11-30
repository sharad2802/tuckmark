// Finds a page's preview image. Chrome copies `findPreview` into the page and
// runs it there, so it must not use anything from outside its own body.

export async function findPreview(doc = document, base = location.href, wait = 3000) {
  const MIN = 200;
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

  const probe = (url) => new Promise((resolve) => {
    const img = new Image();
    const done = (size) => { clearTimeout(timer); img.onload = img.onerror = null; resolve(size); };
    const timer = setTimeout(() => done(null), wait);
    img.referrerPolicy = 'no-referrer';
    img.onload = () => done({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => done(null);
    img.src = url;
  });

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

  const largestImages = () => [...doc.querySelectorAll('img')]
    .filter((img) => {
      const src = img.getAttribute('src') || '';
      const hint = `${src} ${img.className} ${img.id} ${img.alt}`;
      return src && !src.startsWith('data:') && !/\.svg(\?|#|$)/i.test(src) && !SKIP.test(hint);
    })
    .map((img) => {
      const box = img.getBoundingClientRect?.() || { width: 0, height: 0 };
      const w = box.width || Number(img.getAttribute('width')) || img.naturalWidth || 0;
      const h = box.height || Number(img.getAttribute('height')) || img.naturalHeight || 0;
      return { src: img.currentSrc || img.getAttribute('src'), area: w * h };
    })
    .sort((a, b) => b.area - a.area)
    .slice(0, 3)
    .map((x) => x.src);

  const groups = [
    ['og:image', attr('meta[property="og:image:secure_url"], meta[property="og:image"], meta[property="og:image:url"]', 'content')],
    ['twitter:image', attr('meta[name="twitter:image"], meta[name="twitter:image:src"], meta[property="twitter:image"], meta[property="twitter:image:src"]', 'content')],
    ['json-ld', jsonLd()],
    ['itemprop', [...attr('meta[itemprop="image"]', 'content'), ...attr('link[itemprop="image"]', 'href'), ...attr('img[itemprop="image"]', 'src')]],
    ['image_src', attr('link[rel="image_src"]', 'href')],
    ['img', largestImages()]
  ];

  const metaWidth = number('meta[property="og:image:width"]');
  const metaHeight = number('meta[property="og:image:height"]');

  let preview = null;
  for (const [source, raw] of groups) {
    const urls = [...new Set(raw.map(absolute).filter(Boolean))].slice(0, 4);
    if (!urls.length) continue;
    const sized = await Promise.all(urls.map(async (url, i) => {
      let size = await probe(url);
      if (!size && source === 'og:image' && i === 0 && metaWidth && metaHeight) size = { width: metaWidth, height: metaHeight };
      return size && Math.min(size.width, size.height) >= MIN ? { url, ...size } : null;
    }));
    const best = sized.filter(Boolean).sort((a, b) => b.width * b.height - a.width * a.height)[0];
    if (best) {
      preview = { url: best.url, width: best.width, height: best.height, sourceTag: source, isHighRes: best.width >= 1200 && best.height >= 630 };
      break;
    }
  }

  const icons = [...doc.querySelectorAll('link[rel~="apple-touch-icon"], link[rel~="icon"]')]
    .map((el) => ({ href: absolute(el.getAttribute('href')), size: parseInt((el.getAttribute('sizes') || '').split('x')[0], 10) || (el.rel.includes('apple') ? 180 : 16) }))
    .filter((x) => x.href && !/\.svg(\?|#|$)/i.test(x.href))
    .sort((a, b) => b.size - a.size);

  return { ...(preview || {}), icon: icons[0]?.href || null };
}

export function cleanPreview(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const url = (value) => (typeof value === 'string' && /^https:\/\//i.test(value) && value.length <= 2048 ? value : null);
  const size = (value) => (Number.isFinite(value) && value > 0 && value < 100_000 ? Math.round(value) : null);
  const clean = {
    url: url(raw.url),
    width: size(raw.width),
    height: size(raw.height),
    sourceTag: ['og:image', 'twitter:image', 'json-ld', 'itemprop', 'image_src', 'img'].includes(raw.sourceTag) ? raw.sourceTag : null,
    isHighRes: raw.isHighRes === true,
    icon: url(raw.icon)
  };
  return clean.url || clean.icon ? clean : null;
}

export async function capturePreview(tabId) {
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func: findPreview });
    return cleanPreview(result);
  } catch {
    return null;
  }
}
