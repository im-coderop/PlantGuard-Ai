// Detect: upload a photo or open a demo, then show the report and actions.
(function () {
  const PG = window.PG;
  const esc = PG.esc;
  const MAX_BYTES = 10 * 1024 * 1024;
  const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

  const STEPS = ['Reading the image…', 'Identifying the plant…', 'Checking symptoms and causes…', 'Writing your care plan…'];

  function loadingView() {
    return `
      <div class="flex flex-col items-center justify-center text-center py-12 animate-fade-up">
        <div class="relative w-28 h-28 mb-6">
          <span class="absolute inset-0 rounded-full bg-primary/20 animate-ping"></span>
          <span class="absolute inset-3 rounded-full bg-primary/30 animate-pulse"></span>
          <div class="absolute inset-0 flex items-center justify-center text-primary leaf-sway">${PG.icon('leaf', 'w-12 h-12')}</div>
        </div>
        <h3 class="text-lg font-bold text-dark mb-2">Generating your care report</h3>
        <p id="pd-step" class="text-sm text-gray-500 h-5 transition-opacity duration-200">${STEPS[0]}</p>
        <div class="mt-6 w-56 h-1.5 rounded-full bg-primary/15 overflow-hidden">
          <div class="h-full w-1/3 rounded-full bg-primary loading-bar"></div>
        </div>
      </div>`;
  }

  PG.route('/detect', (host) => {
    const state = { file: null, preview: null, loading: false, error: null, result: null };
    let stepTimer = null;

    // Cycles the loader text so the wait feels like progress.
    function startSteps() {
      stopSteps();
      let i = 0;
      stepTimer = setInterval(() => {
        i = (i + 1) % STEPS.length;
        const el = host.querySelector('#pd-step');
        if (!el) return;
        el.style.opacity = '0';
        setTimeout(() => { el.textContent = STEPS[i]; el.style.opacity = '1'; }, 200);
      }, 1800);
    }
    function stopSteps() {
      if (stepTimer) clearInterval(stepTimer);
      stepTimer = null;
    }

    host.innerHTML = `
      <div class="animate-fade-up">
        ${PG.ui.pageHeader({
          title: 'Analyze a plant',
          subtitle: 'Upload a leaf photo, or try a built-in demo from the home page. PlantGuard picks the fastest reliable way to diagnose it.',
        })}
      </div>
      <div class="grid lg:grid-cols-2 gap-8 items-start">
        <div id="left" class="glass rounded-3xl p-6 flex flex-col"></div>
        <div id="right" class="glass rounded-3xl p-6 min-h-[360px]"></div>
      </div>`;

    const left = host.querySelector('#left');
    const right = host.querySelector('#right');

    function drawLeft() {
      if (!state.preview) {
        left.innerHTML = `
          <label class="flex-1 min-h-[360px] border-2 border-dashed border-primary/30 rounded-2xl flex flex-col items-center justify-center p-8 text-center hover:bg-white/60 hover:border-primary transition-colors cursor-pointer">
            <div class="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-5">${PG.icon('upload-cloud', 'w-[30px] h-[30px]')}</div>
            <h3 class="text-lg font-bold text-dark mb-1">Choose a plant image</h3>
            <p class="text-sm text-gray-500">JPG, PNG or WEBP, up to 10 MB</p>
            <input data-file type="file" class="hidden" accept="image/jpeg,image/png,image/webp" />
          </label>`;
      } else {
        left.innerHTML = `
          <div class="flex flex-col flex-1">
            <div class="relative rounded-2xl overflow-hidden bg-white/60 mb-5">
                <img src="${esc(state.preview)}" alt="Selected leaf" class="block w-full max-h-[420px] object-contain mx-auto" />
              <button data-action="reset" class="absolute top-3 right-3 p-2 bg-white/90 hover:bg-white text-gray-700 rounded-full shadow-md" title="Remove image">${PG.icon('x', 'w-[18px] h-[18px]')}</button>
            </div>
            <button data-action="analyze" ${state.loading ? 'disabled' : ''}
              class="w-full py-4 rounded-2xl font-bold text-white shadow-lg shadow-primary/25 flex items-center justify-center gap-2 transition-all ${state.loading ? 'bg-primary/70 cursor-wait' : 'bg-primary hover:bg-secondary hover:-translate-y-0.5'}">
              ${PG.icon('search', `w-5 h-5 ${state.loading ? 'animate-pulse' : ''}`)}
              ${state.loading ? 'Analyzing…' : state.result ? 'Analyze again' : 'Analyze plant'}
            </button>
          </div>`;
      }
      if (state.error) {
        left.insertAdjacentHTML('beforeend', `
          <div class="mt-5 p-4 bg-rose-50 text-rose-700 border border-rose-100 rounded-2xl flex gap-3 items-start animate-fade-up">
            ${PG.icon('alert-circle', 'w-5 h-5 shrink-0 mt-0.5')}<p class="text-sm font-medium">${esc(state.error)}</p>
          </div>`);
      }
    }

    function drawRight() {
      if (state.loading) {
        right.innerHTML = loadingView();
      } else if (state.result && state.result.status === 'uncertain') {
        right.innerHTML = `
          <div class="text-center py-10 animate-fade-up">
            <div class="w-16 h-16 bg-orange-100 text-orange-500 rounded-full flex items-center justify-center mx-auto mb-5">${PG.icon('alert-circle', 'w-[30px] h-[30px]')}</div>
            <h3 class="text-xl font-bold text-dark mb-2">Not confident enough to diagnose</h3>
            <p class="text-gray-600 mb-4">${esc(state.result.message)}</p>
            <p class="text-sm text-gray-500">Try a closer, well-lit photo of a single leaf.</p>
          </div>`;
      } else if (state.result) {
        const r = state.result;
        right.innerHTML = `
          <div class="space-y-6 animate-fade-up">
            <div class="flex items-center gap-4">
              ${state.preview ? `<img src="${esc(state.preview)}" alt="${esc(r.plant)}" class="w-20 h-20 rounded-2xl object-cover shadow-md shrink-0" />` : ''}
              <div class="min-w-0">
                <div class="mb-2">${PG.ui.modeBadge(r.mode)}</div>
                <p class="text-xs font-semibold uppercase tracking-widest text-primary">${esc(r.plant)}</p>
                <h2 class="text-xl font-bold text-dark truncate">${r.isHealthy ? 'Healthy plant' : esc(r.disease)}</h2>
              </div>
            </div>
            ${PG.renderReport({ report: r.report, plant: r.plant, disease: r.disease, isHealthy: r.isHealthy, notice: r.notice })}
            <div class="flex flex-wrap gap-3 pt-2">
              <a href="#/doctor" class="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-white font-semibold shadow-lg shadow-primary/25 hover:bg-secondary transition-colors">${PG.icon('message-circle', 'w-[18px] h-[18px]')} Chat with Plant Doctor</a>
              <button data-action="reset" class="inline-flex items-center gap-2 px-5 py-3 rounded-2xl glass font-semibold text-dark hover:-translate-y-0.5 transition-transform">${PG.icon('rotate-ccw', 'w-[18px] h-[18px]')} Analyze another image</button>
              ${r.scanId ? `<a href="#/history/${encodeURIComponent(r.scanId)}" class="inline-flex items-center gap-2 px-2 py-3 text-sm font-semibold text-primary hover:text-secondary">Open saved report ${PG.icon('arrow-right', 'w-4 h-4')}</a>` : ''}
            </div>
          </div>`;
      } else {
        right.innerHTML = `
          <div class="h-full min-h-[320px] flex flex-col items-center justify-center text-center text-gray-400 py-16">
            ${PG.icon('leaf', 'w-16 h-16 mb-4 opacity-25')}
            <p>Your diagnosis and care report will appear here.</p>
          </div>`;
      }
    }

    function draw() {
      drawLeft();
      drawRight();
      PG.icons();
      if (state.loading) startSteps();
      else stopSteps();
    }

    async function run(file) {
      state.loading = true;
      state.error = null;
      state.result = null;
      draw();
      try {
        state.result = await PG.api.analyze(file);
        if (state.result.status === 'success') {
          PG.session.set({
            plant: state.result.plant, disease: state.result.disease,
            isHealthy: state.result.isHealthy, mode: state.result.mode, scanId: state.result.scanId,
          });
        }
      } catch (err) {
        state.error = PG.errorMessage(err, 'We could not analyze this image. Please try again.');
      } finally {
        state.loading = false;
        draw();
      }
    }

    function useFile(file) {
      if (state.preview) URL.revokeObjectURL(state.preview);
      state.file = file;
      state.preview = URL.createObjectURL(file);
      run(file);
    }

    function reset() {
      if (state.preview) URL.revokeObjectURL(state.preview);
      Object.assign(state, { file: null, preview: null, loading: false, error: null, result: null });
      draw();
    }

    host.addEventListener('change', (e) => {
      if (!e.target.matches('[data-file]')) return;
      const file = e.target.files[0];
      state.error = null;
      state.result = null;
      if (!file) return draw();
      if (!ACCEPTED.includes(file.type)) { state.error = 'Please upload a JPG, PNG or WEBP image.'; return draw(); }
      if (file.size > MAX_BYTES) { state.error = 'That image is larger than 10 MB. Please choose a smaller one.'; return draw(); }
      useFile(file);
    });

    host.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      if (btn.dataset.action === 'reset') reset();
      if (btn.dataset.action === 'analyze' && state.file) run(state.file);
    });

    // Opening a demo from the home page: fetch the built-in image, keep its filename, analyze it.
    const pending = sessionStorage.getItem(PG.DEMO_KEY);
    sessionStorage.removeItem(PG.DEMO_KEY);
    if (pending) {
      let demo = null;
      try { demo = JSON.parse(pending); } catch { demo = null; }
      if (demo) {
        state.loading = true;
        draw();
        fetch(PG.absoluteUrl(demo.image))
          .then((res) => { if (!res.ok) throw new Error('missing'); return res.blob(); })
          .then((blob) => useFile(new File([blob], demo.id, { type: blob.type || 'image/jpeg' })))
          .catch(() => {
            state.loading = false;
            state.error = 'That demo image could not be loaded. Please try another one.';
            draw();
          });
      }
    }

    draw();
    return () => { stopSteps(); if (state.preview) URL.revokeObjectURL(state.preview); };
  });
})();
