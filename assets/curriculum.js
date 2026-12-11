const Curriculum = (() => {
  const principali = ['tic', 'informatica', 'francese', 'economia'];
  const ids = ['afm', 'sia', 'sia42', 'turismo', 'eno', 'eno-cucina', 'eno-sala', 'eno-accoglienza'];
  const totali = ['totale', 'compresenza', 'curricolo'];
  const validaOre = (ore, anni) => Array.isArray(ore) && ore.length === anni.length &&
    ore.every(ora => ora === null || (Number.isInteger(ora) && ora >= 0) ||
      (typeof ora === 'string' && /^\d+(?:\+\d+)+$/.test(ora)));

  function valida(dati) {
    if (dati?.schemaVersion !== 1 || typeof dati.annoScolastico !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dati.aggiornatoIl) || !dati.materie ||
        !ids.every(id => dati.quadri?.[id]) || dati.quadri.sia42.anni?.join() !== '1,2') {
      throw new Error('Dati orari non validi');
    }
    for (const [id, quadro] of Object.entries(dati.quadri)) {
      if (typeof quadro.nome !== 'string' || !Array.isArray(quadro.anni) || !quadro.anni.length ||
          quadro.anni.some((anno, i) => !Number.isInteger(anno) || anno < 1 || anno > 5 || anno <= (quadro.anni[i - 1] ?? 0)) ||
          (quadro.biennio && (quadro.biennio === id || !dati.quadri[quadro.biennio] || dati.quadri[quadro.biennio].biennio || quadro.anni[0] <= 2)) ||
          !quadro.ore || !Object.keys(quadro.ore).length) throw new Error('Quadro orario non valido');
      for (const [materia, ore] of Object.entries(quadro.ore)) {
        if (typeof dati.materie[materia] !== 'string' || !validaOre(ore, quadro.anni)) throw new Error('Ore non valide');
      }
      for (const [materia, ore] of Object.entries(quadro.potenziamento ?? {})) {
        if (!Object.hasOwn(quadro.ore, materia) || !validaOre(ore, quadro.anni)) throw new Error('Potenziamento non valido');
      }
      if (quadro.compresenza && (!Object.hasOwn(quadro.ore, quadro.compresenza.materia) ||
          !Array.isArray(quadro.ore.compresenza) || !/^[A-Z]\d{3}$/.test(quadro.compresenza.docente))) {
        throw new Error('Compresenza non valida');
      }
    }
    return dati;
  }

  async function carica() {
    if (location.protocol === 'file:') return valida(globalThis.QUADRI_OFFLINE);
    try {
      const risposta = await fetch('quadri-orari.json', { cache: 'no-cache', signal: AbortSignal.timeout(6000) });
      if (!risposta.ok) throw new Error('Quadri orari online non disponibili');
      return valida(await risposta.json());
    } catch (errore) {
      if (!globalThis.QUADRI_OFFLINE) throw errore;
      return valida(globalThis.QUADRI_OFFLINE);
    }
  }

  function anni(dati, id) {
    const quadro = dati.quadri[id];
    const comuni = dati.quadri[quadro.biennio]?.anni.filter(anno => anno <= 2) ?? [];
    return [...comuni, ...quadro.anni];
  }

  function sorgente(dati, id, anno) {
    const quadro = dati.quadri[id];
    return quadro.anni.includes(anno) ? quadro : dati.quadri[quadro.biennio];
  }

  function valore(dati, id, anno, materia, tipo = 'ore') {
    const quadro = sorgente(dati, id, anno);
    return quadro?.[tipo]?.[materia]?.[quadro.anni.indexOf(anno)] ?? null;
  }

  function compresenza(dati, id, anno, materia) {
    const quadro = sorgente(dati, id, anno);
    if (quadro?.compresenza?.materia !== materia) return null;
    const ore = valore(dati, id, anno, 'compresenza');
    return ore ? { ore, docente: quadro.compresenza.docente } : null;
  }

  function righe(dati, id, { compatto = false, selezione = anni(dati, id), potSeparato = false } = {}) {
    const quadro = dati.quadri[id];
    const materie = compatto ? principali : [...new Set(selezione.flatMap(anno =>
      Object.keys(sorgente(dati, id, anno).ore)))].sort((a, b) => totali.indexOf(a) - totali.indexOf(b));
    const colonne = selezione.flatMap(anno => potSeparato && quadro.potenziamento
      ? [`${anno}° anno`, `Pot. ${anno}°`] : [`${anno}° anno`]);
    const oreVisibili = (anno, materia) => materia === 'compresenza' && sorgente(dati, id, anno).compresenza
      ? null : valore(dati, id, anno, materia);
    return [
      ['Disciplina', ...colonne],
      ...materie.filter(materia => compatto || selezione.some(anno =>
        oreVisibili(anno, materia) !== null || valore(dati, id, anno, materia, 'potenziamento') !== null))
        .map(materia => [
          compatto && materia === 'francese' ? 'Francese' : dati.materie[materia],
          ...selezione.flatMap(anno => {
            const ore = oreVisibili(anno, materia);
            const pot = valore(dati, id, anno, materia, 'potenziamento');
            const insieme = compresenza(dati, id, anno, materia);
            const testo = potSeparato || pot === null ? ore : ore === null ? `${pot} pot.` : `${ore} + ${pot} pot.`;
            const principale = insieme && ore !== null
              ? { ore: testo, nota: `di cui ${insieme.ore} in compresenza con il docente ${insieme.docente}` }
              : testo;
            if (potSeparato && quadro.potenziamento) return [principale, pot];
            return [principale];
          }),
        ]),
    ];
  }

  function tabella(host, righe, didascalia) {
    const table = document.createElement('table');
    table.className = 'schedule';
    const caption = table.createCaption();
    caption.className = 'sr-only';
    caption.textContent = didascalia;
    const thead = table.createTHead().insertRow();
    for (const label of righe[0]) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = label;
      thead.append(th);
    }
    const tbody = table.createTBody();
    for (const [materia, ...valori] of righe.slice(1)) {
      const riga = tbody.insertRow();
      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = materia;
      riga.append(th);
      riga.classList.toggle('total', materia.startsWith('Totale'));
      for (const valore of valori) {
        const cella = riga.insertCell();
        if (valore?.nota) {
          cella.textContent = valore.ore;
          const nota = document.createElement('small');
          nota.textContent = valore.nota;
          cella.append(nota);
        } else {
          cella.textContent = valore ?? '—';
        }
      }
    }
    host.replaceChildren(table);
  }

  function dataIt(data) {
    return new Intl.DateTimeFormat('it-IT', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(data + 'T00:00:00Z'));
  }

  return { valida, carica, anni, valore, compresenza, righe, tabella, dataIt };
})();
