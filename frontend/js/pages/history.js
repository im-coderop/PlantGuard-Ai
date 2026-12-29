// History: search, filter and reopen saved scans. Scan details live at #/history/:id.
(function () {
  const PG = window.PG;
  const esc = PG.esc;
  const selectClass = 'px-4 py-2.5 rounded-xl bg-white/80 border border-white focus:outline-none focus:ring-2 focus:ring-primary/40';

  PG.route('/history', (host) => {
    host.innerHTML = `
      <div class="animate-fade-up">
        ${PG.ui.pageHeader({
          title: 'Scan history',
          subtitle: 'Every analysis you have run, ready to reopen.',
          actions: `<button id="clear-all" disabled class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 text-rose-600 font-medium hover:bg-rose-100 disabled:opacity-40 transition-colors">${PG.icon('trash-2', 'w-[17px] h-[17px]')} Clear history</button>`,
        })}
      </div>
      <div class="glass rounded-2xl p-4 mb-8 flex flex-col md:flex-row gap-4">
        <div class="relative flex-1">
          <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">${PG.icon('search', 'w-[18px] h-[18px]')}</span>
          <input id="q" placeholder="Search by plant or disease…" class="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/80 border border-white focus:outline-none focus:ring-2 focus:ring-primary/40" />
        </div>
        <select id="status" class="${selectClass}">
          <option value="">All results</option>
          <option value="healthy">Healthy</option>
          <option value="diseased">Diseased</option>
        </select>
        <select id="sort" class="${selectClass}">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>
      <div id="grid"></div>`;

    const $ = (sel) => host.querySelector(sel);
    let timer = null;
    let scans = [];

    async function load() {
      $('#grid').innerHTML = PG.ui.spinner('Loading history…');
      try {
        scans = await PG.api.listScans({ q: $('#q').value.trim(), status: $('#status').value, sort: $('#sort').value });
        $('#clear-all').disabled = scans.length === 0;
        if (scans.length === 0) {
          const filtered = $('#q').value || $('#status').value;
          $('#grid').innerHTML = PG.ui.empty({
            icon: 'search',
            title: filtered ? 'No scans match your filters' : 'No scans yet',
            text: filtered ? 'Try a different search or clear the filters.' : 'Analyze a plant and its report will be saved here.',
          });
        } else {
          $('#grid').innerHTML = `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">${scans.map((s) => PG.ui.scanCard(s)).join('')}</div>`;
        }
      } catch (err) {
        $('#grid').innerHTML = PG.ui.error(PG.errorMessage(err));
      }
      PG.icons();
    }

    $('#q').addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(load, 300);
    });
    $('#status').addEventListener('change', load);
    $('#sort').addEventListener('change', load);

    host.addEventListener('click', async (e) => {
      const del = e.target.closest('[data-delete]');
      if (del) {
        if (!window.confirm('Delete this scan and its image?')) return;
        try { await PG.api.deleteScan(del.dataset.delete); } catch (err) { window.alert(PG.errorMessage(err)); }
        return load();
      }
      if (e.target.closest('#clear-all')) {
        if (!window.confirm('Delete ALL scans and their images? This cannot be undone.')) return;
        try { await PG.api.clearScans(); } catch (err) { window.alert(PG.errorMessage(err)); }
        load();
      }
    });

    load();
    return () => clearTimeout(timer);
  });

  // Single scan: full report, PDF export and delete.
  PG.route('/history/:id', async (host, { id }) => {
    host.innerHTML = PG.ui.spinner('Opening report…');
    let scan;
    try {
      scan = await PG.api.getScan(id);
    } catch (err) {
      host.innerHTML = PG.ui.error(PG.errorMessage(err, 'This scan could not be found.'));
      return;
    }

    host.innerHTML = `
      <div class="max-w-5xl mx-auto animate-fade-up">
        <div class="flex flex-wrap justify-between items-center gap-4 mb-8 no-print">
          <a href="#/history" class="inline-flex items-center gap-2 text-gray-500 hover:text-primary font-medium">${PG.icon('arrow-left', 'w-[18px] h-[18px]')} Back to history</a>
          <div class="flex gap-3">
            <button data-action="delete" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 text-rose-600 font-medium hover:bg-rose-100 transition-colors">${PG.icon('trash-2', 'w-4 h-4')} Delete</button>
            <button data-action="pdf" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-semibold shadow-lg shadow-primary/25 hover:bg-secondary transition-colors">${PG.icon('download', 'w-4 h-4')} Export PDF</button>
          </div>
        </div>
        <div class="glass rounded-3xl p-8 md:p-10">
          <div id="report" class="space-y-8">
            <div class="grid md:grid-cols-5 gap-8">
              <div class="md:col-span-2 rounded-2xl overflow-hidden bg-white/60 aspect-square">
                <img src="${esc(PG.absoluteUrl(scan.imageUrl))}" crossorigin="anonymous" alt="${esc(scan.disease)}" class="w-full h-full object-cover" />
              </div>
              <div class="md:col-span-3 flex flex-col justify-center">
                <h1 class="text-3xl font-bold text-dark tracking-tight">Plant care report</h1>
                <p class="text-gray-500 mt-2 flex items-center gap-1.5">${PG.icon('calendar', 'w-[15px] h-[15px]')} ${esc(PG.formatDateTime(scan.createdAt))}</p>
                ${scan.originalFileName ? `<p class="text-xs text-gray-400 mt-2 truncate">File: ${esc(scan.originalFileName)}</p>` : ''}
              </div>
            </div>
            ${PG.renderReport({
              report: scan.report,
              plant: scan.plant,
              disease: scan.disease,
              isHealthy: scan.isHealthy,
              mode: scan.mode,
              notice: scan.mode === 'demo' ? 'Demo Mode: label read from the filename.' : 'AI Vision Mode: identified from the photo.',
            })}
          </div>
        </div>
      </div>`;
    PG.icons();

    host.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      if (btn.dataset.action === 'pdf') {
        window.html2pdf()
          .set({
            margin: 10,
            filename: `PlantGuard_${scan.plant}_${scan.isHealthy ? 'Healthy' : scan.disease}.pdf`.replace(/\s+/g, '_'),
            image: { type: 'jpeg', quality: 0.95 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          })
          .from(host.querySelector('#report'))
          .save();
      }
      if (btn.dataset.action === 'delete') {
        if (!window.confirm('Delete this scan and its image?')) return;
        try {
          await PG.api.deleteScan(id);
          PG.go('/history');
        } catch (err) {
          window.alert(PG.errorMessage(err));
        }
      }
    });
  });
})();
