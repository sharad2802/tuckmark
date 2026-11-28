const { printCode } = await chrome.storage.session.get('printCode');
await chrome.storage.session.remove('printCode');

if (printCode) {
  document.getElementById('code').textContent = printCode;
  document.getElementById('date').textContent = `Created ${new Date().toLocaleDateString(undefined, { dateStyle: 'long' })}`;
  window.addEventListener('afterprint', () => window.close());
  setTimeout(() => window.print(), 150);
}
