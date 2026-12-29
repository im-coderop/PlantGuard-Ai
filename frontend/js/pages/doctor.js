// Plant Doctor: chat about plant care, with the identified plant kept as context.
(function () {
  const PG = window.PG;
  const esc = PG.esc;
  const CHAT_KEY = 'plantguard.chat';
  const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
  const MAX_FILE_BYTES = 10 * 1024 * 1024;
  const MAX_HISTORY = 12;

  const PROMPTS_GENERAL = [
    'Why are my leaves turning yellow?',
    'How often should I water tomatoes?',
    'What fertilizer should I use for peppers?',
    'How do I stop fungal disease in humid weather?',
  ];
  const PROMPTS_PLANT = [
    'How serious is this, and how fast should I act?',
    'What fertilizer should I use?',
    'Can this spread to my other plants?',
    'How long until my plant recovers?',
  ];

  const WELCOME = {
    id: 'welcome',
    role: 'assistant',
    content: "Hi, I'm your Plant Doctor. Ask me about watering, fertilizer or symptoms, or attach a leaf photo and I'll identify it so we can talk about that plant.",
  };

  let counter = 0;
  const newId = () => `${Date.now()}-${counter++}`;

  function loadMessages() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(CHAT_KEY));
      return Array.isArray(saved) && saved.length ? saved : [WELCOME];
    } catch {
      return [WELCOME];
    }
  }

  // Sends recent history and ends on a user message, as the API requires.
  function toHistory(list) {
    const valid = list.filter((m) => m.id !== 'welcome' && !m.error && m.content);
    const lastUser = valid.map((m) => m.role).lastIndexOf('user');
    return valid.slice(0, lastUser + 1).slice(-MAX_HISTORY).map(({ role, content }) => ({ role, content }));
  }

  const avatar = () => `
    <div class="w-9 h-9 rounded-2xl bg-gradient-to-br from-primary to-secondary text-white flex items-center justify-center shrink-0 shadow-md shadow-primary/30">
      ${PG.icon('leaf', 'w-4 h-4')}
    </div>`;

  function identificationCard(card) {
    return `
      <div class="glass rounded-2xl p-4 flex gap-4 items-center">
        ${card.imageUrl ? `<img src="${esc(PG.absoluteUrl(card.imageUrl))}" alt="${esc(card.plant)}" class="w-16 h-16 rounded-xl object-cover shrink-0" />` : ''}
        <div class="min-w-0 flex-1">
          <div class="mb-1.5">${PG.ui.modeBadge(card.mode)}</div>
          <p class="text-xs font-semibold uppercase tracking-wider text-primary">${esc(card.plant)}</p>
          <p class="font-bold text-dark truncate">${card.isHealthy ? 'Healthy plant' : esc(card.disease)}</p>
          ${card.scanId ? `<a href="#/history/${encodeURIComponent(card.scanId)}" class="text-xs font-semibold text-primary hover:text-secondary">View full report →</a>` : ''}
        </div>
      </div>`;
  }

  function bubble(m) {
    if (m.role === 'user') {
      return `
        <div class="flex gap-3 justify-end animate-fade-up">
          <div class="max-w-[85%] md:max-w-[75%]">
            <div class="rounded-3xl rounded-br-md bg-gradient-to-br from-primary to-secondary text-white px-5 py-3 shadow-md shadow-primary/20">
              ${m.thumb ? `<img src="${esc(m.thumb)}" alt="Uploaded plant" class="rounded-2xl mb-2 max-h-48 object-cover" />` : ''}
              <p class="whitespace-pre-wrap leading-relaxed">${esc(m.content)}</p>
            </div>
          </div>
        </div>`;
    }
    const style = m.error ? 'bg-rose-50 border border-rose-100 text-rose-700' : 'glass text-gray-800';
    return `
      <div class="flex gap-3 justify-start animate-fade-up">
        ${avatar()}
        <div class="max-w-[85%] md:max-w-[75%] space-y-3">
          <div class="rounded-3xl rounded-bl-md px-5 py-3 ${style}">
            <p class="whitespace-pre-wrap leading-relaxed">${esc(m.content)}</p>
          </div>
          ${m.card ? identificationCard(m.card) : ''}
        </div>
      </div>`;
  }

  PG.route('/doctor', (host) => {
    let messages = loadMessages();
    let context = PG.session.get();
    let draft = '';
    let image = null;
    let busy = false;
    let status = '';

    host.innerHTML = `
      <div class="max-w-3xl mx-auto">
        ${PG.ui.pageHeader({
          title: 'Plant Doctor',
          subtitle: 'Ask anything about plant care, or attach a leaf photo to start a diagnosis.',
          actions: `<button data-action="newchat" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl glass text-sm font-semibold text-dark hover:-translate-y-0.5 transition-transform">${PG.icon('plus', 'w-4 h-4')} New chat</button>`,
        })}
        <div class="glass rounded-3xl flex flex-col h-[calc(100dvh-15rem)] min-h-[460px] overflow-hidden">
          <div id="pd-banner"></div>
          <div id="pd-list" class="flex-1 overflow-y-auto px-4 md:px-6 py-6 space-y-5"></div>
          <div class="border-t border-white/70 bg-white/40 p-4 space-y-3">
            <div id="pd-prompts" class="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1"></div>
            <div id="pd-attach"></div>
            <div class="flex items-end gap-2">
              <button data-action="attach" id="pd-attach-btn" title="Attach a leaf photo" class="p-3 rounded-2xl bg-white/80 text-primary hover:bg-white disabled:opacity-50 transition-colors">${PG.icon('image-plus', 'w-5 h-5')}</button>
              <input id="pd-file" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" />
              <textarea id="pd-input" rows="1" maxlength="2000"
                class="flex-1 resize-none max-h-32 px-4 py-3 rounded-2xl bg-white/90 border border-white focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"></textarea>
              <button data-action="send" id="pd-send" title="Send" class="p-3 rounded-2xl bg-primary text-white shadow-md shadow-primary/25 hover:bg-secondary disabled:opacity-40 transition-colors">${PG.icon('send', 'w-5 h-5')}</button>
            </div>
          </div>
        </div>
      </div>`;

    const $ = (sel) => host.querySelector(sel);

    const save = () => {
      sessionStorage.setItem(CHAT_KEY, JSON.stringify(messages.map(({ thumb, ...m }) => m)));
    };

    function renderBanner() {
      $('#pd-banner').innerHTML = context
        ? `<div class="flex items-center gap-3 px-5 py-3 bg-primary/10 border-b border-white/70">
            ${PG.icon('leaf', 'w-[18px] h-[18px] text-primary shrink-0')}
            <p class="text-sm text-gray-700 min-w-0 flex-1 truncate">Discussing <span class="font-semibold text-dark">${esc(context.plant)}</span> — ${context.isHealthy ? 'healthy' : esc(context.disease)}</p>
            ${PG.ui.modeBadge(context.mode)}
            <button data-action="clearplant" class="p-1.5 rounded-lg text-gray-500 hover:bg-white/80" title="Stop discussing this plant">${PG.icon('x', 'w-4 h-4')}</button>
          </div>`
        : '';
    }

    function renderMessages() {
      const list = $('#pd-list');
      list.innerHTML =
        messages.map(bubble).join('') +
        (busy
          ? `<div class="flex gap-3 items-end animate-fade-up">${avatar()}
              <div class="glass rounded-3xl rounded-bl-md px-5 py-4 flex items-center gap-3">
                <span class="typing-dots flex gap-1.5"><span class="w-2 h-2 rounded-full bg-primary"></span><span class="w-2 h-2 rounded-full bg-primary"></span><span class="w-2 h-2 rounded-full bg-primary"></span></span>
                ${status ? `<span class="text-sm text-gray-500">${esc(status)}</span>` : ''}
              </div></div>`
          : '') +
        '<div id="pd-end"></div>';
      $('#pd-end').scrollIntoView({ behavior: 'smooth', block: 'end' });
    }

    function renderPrompts() {
      const prompts = context ? PROMPTS_PLANT : PROMPTS_GENERAL;
      $('#pd-prompts').innerHTML = prompts
        .map((p) => `<button data-prompt="${esc(p)}" ${busy ? 'disabled' : ''} class="shrink-0 px-3.5 py-2 rounded-full bg-white/80 border border-white text-sm text-gray-700 hover:text-secondary hover:bg-white transition-colors disabled:opacity-50">${esc(p)}</button>`)
        .join('');
    }

    function renderAttach() {
      $('#pd-attach').innerHTML = image
        ? `<div class="flex items-center gap-3 p-2 pr-3 bg-white/80 rounded-2xl w-fit max-w-full">
            <img src="${esc(image.preview)}" alt="" class="w-12 h-12 rounded-xl object-cover" />
            <span class="text-sm text-gray-600 truncate max-w-[180px]">${esc(image.file.name)}</span>
            <button data-action="removeimage" class="text-gray-400 hover:text-rose-500" title="Remove photo">${PG.icon('x', 'w-4 h-4')}</button>
          </div>`
        : '';
    }

    function renderInput() {
      const input = $('#pd-input');
      if (input.value !== draft) input.value = draft;
      input.disabled = busy;
      input.placeholder = context ? `Ask about your ${context.plant.toLowerCase()}…` : 'Ask a plant care question…';
      $('#pd-attach-btn').disabled = busy;
      $('#pd-send').disabled = busy || (!draft.trim() && !image);
    }

    function renderAll() {
      renderBanner();
      renderMessages();
      renderPrompts();
      renderAttach();
      renderInput();
      PG.icons();
    }

    function addError(text) {
      messages = [...messages, { id: newId(), role: 'assistant', error: true, content: text }];
      save();
      renderMessages();
      PG.icons();
    }

    function pickImage(file) {
      if (!ACCEPTED.includes(file.type)) return addError('Please attach a JPG, PNG or WEBP image.');
      if (file.size > MAX_FILE_BYTES) return addError('That image is larger than 10 MB. Please choose a smaller one.');
      if (image) URL.revokeObjectURL(image.preview);
      image = { file, preview: URL.createObjectURL(file) };
      renderAttach();
      renderInput();
    }

    async function send(text) {
      const content = text.trim();
      if ((!content && !image) || busy) return;

      const attached = image;
      draft = '';
      image = null;
      let list = [...messages, { id: newId(), role: 'user', content: content || 'What plant is this?', thumb: attached ? attached.preview : undefined }];
      messages = list;
      busy = true;
      save();
      renderAll();

      try {
        let ctx = context;

        // Photos go through the same hybrid detection as the Detect page.
        if (attached) {
          status = 'Identifying your plant…';
          renderMessages();
          const result = await PG.api.analyze(attached.file);

          if (result.status === 'uncertain') {
            list = [...list, { id: newId(), role: 'assistant', content: `${result.message} Try a closer, well-lit photo of a single leaf, or describe what you see and I'll help.` }];
            messages = list;
            return;
          }

          ctx = { plant: result.plant, disease: result.disease, isHealthy: result.isHealthy, mode: result.mode, scanId: result.scanId };
          context = ctx;
          PG.session.set(ctx);
          list = [...list, {
            id: newId(),
            role: 'assistant',
            content: `Got it. This looks like ${result.isHealthy ? `a healthy ${result.plant}` : `${result.plant} with ${result.disease}`}.`,
            card: { ...ctx, imageUrl: result.imageUrl },
          }];
          messages = list;
          if (!content) return;
        }

        status = 'Thinking…';
        renderMessages();
        const { reply } = await PG.api.chat(toHistory(list), ctx);
        list = [...list, { id: newId(), role: 'assistant', content: reply }];
        messages = list;
      } catch (err) {
        messages = [...messages, { id: newId(), role: 'assistant', error: true, content: PG.errorMessage(err, 'The Plant Doctor is unavailable right now. Please try again.') }];
      } finally {
        busy = false;
        status = '';
        save();
        renderAll();
      }
    }

    host.addEventListener('click', (e) => {
      const prompt = e.target.closest('[data-prompt]');
      if (prompt) return send(prompt.dataset.prompt);
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      switch (btn.dataset.action) {
        case 'newchat':
          PG.session.clear();
          context = null;
          messages = [WELCOME];
          draft = '';
          save();
          return renderAll();
        case 'clearplant':
          PG.session.clear();
          context = null;
          return renderAll();
        case 'attach':
          return $('#pd-file').click();
        case 'removeimage':
          if (image) URL.revokeObjectURL(image.preview);
          image = null;
          return renderAll();
        case 'send':
          return send(draft);
      }
    });

    host.addEventListener('change', (e) => {
      if (e.target.id === 'pd-file' && e.target.files[0]) pickImage(e.target.files[0]);
      e.target.value = '';
    });

    host.addEventListener('input', (e) => {
      if (e.target.id !== 'pd-input') return;
      draft = e.target.value;
      renderInput();
    });

    host.addEventListener('keydown', (e) => {
      if (e.target.id === 'pd-input' && e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send(draft);
      }
    });

    renderAll();
    return () => { if (image) URL.revokeObjectURL(image.preview); };
  });
})();
