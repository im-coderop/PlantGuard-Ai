// Library: built-in demo examples, plus a detail page that generates the full report on demand.
(function () {
  const PG = window.PG;
  const esc = PG.esc;

  PG.route('/library', async (host) => {
    host.innerHTML = `
      <div class="animate-fade-up">
        ${PG.ui.pageHeader({ title: 'Disease library', subtitle: '' })}
      </div>
      <div class="glass rounded-2xl p-4 mb-8 flex flex-col md:flex-row gap-4">
        <div class="relative flex-1">
          <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">${PG.icon('search', 'w-[18px] h-[18px]')}</span>
          <input id="q" placeholder="Search plant or disease…" class="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/80 border border-white focus:outline-none focus:ring-2 focus:ring-primary/40" />
        </div>
        <select id="plant" class="px-4 py-2.5 rounded-xl bg-white/80 border border-white focus:outline-none focus:ring-2 focus:ring-primary/40">
          <option value="">All plants</option>
        </select>
      </div>
      <div id="grid">${PG.ui.spinner('Loading library…')}</div>`;

    const $ = (sel) => host.querySelector(sel);
    let items = [];

    function draw() {
      const q = $('#q').value.trim().toLowerCase();
      const plant = $('#plant').value;
      const visible = items.filter(
        (i) => (!plant || i.plant === plant) && (!q || i.plant.toLowerCase().includes(q) || i.disease.toLowerCase().includes(q)),
      );
      $('#grid').innerHTML = visible.length
        ? `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">${visible.map((item) => `
            <a href="#/library/${encodeURIComponent(item.id)}" class="glass rounded-3xl overflow-hidden group hover:-translate-y-1 transition-transform duration-300 flex flex-col">
              <div class="h-44 bg-gray-100 overflow-hidden">
                <img src="${esc(PG.absoluteUrl(item.image))}" alt="${esc(item.disease)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div class="p-5 flex-1 flex flex-col">
                <p class="text-xs font-semibold uppercase tracking-wider text-primary">${esc(item.plant)}</p>
                <h3 class="font-bold text-dark text-lg">${esc(item.disease)}</h3>
                <span class="mt-auto pt-4 flex items-center text-sm font-semibold text-primary group-hover:text-secondary">View care report ${PG.icon('chevron-right', 'w-4 h-4')}</span>
              </div>
            </a>`).join('')}</div>`
        : PG.ui.empty({ icon: 'book-open', title: 'No matching diseases', text: 'Try a different search or plant.' });
      PG.icons();
    }

    try {
      items = await PG.api.library();
      const plants = [...new Set(items.map((i) => i.plant))].sort();
      $('#plant').insertAdjacentHTML('beforeend', plants.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join(''));
      draw();
    } catch (err) {
      $('#grid').innerHTML = PG.ui.error(PG.errorMessage(err));
      PG.icons();
    }

    $('#q').addEventListener('input', draw);
    $('#plant').addEventListener('change', draw);
  });

  PG.route('/library/:id', async (host, { id }) => {
    host.innerHTML = PG.ui.spinner('Writing care report…');
    try {
      const item = await PG.api.libraryItem(id);
      const { report } = await PG.api.report(item);
      host.innerHTML = `
        <div class="max-w-5xl mx-auto animate-fade-up">
          <a href="#/library" class="inline-flex items-center gap-2 text-gray-500 hover:text-primary font-medium mb-8">${PG.icon('arrow-left', 'w-[18px] h-[18px]')} Back to library</a>
          <div class="glass rounded-3xl p-8 md:p-10">
            <div class="grid md:grid-cols-5 gap-8">
              <div class="md:col-span-2 rounded-2xl overflow-hidden bg-white/60 aspect-square">
                <img src="${esc(PG.absoluteUrl(item.image))}" alt="${esc(item.disease)}" class="w-full h-full object-cover" />
              </div>
              <div class="md:col-span-3">
                ${PG.renderReport({
                  report,
                  plant: item.plant,
                  disease: item.disease,
                  isHealthy: item.isHealthy,
                  mode: 'demo',
                  notice: 'Demo library: label read from the filename. Report generated on demand.',
                })}
              </div>
            </div>
          </div>
        </div>`;
    } catch (err) {
      host.innerHTML = PG.ui.error(PG.errorMessage(err, 'This report could not be loaded.'));
    }
    PG.icons();
  });
})();
