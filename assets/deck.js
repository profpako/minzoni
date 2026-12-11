document.addEventListener('DOMContentLoaded', async () => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const manifest = document.querySelector('script[type="application/hyperframes-slideshow+json"]');
  const notesByScene = new Map(manifest ? JSON.parse(manifest.textContent).slides.map(({ sceneId, notes }) => [sceneId, notes]) : []);
  const slides = Array.from(document.querySelectorAll('.slide[data-slide-start]'), (element) => {
    return {
      id: element.id, element, label: element.dataset.label, notes: notesByScene.get(element.id),
      start: Number(element.dataset.slideStart)
    };
  });
  const deck = byId('deck');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const framed = window.parent !== window;
  const engine = framed || Boolean(window.__hf || window.__HF_RENDER_CAPTURE_MODE);
  const controls = {
    previous: byId('previous'), next: byId('next'), progress: byId('progress'),
    index: byId('index-dialog'), notes: byId('notes-dialog'), app: byId('app-dialog')
  };
  let current = -1;
  let animation;
  let firstCover = true;

  const dati = await Curriculum.carica().catch(() => null);
  const compactTable = byId('table-overview');
  if (dati) {
    document.querySelectorAll('[data-curriculum-year]').forEach(label => {
      label.textContent = dati.annoScolastico;
    });
    for (const option of document.querySelectorAll('input[name="quadro"]')) {
      const update = () => Curriculum.tabella(compactTable,
        Curriculum.righe(dati, option.value, { compatto: true }), dati.quadri[option.value].nome);
      if (option.checked) update();
      option.addEventListener('change', update);
    }
    Curriculum.tabella(byId('table-full'), Curriculum.righe(dati, 'sia42', { potSeparato: true }),
      'Quadro orario del primo biennio SIA 4+2');

    const comparison = byId('path-comparison');
    const legenda = byId('legend-compresenza');
    const docente = dati.quadri.sia.compresenza?.docente;
    if (docente) legenda.textContent = `Di cui in compresenza con il docente ${docente} nel SIA`;
    const paths = Array.from(comparison.querySelectorAll('[data-path]'));
    const hoursByPath = paths.map(({ dataset }) => Curriculum.anni(dati, dataset.path).map(anno =>
      Number(Curriculum.valore(dati, dataset.path, anno, 'informatica'))));
    comparison.style.setProperty('--max-hours', Math.max(1, ...hoursByPath.flat()));
    for (const [pathIndex, path] of paths.entries()) {
      const id = path.dataset.path;
      const anni = Curriculum.anni(dati, id);
      const bars = path.querySelector('.year-bars');
      bars.style.gridTemplateColumns = `repeat(${anni.length}, minmax(0, 1fr))`;
      hoursByPath[pathIndex].forEach((hours, index) => {
        const anno = anni[index];
        const insieme = Curriculum.compresenza(dati, id, anno, 'informatica');
        const compresenza = Number(insieme?.ore ?? 0);
        const item = document.createElement('div');
        item.className = 'year-bar';
        const detail = compresenza ? `, di cui ${compresenza} in compresenza con il docente ${insieme.docente}` : '';
        const unit = hours === 1 ? 'ora' : 'ore';
        const shared = compresenza ? `<i class="shared-fill">${compresenza}</i>` : '';
        const bar = hours ? `<span class="bar-fill"><b>${hours}</b>${shared}</span>` : '—';
        item.innerHTML = `<span class="sr-only">${anno}° anno: ${hours} ${unit}${detail}.</span><div class="bar-slot" aria-hidden="true">${bar}</div><span aria-hidden="true">${anno}°</span>`;
        item.style.setProperty('--hours', hours);
        item.style.setProperty('--shared-hours', compresenza);
        bars.append(item);
      });
    }
  } else {
    compactTable.textContent = 'Quadri orari al momento non disponibili.';
    byId('table-full').textContent = compactTable.textContent;
  }

  const bitButtons = Array.from(byId('bits').querySelectorAll('button'));
  function updateBits() {
    const active = bitButtons.filter((button) => button.getAttribute('aria-pressed') === 'true');
    const value = active.reduce((sum, button) => sum + Number(button.dataset.value), 0);
    const success = value === 13;
    byId('bit-result').value = value;
    const feedback = byId('bit-feedback');
    feedback.textContent = success ? 'Ci sei! 1101 vale 8 + 4 + 1 = 13.' : 'Scegli quali bit accendere.';
    feedback.classList.toggle('success', success);
  }
  for (const bit of bitButtons) {
    bit.addEventListener('click', () => {
      const next = bit.getAttribute('aria-pressed') !== 'true';
      bit.setAttribute('aria-pressed', next);
      bit.querySelector('b').textContent = next ? '1' : '0';
      updateBits();
    });
  }
  byId('bit-reset').addEventListener('click', () => {
    for (const bit of bitButtons) {
      bit.setAttribute('aria-pressed', false);
      bit.querySelector('b').textContent = '0';
    }
    updateBits();
  });

  const battery = byId('battery');
  const codeFeedback = byId('code-feedback');
  const operatorChoice = () => document.querySelector('input[name="operatore"]:checked').value === 'gte';
  function updateCode() {
    byId('battery-value').value = `${battery.value}%`;
    byId('code-operator').textContent = operatorChoice() ? '>=' : '>';
    codeFeedback.textContent = 'In attesa del test.';
    codeFeedback.classList.remove('success');
  }
  battery.addEventListener('input', updateCode);
  for (const radio of document.querySelectorAll('input[name="operatore"]')) radio.addEventListener('change', updateCode);
  byId('run-code').addEventListener('click', () => {
    const charge = battery.valueAsNumber;
    const passes = operatorChoice() ? charge >= 50 : charge > 50;
    const fixed = passes && charge === 50;
    codeFeedback.textContent = fixed ? 'Trasmette anche al 50%. Bug corretto!' :
      charge === 50 ? 'Aspetta: il 50% viene escluso. Cambia il confronto.' :
      passes ? 'Il satellite trasmette. Ora prova esattamente al 50%.' :
      'Il satellite aspetta. Ora prova esattamente al 50%.';
    codeFeedback.classList.toggle('success', fixed);
  });

  const signups = [
    ['Ada', 'Robotica', true], ['Luca', 'Web', true], ['Mina', 'Robotica', false],
    ['Leo', 'Videogiochi', true], ['Zoe', 'Robotica', true]
  ];
  function updateQuery() {
    const workshop = byId('workshop').value;
    const confirmed = byId('confirmed').checked;
    const clauses = [];
    if (workshop) clauses.push(`laboratorio = '${workshop}'`);
    if (confirmed) clauses.push('confermato = TRUE');
    byId('query-code').textContent = 'SELECT * FROM iscrizioni' +
      (clauses.length ? '\nWHERE ' + clauses.join('\n  AND ') : '') + ';';
    const rows = byId('query-rows');
    rows.replaceChildren();
    const matches = signups.filter(([, activity, yes]) => (!workshop || activity === workshop) && (!confirmed || yes));
    for (const [name, activity, yes] of matches) {
      const row = rows.insertRow();
      for (const field of [name, activity, yes ? 'Confermata' : 'Da confermare']) row.insertCell().textContent = field;
    }
    byId('query-feedback').textContent = workshop === 'Robotica' && confirmed
      ? 'Trovate! Ada e Zoe hanno confermato Robotica.'
      : `${matches.length} ${matches.length === 1 ? 'iscrizione mostrata' : 'iscrizioni mostrate'} · dati di esempio`;
  }
  byId('workshop').addEventListener('change', updateQuery);
  byId('confirmed').addEventListener('change', updateQuery);
  updateQuery();

  // Il pianeta di copertina è disegnato sui pixel reali del canvas.
  function drawCover() {
    const canvas = byId('cover-canvas');
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const dot = (x, y, color, size = 1) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), size, size);
    };
    ctx.fillStyle = '#102c34';
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 94; i++) {
      const x = (i * 47 + i * i * 5) % width;
      const y = (i * 83 + i * i * 3) % height;
      dot(x, y, i % 11 === 0 ? '#cedc8a' : '#3d6965', i % 17 === 0 ? 2 : 1);
    }

    function orbit(front) {
      for (let i = 0; i < 350; i++) {
        const angle = i / 350 * Math.PI * 2;
        const x = Math.cos(angle) * 56;
        const y = Math.sin(angle) * 15;
        if ((y >= 0) !== front) continue;
        const xp = 65 + x * .88 + y * .475;
        const yp = 59 - x * .475 + y * .88;
        dot(xp, yp, front ? '#d8ff63' : '#789c59');
        if (front) dot(xp, yp + 1, '#6c993a');
      }
    }

    orbit(false);
    const palette = ['#24504d', '#3e7055', '#618d54', '#94b55f', '#bacb70', '#dbe68b'];
    for (let y = 27; y <= 92; y++) {
      for (let x = 32; x <= 98; x++) {
        const dx = (x - 65) / 33;
        const dy = (y - 59) / 33;
        const r = dx * dx + dy * dy;
        if (r > 1) continue;
        const light = Math.sqrt(1 - r) * .35 - dx * .39 - dy * .46 + .37;
        const band = Math.sin((y + Math.sin(x / 9) * 4) / 2.7) * .13;
        const dither = ((x + y * 2) % 4 - 1.5) * .047;
        const level = Math.min(5, Math.max(0, Math.floor((light + band + dither) * 5.2)));
        dot(x, y, palette[level]);
      }
    }
    orbit(true);
    const satellite = [
      '##.....#.....##', '####..###..####', '####.#####.####',
      '..#######@###..', '......###......', '......###......', '.....##.##.....', '.......+.......'
    ];
    satellite.forEach((row, y) => [...row].forEach((part, x) => {
      if (part !== '.') dot(91 + x, 23 + y, part === '#' ? '#e2faac' : part === '@' ? '#4c837a' : '#fbcb71');
    }));
    for (const [x, y] of [[15, 25], [113, 76], [29, 91]]) {
      dot(x - 1, y, '#8ab567'); dot(x, y - 1, '#8ab567'); dot(x, y, '#edf8ae');
      dot(x + 1, y, '#8ab567'); dot(x, y + 1, '#8ab567');
    }
  }

  function drawOrbitPreview() {
    const canvas = byId('orbit-canvas');
    const ctx = canvas.getContext('2d');
    const x = 334;
    const y = 214;
    ctx.fillStyle = '#0c1c23';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 150; i++) {
      ctx.fillStyle = i % 7 ? '#345154' : '#92af84';
      ctx.fillRect((i * 127 + i * i * 3) % canvas.width, (i * 73 + i * i * 11) % canvas.height, 2, 2);
    }
    for (const [radius, phase, color] of [[82, 2, '#e8cd80'], [151, .1, '#baff74'], [232, 3.5, '#6cd3bd'], [303, 5.4, '#aabfff']]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-.36);
      ctx.strokeStyle = '#466664';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * .45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * .45, 0, phase - .53, phase);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(Math.cos(phase) * radius, Math.sin(phase) * radius * .45, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 75);
    glow.addColorStop(0, '#fff4b3');
    glow.addColorStop(.18, '#e6d68e');
    glow.addColorStop(.22, '#a28943');
    glow.addColorStop(.5, '#6b572842');
    glow.addColorStop(1, '#6b572800');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 75, y - 75, 150, 150);
  }
  drawCover();
  drawOrbitPreview();

  const indexList = byId('index-list');
  for (const slide of slides) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = '#' + slide.id;
    link.textContent = slide.label;
    item.append(link);
    indexList.append(item);
  }

  function show(index, focus = false) {
    if (!slides[index] || index === current) return;
    if (controls.app.open) controls.app.close();
    if (controls.index.open) controls.index.close();
    current = index;
    const slide = slides[index];
    for (const [i, item] of slides.entries()) item.element.hidden = i !== index;
    deck.scrollTop = 0;
    controls.previous.disabled = index === 0;
    controls.next.disabled = index === slides.length - 1;
    byId('slide-number').textContent = `${String(index + 1).padStart(2, '0')} / ${slides.length}`;
    byId('slide-name').textContent = slide.label;
    controls.progress.setAttribute('aria-valuenow', index + 1);
    controls.progress.setAttribute('aria-valuemax', slides.length);
    controls.progress.firstElementChild.style.transform = `scaleX(${(index + 1) / slides.length})`;
    byId('speaker-notes').textContent = slide.notes ?? '';
    for (const link of document.querySelectorAll('.shortcuts a, #index-list a')) {
      if (link.hash === '#' + slide.id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (focus) slide.element.querySelector('h1, h2').focus({ preventScroll: true });
  }

  const duration = Number(byId('presentation').dataset.duration);
  const root = gsap.timeline({ paused: true });
  window.__timelines.root = root;
  root.to({}, { duration }, 0);
  if (!reducedMotion.matches) {
    root.fromTo('.cover-line', { y: 22 }, { y: 0, stagger: .08, duration: .47, ease: 'expo.out', immediateRender: false }, 0);
    root.fromTo('.cover-art', { y: 14 }, { y: 0, duration: .52, ease: 'expo.out', immediateRender: false }, .12);
    if (dati) root.fromTo('.bar-fill', { scaleY: .15 }, { scaleY: 1, stagger: .038, duration: .47, ease: 'power3.out', immediateRender: false }, slides.find((slide) => slide.id === 'percorsi').start);
  }

  function go(index, focus = true, writeHash = true) {
    const slide = slides[index];
    if (!slide || index === current) return;
    if (writeHash) history.pushState(null, '', '#' + slide.id);
    animation?.kill();
    show(index, focus);
    const animate = !reducedMotion.matches && (slide.id === 'percorsi' || (slide.id === 'inizio' && firstCover));
    firstCover = false;
    if (animate) {
      animation = root.tweenFromTo(slide.start + .001, slide.start + .84, { ease: 'none' });
    } else {
      root.seek(slide.start + 1);
    }
  }

  function goToHash() {
    const id = location.hash.slice(1);
    if (id === 'deck') return;
    const index = slides.findIndex((slide) => slide.id === id);
    go(Math.max(0, index), current !== -1, false);
  }

  function showAtTime(time) {
    const index = slides.findLastIndex((slide) => time >= slide.start);
    show(Math.max(0, index));
  }
  root.eventCallback('onUpdate', () => showAtTime(root.time()));
  window.__hfSetTime = showAtTime;

  if (engine) {
    showAtTime(0);
    if (framed) window.addEventListener('load', () => {
      parent.postMessage({
        source: 'hf-preview', type: 'timeline', durationInFrames: duration * 30,
        scenes: slides.map(({ id, start, label }, i) => ({ id, start, duration: (slides[i + 1]?.start ?? duration) - start, label }))
      }, location.origin);
    });
  } else {
    document.documentElement.classList.add('standalone');
    goToHash();
    window.addEventListener('hashchange', goToHash);
    controls.previous.addEventListener('click', () => go(current - 1));
    controls.next.addEventListener('click', () => go(current + 1));
  }

  document.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a');
    if (!link) return;
    const index = slides.findIndex((slide) => link.getAttribute('href') === '#' + slide.id);
    if (index !== -1) {
      event.preventDefault();
      if (controls.index.open) controls.index.close();
      if (framed) parent.document.querySelector('hyperframes-slideshow')?.controller?.goToSlide(index);
      else go(index);
      return;
    }
    if (link.classList.contains('demo-link')) {
      event.preventDefault();
      byId('app-title').textContent = link.dataset.demo;
      byId('open-app').href = link.href;
      byId('app-frame').title = link.dataset.demo;
      byId('app-frame').src = link.href;
      controls.app.showModal();
    }
  });

  byId('index-button').addEventListener('click', () => controls.index.showModal());
  byId('notes-button').addEventListener('click', () => controls.notes.showModal());
  controls.app.addEventListener('close', () => byId('app-frame').removeAttribute('src'));
  const fullscreen = byId('fullscreen');
  fullscreen.hidden = !document.fullscreenEnabled;
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      fullscreen.focus();
    }
  }
  fullscreen.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => {
    const active = Boolean(document.fullscreenElement);
    fullscreen.setAttribute('aria-pressed', active);
    fullscreen.setAttribute('aria-label', active ? 'Esci da schermo intero' : 'Schermo intero');
  });
  document.addEventListener('keydown', (event) => {
    if (framed || event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented) return;
    if (document.querySelector('dialog[open]') || event.target.closest('input, select, textarea, [role="region"], [contenteditable]')) return;
    const navigation = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: slides.length - 1 };
    if (event.key in navigation) {
      event.preventDefault();
      go(navigation[event.key]);
    } else if (event.key.toLowerCase() === 'f' && document.fullscreenEnabled) {
      event.preventDefault();
      toggleFullscreen();
    }
  });
});
