/* Tycoon Logistica – novità: dopo ogni aggiornamento, alla prima apertura compare una finestra "Novità"
   con cosa cambia. Si vede una volta sola per partita (anche su più dispositivi: è salvata nella partita).
   Nelle Impostazioni c'è l'elenco di tutti gli aggiornamenti.
   AD OGNI AGGIORNAMENTO: aggiungi una voce IN CIMA all'elenco, con un id nuovo (la data va benissimo). */
const NOVITA = [
  { id: '2026-12-12', titolo: 'Clienti più veri e scelte che restano', punti: [
    'Le lamentele dei clienti ora sono di 6 tipi diversi, ognuno con la sua risposta giusta: a volte il cliente vuole un rimborso, a volte le prove, a volte un provvedimento.',
    'Parlare con l\'autista serve davvero: per 30 giorni fa la metà delle lamentele (60 con il richiamo scritto).',
    'Un autista a rischio incidenti (droga o alcol) non resta così per sempre: dalla sua scheda puoi pagargli un percorso di recupero.',
    'Il gioco si ricorda le scelte giuste: una situazione risolta bene non si ripresenta.',
  ] },
  { id: '2026-11-30', titolo: 'Conti più chiari e niente furgoni fermi a gioco chiuso', punti: [
    'A gioco chiuso i furgoni guasti li ripara un\'officina esterna e il giorno dopo tornano in strada.',
    'La finestra "Mentre eri via" mostra il dettaglio: incassi, stipendi, assicurazione, carburante, riparazioni.',
    'L\'utile del mese conta già gli stipendi maturati: prima sembrava più alto di quello vero.',
    'Dopo un attacco informatico gestito bene hai davvero il backup ogni notte.',
  ] },
  { id: '2026-11-26', titolo: 'Inglese e tutorial', punti: [
    'Il gioco si può giocare in inglese: si sceglie al primo avvio o nelle Impostazioni.',
    'Al primo avvio c\'è un tutorial guidato, che puoi rivedere dalle Impostazioni.',
  ] },
];

const ULTIMA_NOVITA = NOVITA[0].id;
function htmlNovita(n) {
  const data = new Date(n.id + 'T12:00:00').toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
  return `<h3 style="margin:8px 0 2px">${esc(n.titolo)} <small class="nota">${data}</small></h3><ul class="sbloccati">${n.punti.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`;
}
// chiamata a ogni fotogramma, come il nuovo livello: aspetta che la finestra sia libera
function mostraNovita() {
  const el = $('#finestra'); if (!S || S.novitaVista === ULTIMA_NOVITA || !el.hidden) return;
  // partita appena iniziata: le novità non servono, c'è il tutorial
  if (!S.novitaVista && S.giorno < 2) { S.novitaVista = ULTIMA_NOVITA; return; }
  const da = NOVITA.findIndex(n => n.id === S.novitaVista);
  const nuove = NOVITA.slice(0, da < 0 ? 1 : Math.min(da, 3));   // al massimo le ultime 3
  S.novitaVista = ULTIMA_NOVITA; salva();
  el.dataset.tipo = 'offline'; el.hidden = false;
  el.innerHTML = `<div class="finestra-corpo vetro"><span class="badge speciale">Aggiornamento</span><h2 style="margin:4px 0 0">Cosa cambia</h2>
    ${nuove.map(htmlNovita).join('')}
    <div class="scelte"><button class="btn primario" data-scelta="ok">Ho capito</button></div></div>`;
}
function vistaNovita() {
  return `<div class="scheda"><h2 style="margin:0">Novità</h2>${NOVITA.map(htmlNovita).join('')}</div>`;
}
