import { h } from '../ui.js';

// Markdown lines that become list items. Order matters: "- [ ]" is also a "- " line.
const ITEMS = [
  ['check', /^- \[( |x)\] ?(.*)$/],
  ['bullet', /^[-*] (.*)$/],
  ['number', /^\d{1,3}[.)] (.*)$/]
];
export const MARKERS = /^(- \[[ x]\] ?|[-*] |\d{1,3}[.)] )/gm;

export function parse(text) {
  const blocks = [];
  for (const line of text.split('\n')) {
    const hit = ITEMS.map(([type, re]) => [type, line.match(re)]).find(([, m]) => m);
    const last = blocks[blocks.length - 1];
    if (hit) {
      const [type, m] = hit;
      blocks.push(type === 'check' ? { type, done: m[1] === 'x', text: m[2] } : { type, text: m[1] });
    } else if (last?.type === 'text') last.text += `\n${line}`;
    else blocks.push({ type: 'text', text: line });
  }
  return blocks.length ? blocks : [{ type: 'text', text: '' }];
}

export function serialize(blocks) {
  let n = 0;
  return blocks.map((b) => {
    n = b.type === 'number' ? n + 1 : 0;
    if (b.type === 'check') return `- [${b.done ? 'x' : ' '}] ${b.text}`;
    if (b.type === 'bullet') return `- ${b.text}`;
    if (b.type === 'number') return `${n}. ${b.text}`;
    return b.text;
  }).join('\n');
}

export function progress(text) {
  const items = parse(text).filter((b) => b.type === 'check');
  return items.length ? `${items.filter((b) => b.done).length} of ${items.length} done` : '';
}

const LABELS = { check: 'Checklist item', bullet: 'Bulleted item', number: 'Numbered item' };

// A note body where list lines are real list items and everything else is plain text.
export function noteBody(text, onChange) {
  let blocks = parse(text);
  let focused = null;
  const el = h('div', { class: 'note-body' });

  const grow = (area) => { area.style.height = 'auto'; area.style.height = `${area.scrollHeight}px`; };
  const emit = () => onChange(serialize(blocks));

  function focusBlock(i, at = 'end') {
    const field = el.children[i]?.querySelector('textarea, input[type=text]') || el.children[i];
    if (!field?.setSelectionRange) return;
    field.focus();
    const pos = at === 'end' ? field.value.length : at;
    field.setSelectionRange(pos, pos);
  }

  function draw(focus) {
    let n = 0;
    el.replaceChildren(...blocks.map((b, i) => {
      n = b.type === 'number' ? n + 1 : 0;
      return b.type === 'text' ? textBlock(b, i) : itemRow(b, i, n);
    }));
    el.querySelectorAll('textarea').forEach(grow);
    if (focus) focusBlock(...focus);
  }

  function textBlock(b, i) {
    const area = h('textarea', {
      class: 'note-text', rows: 1, 'aria-label': i === 0 ? 'Note' : 'Note text',
      placeholder: blocks.length === 1 ? 'Write something…' : ''
    });
    area.value = b.text;
    area.addEventListener('input', () => { b.text = area.value; grow(area); emit(); });
    area.addEventListener('focus', () => { focused = { i, field: area }; });
    return area;
  }

  function itemRow(b, i, n) {
    const input = h('input', { type: 'text', value: b.text, placeholder: 'List item', 'aria-label': LABELS[b.type] });
    let lead;
    if (b.type === 'check') {
      lead = h('input', { type: 'checkbox', checked: b.done, 'aria-label': `Done: ${b.text || 'item'}` });
      lead.addEventListener('change', () => { b.done = lead.checked; row.classList.toggle('done', b.done); emit(); });
    } else {
      lead = h('span', { class: 'item-mark', 'aria-hidden': 'true' }, b.type === 'bullet' ? '•' : `${n}.`);
    }
    input.addEventListener('input', () => { b.text = input.value; emit(); });
    input.addEventListener('focus', () => { focused = { i, field: input }; });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!b.text) blocks[i] = { type: 'text', text: '' };
        else blocks.splice(i + 1, 0, b.type === 'check' ? { type: 'check', done: false, text: '' } : { type: b.type, text: '' });
        draw([b.text ? i + 1 : i, 0]);
        emit();
      } else if (e.key === 'Backspace' && !input.value) {
        e.preventDefault();
        blocks.splice(i, 1);
        if (!blocks.length) blocks.push({ type: 'text', text: '' });
        draw([Math.max(0, i - 1)]);
        emit();
      }
    });
    const row = h(b.type === 'check' ? 'label' : 'div', { class: `list-item ${b.type} ${b.done ? 'done' : ''}` }, lead, input);
    return row;
  }

  // Turn the line under the cursor into a list item of `type`, or an item of that type back into text.
  function toggle(type) {
    const { i, field } = focused?.field?.isConnected ? focused : { i: blocks.length - 1, field: null };
    const b = blocks[i];
    const item = (text) => (type === 'check' ? { type, done: false, text } : { type, text });
    if (b.type === type) {
      blocks[i] = { type: 'text', text: b.text };
      draw([i]);
    } else if (b.type !== 'text') {
      blocks[i] = item(b.text);
      draw([i]);
    } else {
      const pos = field ? field.selectionStart : b.text.length;
      const start = b.text.lastIndexOf('\n', pos - 1) + 1;
      const endAt = b.text.indexOf('\n', pos);
      const end = endAt === -1 ? b.text.length : endAt;
      const parts = [];
      if (start > 0) parts.push({ type: 'text', text: b.text.slice(0, start - 1) });
      parts.push(item(b.text.slice(start, end)));
      if (endAt !== -1) parts.push({ type: 'text', text: b.text.slice(end + 1) });
      blocks.splice(i, 1, ...parts);
      draw([i + (start > 0 ? 1 : 0)]);
    }
    emit();
  }

  function wrap(before, after = before) {
    const field = focused?.field;
    if (!field || !field.isConnected) return;
    const { selectionStart: s, selectionEnd: e, value } = field;
    field.setRangeText(`${before}${value.slice(s, e) || 'text'}${after}`, s, e, 'select');
    field.focus();
    field.dispatchEvent(new Event('input'));
  }

  draw();
  return { el, toggle, wrap, focusEnd: () => focusBlock(blocks.length - 1) };
}
