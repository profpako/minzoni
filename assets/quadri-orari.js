const percorso = document.getElementById('percorso');
const anno = document.getElementById('anno');
const stato = document.getElementById('stato-quadri');
const host = document.getElementById('quadro');
const note = document.getElementById('note-quadro');

Curriculum.carica().then(dati => {
  const params = new URLSearchParams(location.search);
  for (const [id, quadro] of Object.entries(dati.quadri)) {
    percorso.add(new Option(quadro.nome, id));
  }
  const richiesto = params.get('percorso');
  if (Object.hasOwn(dati.quadri, richiesto)) percorso.value = richiesto;
  document.getElementById('origine').textContent =
    `Offerta formativa ${dati.annoScolastico} · Dati aggiornati il ${Curriculum.dataIt(dati.aggiornatoIl)}`;
  if (dati.urlFonte?.startsWith('https://www.iisminzoni.edu.it/')) {
    document.getElementById('fonte-quadro').href = dati.urlFonte;
  }

  function mostra() {
    const id = percorso.value;
    const quadro = dati.quadri[id];
    const selezione = anno.value ? [Number(anno.value)] : Curriculum.anni(dati, id);
    Curriculum.tabella(host, Curriculum.righe(dati, id, { selezione, potSeparato: true }),
      `Ore settimanali · ${quadro.nome}`);
    const messaggi = [
      ...(quadro.storico ? ['Quadro storico, come indicato nell’offerta formativa del Minzoni.'] : []),
      ...(quadro.note ?? []),
      ...selezione.flatMap(a => (quadro.noteAnni?.[a] ?? []).map(testo =>
        selezione.length === 1 ? testo : `${a}° anno · ${testo}`)),
    ];
    note.replaceChildren(...messaggi.map(testo => {
      const voce = document.createElement('li');
      voce.textContent = testo;
      return voce;
    }));
    stato.textContent = '';
  }

  function cambiaPercorso() {
    const anni = Curriculum.anni(dati, percorso.value);
    anno.replaceChildren(new Option('Tutti gli anni', ''),
      ...anni.map(a => new Option(`${a}° anno`, String(a))));
    mostra();
  }
  percorso.addEventListener('change', cambiaPercorso);
  anno.addEventListener('change', mostra);
  percorso.disabled = anno.disabled = false;
  cambiaPercorso();
}).catch(() => {
  stato.textContent = 'Quadri orari al momento non disponibili.';
});
