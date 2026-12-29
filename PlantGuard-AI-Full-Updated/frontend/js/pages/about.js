// About: features, purpose, technology and the disclaimer.
(function () {
  const PG = window.PG;

  const FEATURES = [
    'Hybrid Detection: Filename parsing + AI Vision fallback',
    'AI Disease Reports: Symptoms, causes, treatment & prevention',
    'Plant Doctor Chat: Ask follow-up questions about detected plants',
    'Demo Gallery: Built-in sample images for instant testing',
  ];

  const PURPOSE = [
    'International Hackathon Project',
    'Plant Health Education',
    'AI-powered Agricultural Assistance',
  ];

  const STACK = [
    ['Frontend', 'HTML, CSS, JavaScript, Tailwind CSS, Chart.js, Lucide icons'],
    ['Backend', 'Python, FastAPI, httpx'],
    ['AI', 'Google Gemini and OpenRouter, used in turns with automatic fallback'],
    ['Storage', 'In-memory scan history on the server (no database)'],
  ];

  const card = (inner) => `<div class="glass rounded-3xl p-8">${inner}</div>`;

  const bullets = (items) =>
    `<ul class="space-y-2 text-gray-700 mt-4">${items.map((t) =>
      `<li class="flex gap-2"><span class="mt-2 w-1.5 h-1.5 rounded-full bg-primary shrink-0"></span><span>${PG.esc(t)}</span></li>`).join('')}</ul>`;

  PG.route('/about', (host) => {
    host.innerHTML = `
      <div class="max-w-5xl mx-auto animate-fade-up">
        ${PG.ui.pageHeader({
          title: 'About PlantGuard AI',
          subtitle: 'Your Intelligent Plant Health Assistant',
        })}

        <div class="grid md:grid-cols-2 gap-6 mb-6">
          ${card(`
            <h2 class="text-2xl font-bold text-dark">🌱 Features</h2>
            <p class="text-gray-600 leading-relaxed mt-3">PlantGuard AI combines fast demo analysis with real-world AI vision to help identify plant diseases and provide detailed care guidance.</p>
            ${bullets(FEATURES)}`)}
          ${card(`
            <h2 class="text-2xl font-bold text-dark">🎯 Purpose</h2>
            <p class="text-gray-600 leading-relaxed mt-3">PlantGuard AI is designed as an educational and practical tool to assist students, farmers, gardeners, and researchers in understanding common plant diseases.</p>
            ${bullets(PURPOSE)}`)}
        </div>

        <div class="grid md:grid-cols-2 gap-6 mb-6">
          ${card(`
            <h2 class="text-xl font-bold text-dark mb-4">Technology</h2>
            <ul class="space-y-3">${STACK.map(([k, v]) => `<li class="text-sm text-gray-700"><span class="font-semibold text-dark">${k}:</span> ${PG.esc(v)}</li>`).join('')}</ul>`)}
          ${card(`
            <h2 class="text-xl font-bold text-dark mb-2">Architecture</h2>
            <p class="text-gray-600 leading-relaxed">The web app talks only to the FastAPI server. The server sends each AI request to Google Gemini or OpenRouter in turns, so both keys are used.</p>`)}
        </div>

        <div class="glass rounded-3xl p-6 flex gap-4 items-start">
          ${PG.icon('shield-check', 'w-[22px] h-[22px] text-amber-500 shrink-0 mt-0.5')}
          <p class="text-sm text-gray-600 leading-relaxed"><span class="font-semibold text-dark">Disclaimer:</span> PlantGuard is an educational and demonstration tool. Reports are AI-generated and should not replace advice from a qualified agronomist or plant pathologist.</p>
        </div>
      </div>`;
  });
})();