// Reusable HTML building blocks. Each returns an HTML string.
(function () {
  const PG = window.PG;
  const esc = PG.esc;

  PG.icon = (name, cls = 'w-5 h-5') => `<i data-lucide="${name}" class="${cls}"></i>`;

  PG.icons = () => { if (window.lucide) window.lucide.createIcons(); };

  PG.ui = {
    spinner(label = '') {
      return `<div class="flex flex-col items-center justify-center gap-4 py-16">
        <div class="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
        ${label ? `<p class="text-sm text-gray-500">${esc(label)}</p>` : ''}
      </div>`;
    },

    empty({ icon = 'leaf', title, text = '', action = '' }) {
      return `<div class="glass rounded-3xl p-12 text-center flex flex-col items-center animate-fade-up">
        <div class="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-5">${PG.icon(icon, 'w-7 h-7')}</div>
        <h3 class="text-lg font-bold text-dark mb-1">${esc(title)}</h3>
        ${text ? `<p class="text-gray-500 max-w-md mb-6">${esc(text)}</p>` : ''}
        ${action}
      </div>`;
    },

    error(message) {
      return `<div class="glass rounded-3xl p-10 text-center animate-fade-up">
        ${PG.icon('alert-circle', 'w-9 h-9 mx-auto text-rose-400 mb-3')}
        <p class="text-gray-700 mb-5">${esc(message)}</p>
        <button onclick="PG.render()" class="px-5 py-2 rounded-xl bg-primary text-white font-medium hover:bg-secondary transition-colors">Try again</button>
      </div>`;
    },

    pageHeader({ title, subtitle = '', actions = '' }) {
      return `<div class="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <h1 class="text-3xl md:text-4xl font-bold text-dark tracking-tight">${esc(title)}</h1>
          ${subtitle ? `<p class="text-gray-500 mt-2">${esc(subtitle)}</p>` : ''}
        </div>
        ${actions}
      </div>`;
    },

    // Mode labels are intentionally not shown anywhere in the app.
    modeBadge() {
      return '';
    },

    severityBadge(severity) {
      const styles = {
        None: 'bg-emerald-100 text-emerald-700',
        Low: 'bg-yellow-100 text-yellow-800',
        Moderate: 'bg-orange-100 text-orange-700',
        High: 'bg-rose-100 text-rose-700',
        Critical: 'bg-rose-600 text-white',
      };
      if (!severity) return '';
      return `<span class="px-3 py-1 rounded-full text-xs font-semibold ${styles[severity] || 'bg-gray-100 text-gray-700'}">Severity: ${esc(severity)}</span>`;
    },

    statusBadge(isHealthy) {
      return isHealthy
        ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-semibold">${PG.icon('check-circle', 'w-3 h-3')} Healthy</span>`
        : `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-semibold">${PG.icon('alert-circle', 'w-3 h-3')} Diseased</span>`;
    },

    scanCard(scan) {
      const img = PG.absoluteUrl(scan.imageUrl);
      return `<article class="glass rounded-3xl overflow-hidden flex flex-col group hover:-translate-y-1 transition-transform duration-300">
        <div class="h-44 bg-gray-100 overflow-hidden">
          <img src="${esc(img)}" alt="${esc(scan.isHealthy ? scan.plant : scan.disease)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        </div>
        <div class="p-5 flex-1 flex flex-col">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-xs font-semibold uppercase tracking-wider text-primary">${esc(scan.plant)}</p>
              <h3 class="font-bold text-dark truncate">${scan.isHealthy ? 'Healthy plant' : esc(scan.disease)}</h3>
            </div>
            ${PG.ui.statusBadge(scan.isHealthy)}
          </div>
          <p class="text-xs text-gray-400 mt-3 flex items-center gap-1.5">${PG.icon('calendar', 'w-3.5 h-3.5')} ${esc(PG.formatDateTime(scan.createdAt))}</p>
          <div class="mt-auto pt-4 flex items-center justify-between border-t border-gray-200/70">
            <button data-delete="${esc(scan._id)}" class="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors" title="Delete scan">${PG.icon('trash-2', 'w-[18px] h-[18px]')}</button>
            <a href="#/history/${encodeURIComponent(scan._id)}" class="flex items-center text-sm font-semibold text-primary hover:text-secondary">Open report ${PG.icon('chevron-right', 'w-4 h-4')}</a>
          </div>
        </div>
      </article>`;
    },
  };

  PG.formatDateTime = (iso) =>
    new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
})();