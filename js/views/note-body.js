import { h } from '../ui.js';

const CHECK = /^- \[( |x)\] ?(.*)$/;

export function parse(text) {
  const blocks = [];
  for (const line of text.split('\n')) {
    const m = line.match(CHECK);
    const last = blocks[blocks.length - 1];
    if (m) blocks.push({ check: true, done: m[1] === 'x', text: m[2] });
    else if (last && !last.check) last.text += `\n${line}`;
    else blocks.push({ check: false, text: line });
  }
  return blocks.length ? blocks : [{ check: false, text: '' }];
}

export const serialize = (blocks) => blocks.map((b) => (b.check ? `- [${b.done ? 'x' : ' '}] ${b.text}` : b.text)).join('\n');

export function progress(text) {
  const items = parse(text).filter((b) => b.check);
  return items.length ? `${items.filter((b) => b.done).length} of ${items.length} done` : '';
}

// A note body where "- [ ]" lines are real checkboxes and everything else is plain text.
export function noteBody(text, onChange) {
  let blocks = parse(text);
  let focused = null;
  const el = h('div', { class: 'note-body' });

  const grow = (area) => { area.style.height = 'auto'; area.style.height = `${area.scrollHeight}px`; };
  const emit = () => onChange(serialize(blocks));

  function focusBlock(i, at = 'end') {
    const field = el.children[i]?.querySelector('textarea, input[type=text]');
    if (!field) return;
    field.focus();
    const pos = at === 'end' ? field.value.length : at;
    field.setSelectionRange(pos, pos);
  }

  function draw(focus) {
    el.replaceChildren(...blocks.map((b, i) => (b.check ? checkRow(b, i) : textBlock(b, i))));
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

  function checkRow(b, i) {
    const box = h('input', { type: 'checkbox', checked: b.done, 'aria-label': `Done: ${b.text || 'item'}` });
    const input = h('input', { type: 'text', value: b.text, placeholder: 'List item', 'aria-label': 'Checklist item' });
    box.addEventListener('change', () => { b.done = box.checked; row.classList.toggle('done', b.done); emit(); });
    input.addEventListener('input', () => { b.text = input.value; emit(); });
    input.addEventListener('focus', () => { focused = { i, field: input }; });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!b.text) blocks[i] = { check: false, text: '' };
        else blocks.splice(i + 1, 0, { check: true, done: false, text: '' });
        draw([b.text ? i + 1 : i, 0]);
        emit();
      } else if (e.key === 'Backspace' && !input.value) {
        e.preventDefault();
        blocks.splice(i, 1);
        if (!blocks.length) blocks.push({ check: false, text: '' });
        draw([Math.max(0, i - 1)]);
        emit();
      }
    });
    const row = h('label', { class: `check-item ${b.done ? 'done' : ''}` }, box, input);
    return row;
  }

  // Turn the line under the cursor into a checklist item, or an item back into text.
  function toggleCheck() {
    const { i, field } = focused || { i: blocks.length - 1, field: null };
    const b = blocks[i];
    if (b.check) {
      blocks[i] = { check: false, text: b.text };
      draw([i]);
    } else {
      const pos = field ? field.selectionStart : b.text.length;
      const start = b.text.lastIndexOf('\n', pos - 1) + 1;
      const endAt = b.text.indexOf('\n', pos);
      const end = endAt === -1 ? b.text.length : endAt;
      const before = b.text.slice(0, Math.max(0, start - 1));
      const line = b.text.slice(start, end);
      const after = b.text.slice(end + 1);
      const parts = [];
      if (start > 0) parts.push({ check: false, text: before });
      parts.push({ check: true, done: false, text: line });
      if (endAt !== -1) parts.push({ check: false, text: after });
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
  return { el, toggleCheck, wrap, focusEnd: () => focusBlock(blocks.length - 1) };
}
