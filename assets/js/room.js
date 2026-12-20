(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const store = {
    get() { try { return JSON.parse(localStorage.getItem('avx-light')) || {}; } catch { return {}; } },
    set(v) { try { localStorage.setItem('avx-light', JSON.stringify(v)); } catch { /* private mode */ } },
  };

  /* Menu */
  const menuButton = $('.menu-button'), menu = $('#menu');
  const setMenu = (open) => { menuButton.setAttribute('aria-expanded', open); menu.classList.toggle('open', open); };
  menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  /* The strip under the header keeps the colour chosen in the room on every page. */
  const saved = store.get();
  const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v);
  if (isHex(saved.cove?.colour)) root.style.setProperty('--light', saved.cove.colour);

  /* Room */
  const room = $('[data-room]');
  if (room) {
    const panel = $('[data-controller]');
    const runs = $$('input[name=run]', panel), swatches = $$('input[name=colour]', panel);
    const dimmer = $('[data-dimmer]', panel), fade = $('[data-fade]', panel), line = $('[data-made-line]', panel);
    const palette = swatches.map((s) => s.value);
    const state = {};
    let timer = null;

    for (const r of runs) {
      const s = saved[r.value] || {};
      state[r.value] = { colour: isHex(s.colour) ? s.colour : r.dataset.colour, level: s.level >= 0 && s.level <= 100 ? s.level : 85 };
    }
    const current = () => runs.find((r) => r.checked);
    const paint = (key) => {
      room.style.setProperty(`--${key}`, state[key].colour);
      room.style.setProperty(`--${key}-on`, state[key].level / 100);
      if (key === 'cove') root.style.setProperty('--light', state.cove.colour);
    };
    const syncPanel = () => {
      const r = current(), s = state[r.value];
      swatches.forEach((w) => { w.checked = w.value === s.colour; });
      dimmer.value = s.level;
      room.dataset.selected = r.value;
      line.textContent = '';
      if (r.dataset.made) {
        line.append('Made with ', Object.assign(document.createElement('a'), { href: r.dataset.href, textContent: r.dataset.made }), r.dataset.price ? `, ${r.dataset.price}` : '');
      }
    };
    const stopFade = () => { clearInterval(timer); timer = null; fade.setAttribute('aria-pressed', 'false'); fade.textContent = 'Fade colours'; room.classList.remove('fading'); };
    const startFade = () => {
      room.classList.add('fading');
      fade.setAttribute('aria-pressed', 'true');
      fade.textContent = 'Stop fading';
      let step = 0;
      const hues = ['#ff2b2b', '#ff8a00', '#25e05f', '#2f6bff', '#9a4dff', '#ff2fa0'].filter((c) => palette.includes(c));
      const tick = () => {
        runs.forEach((r, i) => { state[r.value].colour = hues[(step + i) % hues.length]; paint(r.value); });
        step++;
        syncPanel();
      };
      tick();
      timer = setInterval(tick, 2600);
    };

    runs.forEach((r) => r.addEventListener('change', syncPanel));
    swatches.forEach((w) => w.addEventListener('change', () => {
      stopFade();
      const key = current().value;
      state[key].colour = w.value;
      if (state[key].level === 0) state[key].level = 85;
      paint(key); syncPanel(); store.set(state);
    }));
    dimmer.addEventListener('input', () => { const k = current().value; state[k].level = +dimmer.value; paint(k); });
    dimmer.addEventListener('change', () => store.set(state));
    fade.addEventListener('click', () => { if (timer) { stopFade(); store.set(state); } else startFade(); });
    $$('[data-run]', room).forEach((el) => el.addEventListener('click', () => {
      const r = runs.find((x) => x.value === el.dataset.run);
      r.checked = true; syncPanel();
    }));

    panel.hidden = false;
    syncPanel();
    /* Switch the lights on one after another, once. */
    runs.forEach((r, i) => {
      if (calm.matches) { paint(r.value); return; }
      room.style.setProperty(`--${r.value}`, state[r.value].colour);
      room.style.setProperty(`--${r.value}-on`, 0);
      setTimeout(() => paint(r.value), 350 + i * 420);
    });
  }

  /* Product gallery */
  const gallery = $('[data-gallery]');
  if (gallery && $('[data-thumb]', gallery)) {
    const main = $('[data-main]', gallery), img = $('img', main);
    gallery.addEventListener('click', (e) => {
      const t = e.target.closest('[data-thumb]');
      if (!t) return;
      e.preventDefault();
      main.href = img.src = t.href;
      $$('[data-thumb]', gallery).forEach((x) => x.removeAttribute('aria-current'));
      t.setAttribute('aria-current', 'true');
    });
  }

  /* Price estimate */
  const est = $('[data-estimate]');
  if (est) {
    const input = $('input', est), out = $('output', est), min = +est.dataset.min || 1, price = +est.dataset.price;
    const unit = est.querySelector('label').textContent.match(/in (\S+)/)[1];
    const enquire = $('[data-enquire]'), wa = $('[data-wa]');
    const enquireUrl = enquire?.getAttribute('href');
    const update = () => {
      const n = Math.floor(+input.value);
      const ok = n >= min && n <= 1e7;
      out.textContent = ok ? `₹${(n * price).toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : `Minimum is ${min} ${unit}`;
      const qty = `${n} ${unit}`;
      if (enquire) enquire.href = ok ? `${enquireUrl}&quantity=${encodeURIComponent(qty)}` : enquireUrl;
      if (wa && ok) wa.href = wa.href.replace(/text=.*/, 'text=' + encodeURIComponent(`${wa.dataset.wa} Quantity: ${qty}.\n${location.origin}${location.pathname}`));
    };
    input.addEventListener('input', update);
    est.hidden = false;
    update();
  }

  $$('[data-autosubmit]').forEach((s) => s.addEventListener('change', () => s.form.submit()));
})();
