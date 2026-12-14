(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const button = $('.menu-button');
  const nav = $('.nav');
  function menu(open) {
    nav.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    button.textContent = open ? 'Close' : 'Menu';
  }
  button.addEventListener('click', () => menu(!nav.classList.contains('open')));
  document.addEventListener('click', e => {
    if (nav.classList.contains('open') && !button.contains(e.target)) menu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); button.focus(); }
  });
  const navLinks = $$('.nav a[href^="#"]');
  const sections = navLinks.map(a => $(a.hash));
  function highlightSection() {
    let active = 0;
    sections.forEach((s,i) => { if (s.getBoundingClientRect().top <= 140) active = i; });
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) active = sections.length - 1;
    navLinks.forEach((a,i) => {
      a.classList.toggle('active', i === active);
      if (i === active) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', highlightSection, {passive:true});
  window.addEventListener('resize', highlightSection);
  highlightSection();

  // compact long author lists, keep first, last, self and marked authors
  $$(".pub").forEach((paper, index) => {
    const authors = $(".paper-authors", paper);
    if (!authors || !$(".me", authors)) return;
    const tokens = authors.innerHTML.trim().split(/,\s*/);
    if (tokens.length <= 8) return;
    const compact = [];
    let omitted = false;
    tokens.forEach((token, i) => {
      const probe = document.createElement("span");
      probe.innerHTML = token;
      const keep = i === 0 || i === tokens.length - 1 || probe.querySelector(".me") || /[*†]/.test(probe.textContent);
      if (keep) {
        if (omitted) compact.push('<span class="authors-ellipsis">…</span>');
        compact.push(token);
        omitted = false;
      } else omitted = true;
    });
    if (!compact.some((t) => t.includes("authors-ellipsis"))) return;
    const full = document.createElement("span");
    full.id = `authors-${index + 1}`;
    full.innerHTML = authors.innerHTML;
    full.hidden = true;
    const short = document.createElement("span");
    short.innerHTML = compact.join(", ");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "paper-authors-toggle";
    toggle.textContent = "All authors";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", full.id);
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      full.hidden = !open;
      short.hidden = open;
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "Fewer" : "All authors";
    });
    authors.replaceChildren(short, full, document.createTextNode(" "), toggle);
  });

  // Each direction keeps its original fragment URL. Restore hidden papers for direct links.
  const directions = $$('[data-filter]');
  const groups = $$('.pub-group');
  function filter(category) {
    directions.forEach(a => {
      const current = category === a.dataset.filter;
      a.classList.toggle('is-on', current);
      if (current) a.setAttribute('aria-current','true'); else a.removeAttribute('aria-current');
    });
    groups.forEach(group => {
      group.hidden = category !== 'all' && group.id !== 'pub-' + category;
    });
  }
  function followLink(hash) {
    const item = directions.find(a => a.hash === hash);
    if (item) filter(item.dataset.filter);
    else if (hash.startsWith('#paper-') || hash === '#papers' || !hash) filter('all');
  }
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    followLink(a.hash);
    if (a.dataset.filter) {
      e.preventDefault();
      if (location.hash !== a.hash) history.pushState(null, '', a.hash);
      $('#publications').scrollIntoView({block:'start'});
    }
  }));
  window.addEventListener('hashchange', () => followLink(location.hash));
  followLink(location.hash);

  // news: show the latest items first
  const news = $(".news");
  const newsToggle = $(".news-toggle");
  if (news && newsToggle && $(".news-more", news)) {
    news.classList.add("is-collapsed");
    newsToggle.dataset.label = newsToggle.textContent;
    newsToggle.addEventListener("click", () => {
      const collapsed = news.classList.toggle("is-collapsed");
      newsToggle.setAttribute("aria-expanded", String(!collapsed));
      newsToggle.textContent = collapsed ? newsToggle.dataset.label : "Show fewer";
    });
  } else if (newsToggle) newsToggle.hidden = true;

  // WeChat id copy
  const toast = $(".toast");
  const say = (msg) => { toast.textContent = msg; toast.classList.add("show"); clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove("show"), 2200); };
  $$("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    const id = b.dataset.copy;
    try { await navigator.clipboard.writeText(id); say(`WeChat ID copied: ${id}`); } catch { say(`WeChat ID: ${id}`); }
  }));

  // only play preview videos while visible
  const vids = new IntersectionObserver((entries) => entries.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) v.play?.().catch(() => {}); else v.pause?.();
  }), { threshold: 0.2 });
  $$(".pub-thumb video[autoplay]").forEach((v) => vids.observe(v));

  // gentle reveal on scroll
  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const items = $$(".chapter, .interest, .pub-group, .news-card, .rows, .list-card");
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px 8% 0px" });
    items.forEach((el) => { el.classList.add("reveal"); io.observe(el); });
  }

  // moon face: eyes follow the pointer, wander when idle, smile on hover or tap
  const moon = $(".moon");
  if (moon) {
    moon.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); moon.click(); } });
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const look = (x, y) => { moon.style.setProperty("--lx", x.toFixed(2)); moon.style.setProperty("--ly", y.toFixed(2)); };
    let idle;
    const wander = () => { clearTimeout(idle); idle = setTimeout(() => { look(Math.random() * 2 - 1, Math.random() * 1.6 - .8); wander(); }, 2400 + Math.random() * 2000); };
    if (!calm) {
      addEventListener("pointermove", (e) => {
        const r = moon.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 240);
        look(dx / d * k, dy / d * k); wander();
      }, { passive: true });
      wander();
    }
    const smile = (ms) => { moon.classList.add("is-happy"); clearTimeout(moon.t); if (ms) moon.t = setTimeout(() => moon.classList.remove("is-happy"), ms); };
    moon.addEventListener("pointerenter", () => smile(0));
    moon.addEventListener("pointerleave", () => smile(500));
    moon.addEventListener("click", () => { moon.classList.remove("is-happy"); void moon.offsetWidth; smile(1400); });
  }

  $$('a[href^="http"]').forEach((a) => { a.target = "_blank"; a.rel = "noopener noreferrer"; });
})();

