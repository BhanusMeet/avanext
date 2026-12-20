/* Only used in the GitHub Pages copy, where no server can search, sort or take enquiries. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const query = new URLSearchParams(location.search);

  /* Keep the search when switching designs. */
  $$('.design-switch a').forEach((a) => { a.href += location.search; });

  const form = $('form.search');
  if (form) {
    const text = (query.get('q') || '').trim().slice(0, 80), sort = query.get('sort') || '';
    form.elements.q.value = text;
    if ([...form.elements.sort.options].some((o) => o.value === sort)) form.elements.sort.value = sort;
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const items = $$('[data-find]');
    let found = 0;
    items.forEach((el) => {
      const hit = words.every((w) => el.dataset.find.includes(w));
      found += hit;
      if (!hit) el.remove();
    });
    const price = (el) => (el.dataset.price === '' ? Infinity : +el.dataset.price);
    const order = {
      'price-low': (a, b) => price(a) - price(b) || 0,
      'price-high': (a, b) => (price(a) === Infinity) - (price(b) === Infinity) || price(b) - price(a) || 0,
      name: (a, b) => a.dataset.find.localeCompare(b.dataset.find, 'en', { numeric: true }),
    }[sort];
    const more = $('.more');
    $$('.cards, .more ul').forEach((list) => {
      const here = $$('[data-find]', list);
      if (order) list.append(...here.sort(order));
      if (!here.length) (list.closest('.more') || list).remove();
    });
    if (more && !$('.cards')) $('h2', more).textContent = 'Available on request';
    if (text) {
      const line = Object.assign(document.createElement('p'), { className: 'result-line' });
      line.append(`${found} result${found === 1 ? '' : 's'} for “${text}”. `, Object.assign(document.createElement('a'), { href: location.pathname, textContent: 'Clear search' }));
      form.after(line);
      if (!found) {
        const none = Object.assign(document.createElement('div'), { className: 'empty' });
        none.append(Object.assign(document.createElement('h2'), { textContent: 'Nothing matches that search' }), Object.assign(document.createElement('p'), { textContent: 'Try a voltage, a colour or a width.' }));
        line.after(none);
      }
    }
  }

  /* Contact page: gather what the visitor picked, ready to read out or paste. */
  const note = $('[data-note]');
  if (note) {
    note.value = [query.get('product') && `Product: ${query.get('product')}`, query.get('quantity') && `Quantity: ${query.get('quantity')}`, query.get('message')].filter(Boolean).join('\n').slice(0, 600);
    const copy = $('[data-copy]');
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(note.value); copy.textContent = 'Copied'; }
      catch { note.select(); copy.textContent = 'Press Ctrl+C to copy'; }
      setTimeout(() => { copy.textContent = 'Copy details'; }, 2500);
    });
  }
})();
