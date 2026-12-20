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

  /* The LED line under the header lights up as you read, in the colour picked in the viewer. */
  const saved = store.get() || {};
  const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v);
  if (isHex(saved.colour)) root.style.setProperty('--light', saved.colour);
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const room = root.scrollHeight - innerHeight;
      root.style.setProperty('--read', room > 40 ? Math.min(1, scrollY / room).toFixed(4) : 1);
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* 3D stages load only when they come near the screen. */
  const when3D = (stage, start) => {
    const canvas = $('canvas', stage);
    new IntersectionObserver(async (entries, io) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      try {
        const { createViewer } = await import(canvas.dataset.src);
        start(createViewer, canvas, () => stage.classList.add('is-ready'));
      } catch (err) {
        console.warn('3D view unavailable', err);
        stage.classList.add('no-3d');
      }
    }, { rootMargin: '300px' }).observe(stage);
  };
  const checked = (name, r) => $(`input[name=${name}]:checked`, r);
  const radios = (r, fn) => r.addEventListener('change', (e) => { if (e.target.type === 'radio') fn(e.target); });
  const phone = matchMedia('(max-width: 48rem)');

  const viewerEl = $('[data-viewer]');
  if (viewerEl) when3D(viewerEl, (create, canvas, ready) => {
    const panel = $('[data-panel]', viewerEl), dimmer = $('[data-dimmer]', panel), line = $('[data-made-line]', panel);
    const keep = (name, v) => { const el = $$(`input[name=${name}]`, panel).find((x) => x.value === v); if (el) el.checked = true; };
    keep('model', saved.model);
    keep('colour', saved.colour);
    const made = () => {
      const d = checked('model', panel).dataset;
      line.textContent = '';
      if (d.made) line.append('Shown: ', Object.assign(document.createElement('a'), { href: d.href, textContent: d.made }), d.price ? `, ${d.price}.` : '.');
    };
    const first = { model: checked('model', panel).value, colour: checked('colour', panel).value };
    const viewer = create(canvas, { ...first, level: dimmer.value / 100, effect: checked('effect', panel).value, offset: phone.matches ? 0 : .2, lift: phone.matches ? 0 : .07, distance: 8.6, onReady: ready });
    root.style.setProperty('--light', first.colour);
    panel.hidden = false;
    made();
    radios(panel, (el) => {
      viewer.set({ [el.name]: el.value });
      if (el.name === 'model') made();
      if (el.name === 'colour') {
        root.style.setProperty('--light', el.value);
        if (checked('effect', panel).value === 'rainbow') { $('input[value=steady]', panel).checked = true; viewer.set({ effect: 'steady' }); }
      }
      store.set({ model: checked('model', panel).value, colour: checked('colour', panel).value });
    });
    dimmer.addEventListener('input', () => viewer.set({ level: dimmer.value / 100 }));
    if (!calm.matches) addEventListener('scroll', () => { if (scrollY < innerHeight) viewer.set({ scroll: scrollY / innerHeight }); }, { passive: true });
  });

  const builder = $('[data-builder]');
  if (builder) when3D(builder, (create, canvas, ready) => {
    const panel = $('[data-panel]', builder), link = $('[data-build-link]', panel), base = link.getAttribute('href');
    const pick = () => ({ width: +checked('width', panel).value, density: +checked('density', panel).value, volts: +checked('volts', panel).value });
    const update = () => {
      const p = pick();
      const text = `I am looking for ${p.width} mm LED strip, ${p.density} LEDs per meter, ${p.volts}V DC, ${checked('bcolour', panel).dataset.name.toLowerCase()}. Please send price and availability.`;
      link.href = `${base}?message=${encodeURIComponent(text)}`;
    };
    const viewer = create(canvas, { model: 'sample', params: pick(), colour: checked('bcolour', panel).value, floor: false, distance: phone.matches ? 6.8 : 6.2, level: 1, onReady: ready });
    panel.hidden = false;
    update();
    radios(panel, (el) => {
      viewer.set(el.name === 'bcolour' ? { colour: el.value } : { model: 'sample', params: pick() });
      update();
    });
  });

  $$('[data-sample]').forEach((stage) => when3D(stage, (create, canvas, ready) => {
    const { colour, ...params } = JSON.parse(stage.dataset.sample);
    create(canvas, { model: 'sample', params, colour, floor: false, distance: phone.matches ? 6.6 : 5, level: 1, onReady: ready });
  }));

  /* Photos and tiles lean towards the pointer. */
  if (matchMedia('(hover: hover)').matches && !calm.matches) {
    $$('[data-tilt]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
        el.style.setProperty('--rx', `${(.5 - y) * 13}deg`);
        el.style.setProperty('--ry', `${(x - .5) * 15}deg`);
        el.style.setProperty('--mx', `${x * 100}%`);
        el.style.setProperty('--my', `${y * 100}%`);
      });
      el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    });
  }

  /* Featured products turn like pages on a rack as they pass the middle. */
  const flow = $('[data-flow]');
  if (flow) {
    const cards = $$('.card', flow);
    const turn = () => {
      const mid = flow.scrollLeft + flow.clientWidth / 2;
      cards.forEach((c) => {
        const d = Math.max(-1.6, Math.min(1.6, (c.offsetLeft + c.offsetWidth / 2 - mid) / (c.offsetWidth * 1.6)));
        const near = Math.abs(d) < .45 ? 0 : d - Math.sign(d) * .45;
        c.style.setProperty('--turn', `${(-near * 30).toFixed(2)}deg`);
        c.style.setProperty('--back', `${(-Math.abs(near) * 90).toFixed(1)}px`);
      });
    };
    if (!calm.matches) {
      flow.addEventListener('scroll', () => requestAnimationFrame(turn), { passive: true });
      addEventListener('resize', turn);
      turn();
    }
    const step = (dir) => flow.scrollBy({ left: dir * (cards[0].offsetWidth + 24) * 2, behavior: calm.matches ? 'auto' : 'smooth' });
    $('[data-prev]').addEventListener('click', () => step(-1));
    $('[data-next]').addEventListener('click', () => step(1));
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