// Only the seven previously static paper thumbnails use this player.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // Keep the poster until a preview is visible. Individual pause choices survive filtering.
  const dialog = $('.clip-dialog');
  const player = $('.clip-player');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const previews = new Map();
  const limited = () => reduceMotion.matches || connection?.saveData || /^(slow-)?2g$/.test(connection?.effectiveType || '');
  function updatePreview(item) {
    const {video, link} = item;
    if (!item.visible || document.hidden || dialog.open || item.paused || (limited() && !item.manual)) {
      video.pause();
      return;
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.preview || link.href;
    video.muted = true;
    video.play().catch(() => { /* Keep a working play button if autoplay is restricted. */ });
  }
  function updateAll() { previews.forEach(updatePreview); }
  const visibility = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const item = previews.get(entry.target);
      item.visible = entry.isIntersecting && entry.intersectionRatio >= .12;
      updatePreview(item);
    });
  }, {threshold:[0,.12], rootMargin:'-52px 0px 0px 0px'}) : null;
  // Only full-length paper films get a separate full-screen shortcut. Keep native controls.
  const wide = document.createElement('button');
  wide.className = 'film-wide';
  wide.type = 'button';
  wide.setAttribute('aria-label', 'Full screen');
  wide.title = 'Full screen';
  wide.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/></svg>';
  function fitWindow(on) {
    dialog.classList.toggle('film-max', on);
    const label = on ? 'Exit full screen' : 'Full screen';
    wide.setAttribute('aria-label', label);
    wide.setAttribute('title', label);
    wide.querySelector('path').setAttribute('d', on ? 'M10 4v6H4m10-6v6h6M4 14h6v6m4 0v-6h6' : 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6');
  }
  wide.addEventListener('click', async () => {
    if (dialog.classList.contains('film-max')) { fitWindow(false); return; }
    try {
      if (player.webkitEnterFullscreen && player.webkitSupportsFullscreen) {
        player.webkitEnterFullscreen();
        return;
      }
      if (player.requestFullscreen && document.fullscreenEnabled) {
        await player.requestFullscreen();
        return;
      }
    } catch { /* Embedded windows can prohibit native fullscreen. */ }
    if (dialog.open) fitWindow(true);
  });
  dialog.addEventListener('cancel', e => {
    if (dialog.classList.contains('film-max')) { e.preventDefault(); fitWindow(false); }
  });
  dialog.addEventListener('close', () => { fitWindow(false); wide.remove(); });
  let returnTo = null;
  function enlarge(item, trigger) {
    const {box,link,video} = item;
    returnTo = trigger;
    const project = $('.pub-links a[href^="http"]', box.closest('.pub'));
    $('#clip-title').textContent = box.dataset.name;
    $('#clip-kind').textContent = box.dataset.kind;
    $('#clip-description').textContent = box.dataset.description;
    $('.clip-file').href = link.href;
    const original = $('.clip-original');
    original.href = box.dataset.original;
    original.textContent = original.href.endsWith('.mp4') ? 'Original video ↗' : 'Original figure ↗';
    // DynTrace also provides the original trajectory visualization separately.
    $('.clip-dtv')?.remove();
    if (box.dataset.dtv) {
      const dtv = original.cloneNode(false);
      dtv.className = 'clip-dtv';
      dtv.href = box.dataset.dtv;
      dtv.textContent = 'Original DTV ↗';
      original.after(dtv);
    }
    const destination = $('.clip-project');
    destination.hidden = !project;
    if (project) destination.href = project.href;
    const isFilm = video.hasAttribute('data-preview');
    dialog.classList.toggle('paper-film', isFilm);
    if (isFilm) $('.clip-close').before(wide); else wide.remove();
    player.loop = !isFilm;
    $('.film-subtitles')?.remove();
    if (box.dataset.srt) {
      // The video includes burned-in captions. Offer the source file separately.
      const subtitles = document.createElement('a');
      subtitles.className = 'film-subtitles';
      // Local Chrome opens a file: SRT in place. Use the identical TAO subtitle bytes for downloads.
      subtitles.href = location.protocol === 'file:' && box.dataset.srt === 'films/tao-film.srt'
        ? 'data:application/octet-stream;base64,MQowMDowMDowNCw3MDAgLS0+IDAwOjAwOjA4LDg0MApXaGljaCBvYmplY3QgaXMgYW5vbWFsb3VzLCBhbmQgd2hpY2ggcGl4ZWxzIGJlbG9uZyB0byBpdCBhcyBpdCBtb3Zlcz8KCjIKMDA6MDA6MDksNDQwIC0tPiAwMDowMDoxNyw5NTAKRnJhbWUtbGV2ZWwgbWV0aG9kcyBmbGFnIHRoZSB3aG9sZSBmcmFtZTsgb2JqZWN0LWxldmVsIG1ldGhvZHMgZHJhdyBhIGJveC4gVEFPIGdvZXMgZmluZXI6IHRoZSBvYmplY3QncyBwaXhlbHMsIHRyYWNrZWQgdGhyb3VnaCB0aGUgdmlkZW8uCgozCjAwOjAwOjE4LDg1MCAtLT4gMDA6MDA6MjcsNjgwClVDU0QgUGVkMiwgYSBjYW1wdXMgd2Fsa3dheS4gQSBjYXJ0IGRyaXZlcyBpbiwgdGhlbiBhIGN5Y2xpc3QuIFRoZSBkYXRhc2V0IG1hcmtzIGJvdGggcGl4ZWwgYnkgcGl4ZWw6IHRoZSBncm91bmQgdHJ1dGguCgo0CjAwOjAwOjI4LDU4MCAtLT4gMDA6MDA6MzMsMjgwCkFuIG9iamVjdC1sZXZlbCBkZXRlY3RvciBib3hlcyBldmVyeSBvYmplY3QgYW5kIHNjb3JlcyBpdCBmcm9tIHBvc2UgYW5kIGRlcHRoLgoKNQowMDowMDozMyw3ODAgLS0+IDAwOjAwOjM3LDQ2MApCb3hlcyBhYm92ZSBhIHRocmVzaG9sZCBhcmUgY2FuZGlkYXRlcywgYW5kIG1hbnkgYXJlIGZhbHNlIGFsYXJtcy4KCjYKMDA6MDA6MzcsOTYwIC0tPiAwMDowMDo0NCw0OTAKU28gYm94ZXMgYXJlIGZpbHRlcmVkIG92ZXIgdGltZTogYSBib3gga2VlcHMgaXRzIGxhYmVsIG9ubHkgaWYgaXQgb3ZlcmxhcHMgdGhlIHNhbWUgb2JqZWN0IGluIHRocmVlIG9mIHRoZSBmaXZlIG5laWdoYm91cmluZyBmcmFtZXMuCgo3CjAwOjAwOjQ0LDk5MCAtLT4gMDA6MDA6NTYsNDMwClN1cnZpdmluZyBib3hlcyBhbmQgdGhlaXIgY2VudHJlcyBiZWNvbWUgU0FNIDIgcHJvbXB0cyBldmVyeSBmZXcgZnJhbWVzLCBhbmQgdGhlIG1hc2tzIHByb3BhZ2F0ZSB0aHJvdWdoIHRoZSB2aWRlby4gU0FNIDIgc3RheXMgZnJvemVuOyBvbmx5IHRoZSBzY29yZXIgaXMgZmluZS10dW5lZC4KCjgKMDA6MDA6NTcsMzMwIC0tPiAwMDowMTowMywyMjAKV2l0aG91dCB0aGUgZmlsdGVyaW5nLCBTQU0gMiBkcmlmdHM6IHJlZHVuZGFudCBwcm9tcHRzIHBpbGUgdXAsIGFuZCBQaXhlbC1GMSBmYWxscyB0b3dhcmQgemVyby4KCjkKMDA6MDE6MDQsMTIwIC0tPiAwMDowMToxMCw0MDAKRml2ZSBmcmFtZXMgaW4gb3JkZXIgb24gdGhhdCB3YWxrd2F5LiBHcm91bmQgdHJ1dGggaXMgb24gdG9wLCBUQU8gaXMgaW4gdGhlIG1pZGRsZSwgYW5kIERSQUVNIGlzIGJlbG93LgoKMTAKMDA6MDE6MTEsMzAwIC0tPiAwMDowMToxNyw5NDAKT24gUGVkMiwgUGl4ZWwtRjEgaXMgNjQuMTsgdGhlIGJlc3QgYWRhcHRlZCBpbWFnZSBkZXRlY3RvciByZWFjaGVzIDExLjIuCgoxMQowMDowMToxOCw0NDAgLS0+IDAwOjAxOjI3LDUwMApPYmplY3QtbGV2ZWwgc2NvcmVzIHJlYWNoIDgzLjYgYW5kIDkzLjIsIGFib3ZlIHRoZSBwcmlvciBiZXN0IG9mIDc0LjAgYW5kIDkxLjIuCgoxMgowMDowMToyOCwxMDAgLS0+IDAwOjAxOjM2LDE3MApWaWRlbyB0cmFja2luZyBsaWZ0cyBQaXhlbC1GMSBmcm9tIDMzLjAgdG8gNTIuMjsgZmlsdGVyaW5nIGJyaW5ncyBpdCB0byA2NC4xLgoKMTMKMDA6MDE6MzcsMTcwIC0tPiAwMDowMTo0MSw0MTAKV2hpY2ggb2JqZWN0LCBhbmQgd2hpY2ggcGl4ZWxzOiBhIGZpbHRlcmVkIGJveCBwcm9tcHQgaXMgZW5vdWdoIHRvIHRyYWNrIHRoZSBhbnN3ZXIuCg=='
        : box.dataset.srt;
      subtitles.download = box.dataset.srt.split('/').pop();
      subtitles.textContent = 'English SRT ↓';
      $('.clip-links').append(subtitles);
    }
    player.poster = box.dataset.cover || video.poster;
    player.src = link.href;
    player.defaultMuted = !isFilm;
    player.muted = !isFilm;
    player.setAttribute('aria-label', box.dataset.name + (isFilm ? ' · English narration and burned-in captions' : ' video'));
    dialog.showModal();
    if (isFilm) { dialog.scrollTop = 0; $('.clip-file').textContent = 'Full MP4 ↗'; }
    else $('.clip-file').textContent = 'Open MP4 ↗';
    document.documentElement.classList.add('player-open');
    updateAll();
    player.play().catch(() => { /* Native controls remain available. */ });
  }
  $$('.added-preview').forEach(box => {
    const video = $('video',box), link = $('.clip-open',box), toggle = $('.clip-toggle',box);
    const item = {video, link, box, visible: false, manual: false, paused: false};
    previews.set(video,item);
    video.defaultMuted = true;
    video.muted = true;
    function setButton() {
      const action = video.paused ? 'Play' : 'Pause';
      toggle.classList.toggle('playing', !video.paused);
      toggle.setAttribute('aria-label', `${action} ${box.dataset.name} preview`);
      toggle.title = action + ' preview';
    }
    video.addEventListener('play',setButton);
    video.addEventListener('pause',setButton);
    video.addEventListener('error',() => { toggle.hidden = true; });
    toggle.hidden = !visibility;
    setButton();
    toggle.addEventListener('click',() => {
      item.paused = !video.paused;
      item.manual = !item.paused;
      updatePreview(item);
    });
    const filmEntry = $('.film-entry', box.closest('.pub'));
    for (const trigger of [link, filmEntry].filter(Boolean)) {
      trigger.addEventListener('click', e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !dialog.showModal) return;
        e.preventDefault();
        if (filmEntry && !e.isTrusted) return;
        enlarge(item, trigger);
      });
    }
    visibility?.observe(video);
  });
  function silenceFilm() {
    if (!dialog.classList.contains('paper-film')) return;
    player.muted = true;
    player.pause();
  }
  function closePlayer() {
    silenceFilm();
    dialog.close();
  }
  dialog.addEventListener('cancel', event => { if (!event.defaultPrevented) silenceFilm(); });
  window.addEventListener('pagehide', silenceFilm);
  $('.clip-close').addEventListener('click', closePlayer);
  dialog.addEventListener('click',event => {
    const b = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom)) closePlayer();
  });
  dialog.addEventListener('close',() => {
    player.muted = true;
    player.pause();
    player.removeAttribute('src');
    player.removeAttribute('poster');
    player.load();
    document.documentElement.classList.remove('player-open');
    returnTo?.focus({preventScroll:true});
    updateAll();
  });
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) player.pause();
    updateAll();
  });
  window.addEventListener('pageshow',updateAll);
  reduceMotion.addEventListener?.('change',updateAll);
  connection?.addEventListener?.('change',updateAll);

})();
