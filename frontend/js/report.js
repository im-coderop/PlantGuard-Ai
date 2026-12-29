// The care report, shared by Detect, Scan details and the demo library.
(function () {
  const PG = window.PG;
  const esc = PG.esc;

  const list = (title, items) =>
    items && items.length
      ? `<section>
          <h4 class="font-bold text-dark mb-2">${esc(title)}</h4>
          <ul class="space-y-2 text-sm text-gray-700">
            ${items.map((i) => `<li class="flex gap-2"><span class="mt-2 w-1.5 h-1.5 rounded-full bg-primary shrink-0"></span><span>${esc(i)}</span></li>`).join('')}
          </ul>
        </section>`
      : '';

  const TILES = [
    ['watering', 'Watering'],
    ['fertilizer', 'Fertilizer'],
    ['sunlight', 'Sunlight'],
    ['recoveryTime', 'Recovery time'],
  ];

  PG.renderReport = function ({ report, plant, disease, isHealthy }) {
    const tiles = TILES.map(([key, label]) => `
      <div class="bg-white/70 rounded-2xl p-4 border border-white">
        <p class="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1">${label}</p>
        <p class="text-sm text-gray-700">${esc(report[key] || '—')}</p>
      </div>`).join('');

    return `<div class="space-y-7">
      <div class="flex flex-wrap items-center gap-2">
        ${PG.ui.severityBadge(report.severity)}
      </div>
      <div>
        <p class="text-xs font-semibold uppercase tracking-widest text-primary">${esc(plant)}</p>
        <h3 class="text-2xl font-bold text-dark">${isHealthy ? 'Healthy plant' : esc(disease)}</h3>
      </div>
      ${report.overview ? `<p class="text-gray-600 leading-relaxed">${esc(report.overview)}</p>` : ''}
      <div class="grid grid-cols-2 gap-3">${tiles}</div>
      <div class="grid md:grid-cols-2 gap-7">
        ${list('Symptoms', report.symptoms)}
        ${list('Causes', report.causes)}
        ${list('Treatment', report.treatment)}
        ${list('Prevention', report.prevention)}
        ${list('Care tips', report.careTips)}
      </div>
    </div>`;
  };
})();