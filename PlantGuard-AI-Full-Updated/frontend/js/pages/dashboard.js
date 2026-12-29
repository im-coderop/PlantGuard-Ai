// Dashboard: statistics and charts (Chart.js), plus recent activity.
(function () {
  const PG = window.PG;
  const esc = PG.esc;
  const COLORS = ['#10b981', '#0d9488', '#34d399', '#059669', '#6ee7b7', '#047857'];

  const stat = (icon, label, value, tone) => `
    <div class="glass rounded-3xl p-5 flex items-center gap-4 animate-fade-up">
      <div class="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${tone}">${PG.icon(icon, 'w-[22px] h-[22px]')}</div>
      <div class="min-w-0">
        <p class="text-xs font-semibold text-gray-500 uppercase tracking-wide">${label}</p>
        <p class="text-2xl font-bold text-dark truncate">${esc(value)}</p>
      </div>
    </div>`;

  PG.route('/dashboard', async (host) => {
    const charts = [];
    host.innerHTML = `<div class="animate-fade-up">${PG.ui.pageHeader({ title: 'Dashboard', subtitle: 'Your plant health at a glance.' })}</div>
      <div id="dash">${PG.ui.spinner('Loading dashboard…')}</div>`;

    let data;
    try {
      data = await PG.api.dashboard();
    } catch (err) {
      host.querySelector('#dash').innerHTML = PG.ui.error(PG.errorMessage(err));
      PG.icons();
      return;
    }

    const dash = host.querySelector('#dash');
    if (data.totalScans === 0) {
      dash.innerHTML = PG.ui.empty({
        icon: 'activity',
        title: 'No scans yet',
        text: 'Analyze a plant and your dashboard will fill with trends, health breakdowns and recent activity.',
        action: '<a href="#/detect" class="px-5 py-2.5 rounded-xl bg-primary text-white font-semibold hover:bg-secondary">Analyze a plant</a>',
      });
      PG.icons();
      return;
    }

    dash.innerHTML = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        ${stat('activity', 'Total scans', data.totalScans, 'bg-sky-100 text-sky-600')}
        ${stat('check-circle', 'Healthy', data.healthyScans, 'bg-emerald-100 text-emerald-600')}
        ${stat('alert-triangle', 'Diseased', data.diseasedScans, 'bg-rose-100 text-rose-600')}
        ${stat('trending-up', 'Most common', data.topDisease ? data.topDisease.name : '—', 'bg-violet-100 text-violet-600')}
      </div>
      <div class="grid lg:grid-cols-3 gap-6 mb-6">
        <div class="glass rounded-3xl p-6 lg:col-span-2">
          <h3 class="font-bold text-dark mb-5">Scans this week</h3>
          <div class="chart-box h-64"><canvas id="c-week"></canvas></div>
        </div>
        <div class="glass rounded-3xl p-6">
          <h3 class="font-bold text-dark mb-5">Health breakdown</h3>
          <div class="chart-box h-48"><canvas id="c-health"></canvas></div>
          <div class="flex justify-center gap-6 mt-4 text-sm text-gray-600">
            <span class="flex items-center gap-2"><span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Healthy (${data.healthyScans})</span>
            <span class="flex items-center gap-2"><span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Diseased (${data.diseasedScans})</span>
          </div>
        </div>
      </div>
      <div class="grid lg:grid-cols-3 gap-6">
        <div class="glass rounded-3xl p-6 lg:col-span-2">
          <h3 class="font-bold text-dark mb-5">Scans by plant</h3>
          <div class="chart-box h-72"><canvas id="c-plant"></canvas></div>
        </div>
        <div class="glass rounded-3xl p-6">
          <h3 class="font-bold text-dark mb-5">Recent activity</h3>
          <ul class="space-y-3">
            ${data.recent.map((s) => `
              <li>
                <a href="#/history/${encodeURIComponent(s._id)}" class="flex items-center gap-3 p-2 -m-2 rounded-xl hover:bg-white/70 transition-colors">
                  <img src="${esc(PG.absoluteUrl(s.imageUrl))}" alt="" class="w-12 h-12 rounded-xl object-cover bg-gray-100 shrink-0" />
                  <div class="min-w-0 flex-1">
                    <p class="text-sm font-semibold text-dark truncate">${s.isHealthy ? `${esc(s.plant)} (healthy)` : esc(s.disease)}</p>
                    <p class="text-xs text-gray-400 truncate">${esc(PG.formatDateTime(s.createdAt))}</p>
                  </div>
                  ${PG.icon('chevron-right', 'w-4 h-4 text-gray-300 shrink-0')}
                </a>
              </li>`).join('')}
          </ul>
        </div>
      </div>`;

    if (window.Chart) {
      const grid = { color: '#d1fae5' };
      charts.push(new Chart(dash.querySelector('#c-week'), {
        type: 'bar',
        data: {
          labels: data.weekly.map((d) => d.day),
          datasets: [{ label: 'Scans', data: data.weekly.map((d) => d.count), backgroundColor: '#10b981', borderRadius: 8 }],
        },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid }, x: { grid: { display: false } } } },
      }));
      charts.push(new Chart(dash.querySelector('#c-health'), {
        type: 'doughnut',
        data: { labels: ['Healthy', 'Diseased'], datasets: [{ data: [data.healthyScans, data.diseasedScans], backgroundColor: ['#10b981', '#f43f5e'], borderWidth: 0 }] },
        options: { maintainAspectRatio: false, cutout: '62%', plugins: { legend: { display: false } } },
      }));
      charts.push(new Chart(dash.querySelector('#c-plant'), {
        type: 'bar',
        data: {
          labels: data.byPlant.map((p) => p.name),
          datasets: [{ label: 'Scans', data: data.byPlant.map((p) => p.value), backgroundColor: data.byPlant.map((_, i) => COLORS[i % COLORS.length]), borderRadius: 8 }],
        },
        options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 }, grid }, y: { grid: { display: false } } } },
      }));
    }
    PG.icons();

    return () => charts.forEach((c) => c.destroy());
  });
})();
