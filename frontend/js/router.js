// Hash-based router: #/detect, #/history/:id, and so on.
(function () {
  const PG = window.PG;
  const routes = [];
  let teardown = null;
  let token = 0;

  // Register a page. The render function receives (host, params) and may return a cleanup function.
  PG.route = (pattern, render) => {
    const keys = [];
    const source = pattern.replace(/:(\w+)/g, (_, key) => {
      keys.push(key);
      return '([^/]+)';
    });
    routes.push({ re: new RegExp('^' + source + '$'), keys, render });
  };

  function setActiveNav(path) {
    document.querySelectorAll('[data-nav]').forEach((a) => {
      const base = a.dataset.nav;
      const active = path === base || path.startsWith(base + '/');
      a.classList.toggle('is-active', active);
    });
  }

  async function render() {
    const path = location.hash.replace(/^#/, '') || '/';
    const app = document.getElementById('app');
    const my = ++token;

    if (teardown) {
      try { teardown(); } catch (err) { console.warn(err); }
      teardown = null;
    }
    setActiveNav(path);
    window.scrollTo({ top: 0 });

    // A fresh host element per page, so listeners from one page never leak into another.
    const host = document.createElement('div');
    host.className = 'max-w-6xl mx-auto';
    app.replaceChildren(host);

    let hit = null;
    for (const r of routes) {
      const m = r.re.exec(path);
      if (m) { hit = { r, m }; break; }
    }
    if (!hit) {
      host.innerHTML = PG.ui.empty({
        icon: 'search',
        title: 'Page not found',
        text: 'That page does not exist.',
        action: '<a href="#/" class="px-5 py-2.5 rounded-xl bg-primary text-white font-semibold">Go home</a>',
      });
      PG.icons();
      return;
    }

    const params = {};
    hit.r.keys.forEach((key, i) => { params[key] = decodeURIComponent(hit.m[i + 1]); });

    try {
      const cleanup = await hit.r.render(host, params);
      if (my !== token) {
        if (typeof cleanup === 'function') cleanup();
        return;
      }
      if (typeof cleanup === 'function') teardown = cleanup;
    } catch (err) {
      console.error(err);
      if (my === token) host.innerHTML = PG.ui.error('Something went wrong loading this page.');
    }
    PG.icons();
  }

  PG.render = render;
  PG.go = (path) => { location.hash = '#' + path; };
  PG.start = () => {
    window.addEventListener('hashchange', render);
    render();
  };
})();
