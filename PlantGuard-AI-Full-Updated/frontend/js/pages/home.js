// Home: hero, features, how it works, and the demo library as a slideshow.
(function () {
  const PG = window.PG;
  const esc = PG.esc;
  const INTERVAL_MS = 4500;

  const FEATURES = [
    ['zap', 'Instant demo analysis', 'Clearly labelled images are read from their filename and reported in seconds.'],
    ['camera', 'AI vision for any photo', 'Upload your own leaf and the AI identifies the plant, disease and health status.'],
    ['file-text', 'Professional care reports', 'Symptoms, causes, treatment, watering, sunlight and recovery time, exportable as PDF.'],
  ];

  const STEPS = [
    ['upload-cloud', 'Upload a leaf photo', 'Use any JPG, PNG or WEBP image up to 10 MB.'],
    ['sparkles', 'PlantGuard picks the route', 'Clear labels take the fast path. Everything else goes to AI Vision.'],
    ['leaf', 'Get your care plan', 'Read the report, chat with the Plant Doctor and track your plants over time.'],
  ];

  PG.route('/', (host) => {
    host.innerHTML = `
      <section class="pt-8 md:pt-14 text-center max-w-4xl mx-auto animate-fade-up">
        <span class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/70 border border-white text-secondary text-sm font-semibold shadow-sm">
          ${PG.icon('leaf', 'w-[15px] h-[15px]')} PlantGuard AI
        </span>
        <h1 class="mt-6 text-5xl md:text-7xl font-bold text-dark tracking-tight leading-[1.05]">
          Your Intelligent <span class="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">Plant Health</span> Assistant
        </h1>
        <p class="mt-6 text-lg md:text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed">
          Upload a leaf and get an instant diagnosis with a clear, practical care plan. Then ask the Plant Doctor anything about it.
        </p>
        <div class="mt-10 flex flex-col sm:flex-row gap-4 justify-center">
          <a href="#/detect" class="px-8 py-4 rounded-2xl bg-primary text-white font-semibold shadow-xl shadow-primary/30 hover:bg-secondary hover:-translate-y-0.5 transition-all">Upload your plant</a>
          <a href="#/doctor" class="px-8 py-4 rounded-2xl glass font-semibold text-dark hover:-translate-y-0.5 transition-all inline-flex items-center justify-center gap-2">${PG.icon('message-circle', 'w-[18px] h-[18px]')} Ask the Plant Doctor</a>
        </div>
      </section>

      <section class="grid md:grid-cols-3 gap-6 mt-24">
        ${FEATURES.map(([icon, title, text]) => `
          <div class="glass rounded-3xl p-8 animate-fade-up">
            <div class="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-5">${PG.icon(icon, 'w-6 h-6')}</div>
            <h3 class="text-xl font-bold text-dark mb-2">${esc(title)}</h3>
            <p class="text-gray-600 leading-relaxed">${esc(text)}</p>
          </div>`).join('')}
      </section>

      <section class="glass rounded-[2rem] p-8 md:p-14 mt-24">
        <div class="text-center mb-12">
          <h2 class="text-3xl md:text-4xl font-bold text-dark">How it works</h2>
          <p class="text-gray-500 mt-3">Three steps from photo to plan.</p>
        </div>
        <div class="grid md:grid-cols-3 gap-8">
          ${STEPS.map(([icon, title, text], i) => `
            <div class="text-center">
              <div class="mx-auto w-16 h-16 rounded-2xl bg-white shadow-md flex items-center justify-center text-primary mb-4 relative">
                ${PG.icon(icon, 'w-7 h-7')}
                <span class="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-secondary text-white text-xs font-bold flex items-center justify-center">${i + 1}</span>
              </div>
              <h3 class="font-bold text-dark mb-2">${esc(title)}</h3>
              <p class="text-gray-600 text-sm leading-relaxed">${esc(text)}</p>
            </div>`).join('')}
        </div>
      </section>

      <section id="try" class="mt-24">
        <div class="text-center mb-10">
          <span class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-secondary text-sm font-semibold mb-4">${PG.icon('leaf', 'w-[15px] h-[15px]')} Plant disease library</span>
          <h2 class="text-3xl md:text-4xl font-bold text-dark">Try a built-in example</h2>
          <p class="text-gray-500 mt-3 max-w-xl mx-auto">Browse the samples one at a time, then press <span class="font-semibold">Try Demo</span> for an instant care report.</p>
        </div>
        <div id="slideshow">${PG.ui.spinner('Loading examples…')}</div>
      </section>`;

    const area = host.querySelector('#slideshow');
    let demos = [];
    let index = 0;
    let timer = null;

    function startTimer() {
      stopTimer();
      if (demos.length > 1) timer = setInterval(() => go(index + 1, true), INTERVAL_MS);
    }
    function stopTimer() {
      if (timer) clearInterval(timer);
      timer = null;
    }

    // Only the current slide is in the page, so only one image is loaded at a time.
    function render() {
      const item = demos[index];
      area.innerHTML = `
        <div class="relative max-w-md mx-auto" data-pause>
          <div class="glass rounded-3xl overflow-hidden animate-fade-up" key="${index}">
            <div class="relative h-72 bg-gray-100">
              <img src="${esc(PG.absoluteUrl(item.image))}" alt="${esc(item.disease)}" class="w-full h-full object-cover" />
              <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/90 text-xs font-semibold text-sky-700 shadow-sm">Demo</span>
              <span class="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/40 text-white text-xs font-semibold">${index + 1} / ${demos.length}</span>
            </div>
            <div class="p-6 text-center">
              <p class="text-xs font-semibold uppercase tracking-wider text-primary">${esc(item.plant)}</p>
              <h3 class="font-bold text-dark text-xl leading-snug mt-1">${esc(item.disease)}</h3>
              <button data-try="${index}" class="mt-5 w-full py-3 rounded-2xl bg-primary text-white font-semibold shadow-md shadow-primary/25 hover:bg-secondary transition-colors">Try Demo</button>
            </div>
          </div>
          <button data-go="-1" title="Previous" class="absolute -left-3 md:-left-6 top-[36%] w-11 h-11 rounded-full glass flex items-center justify-center text-dark hover:bg-white transition-colors">${PG.icon('chevron-left', 'w-5 h-5')}</button>
          <button data-go="1" title="Next" class="absolute -right-3 md:-right-6 top-[36%] w-11 h-11 rounded-full glass flex items-center justify-center text-dark hover:bg-white transition-colors">${PG.icon('chevron-right', 'w-5 h-5')}</button>
          <div class="flex justify-center flex-wrap gap-2 mt-6 max-w-md mx-auto">
            ${demos.map((_, i) => `<button data-dot="${i}" title="Slide ${i + 1}" class="h-2.5 rounded-full transition-all ${i === index ? 'w-7 bg-primary' : 'w-2.5 bg-primary/25 hover:bg-primary/50'}"></button>`).join('')}
          </div>
        </div>`;
      PG.icons();
    }

    function go(to, fromTimer) {
      if (!demos.length) return;
      index = (to + demos.length) % demos.length;
      render();
      if (!fromTimer) startTimer(); // a manual change restarts the timer
    }

    host.addEventListener('click', (e) => {
      const tryBtn = e.target.closest('[data-try]');
      if (tryBtn) {
        sessionStorage.setItem(PG.DEMO_KEY, JSON.stringify(demos[Number(tryBtn.dataset.try)]));
        return PG.go('/detect');
      }
      const step = e.target.closest('[data-go]');
      if (step) return go(index + Number(step.dataset.go));
      const dot = e.target.closest('[data-dot]');
      if (dot) go(Number(dot.dataset.dot));
    });

    // Pause while the mouse is over the slideshow so visitors can read it.
    host.addEventListener('mouseover', (e) => { if (e.target.closest('[data-pause]')) stopTimer(); });
    host.addEventListener('mouseout', (e) => { if (e.target.closest('[data-pause]')) startTimer(); });

    (async () => {
      try {
        demos = await PG.api.library();
        if (!demos.length) {
          area.innerHTML = '<p class="text-center text-gray-500">No demo examples are available yet. Upload your own plant to get started.</p>';
          return;
        }
        render();
        startTimer();
      } catch (err) {
        area.innerHTML = PG.ui.error(PG.errorMessage(err));
        PG.icons();
      }
    })();

    return stopTimer;
  });
})();