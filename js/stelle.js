/* Tycoon Logistica – carattere nascosto dei dipendenti, stelle e periodo di prova.
   Circa 1 assunto su 8 è "iellato" (distratto, pasticcione o scortese), circa 1 su 10 è una "perla".
   Il carattere non si vede: si scopre dalle stelle e dal riepilogo degli ultimi 30 giorni. */

const STELLE = { giorniFinestra: 30, giorniValutazione: 6, prova: 30 };
const INDOLI = {
  distratto:   { autista: 'fa molti incidenti', magazziniere: 'smista lentamente' },
  pasticcione: { autista: 'perde e rompe pacchi', magazziniere: 'rompe pacchi allo smistamento' },
  scortese:    { autista: 'riceve lamentele dai clienti', magazziniere: 'litiga con i colleghi' },
  perla:       { autista: 'lavora benissimo', magazziniere: 'smista velocissimo' },
};
function indoleCasuale() {
  const r = Math.random(), marce = (S && S.depositi && livello('selezione')) ? 0.0625 : 0.125;   // ufficio del personale: metà delle mele marce
  if (r < marce) return scegli(['distratto', 'pasticcione', 'scortese']);
  if (r < marce + 0.1) return 'perla';
  return null;
}

// registro degli ultimi 30 giorni: eventi (incidente, perso, rotto, lamentela, complimento) e giornate di lavoro
function registra(d, tipo, n = 1) {
  d.reg = (d.reg || []).filter(e => e.g > S.giorno - STELLE.giorniFinestra);
  d.reg.push({ g: S.giorno, t: tipo, n });
}
function conta(d, tipo) { return (d.reg || []).filter(e => e.g > S.giorno - STELLE.giorniFinestra && e.t === tipo).reduce((t, e) => t + e.n, 0); }
function riepilogo(d) {
  const r = { giorni: conta(d, 'giorno'), pieni: conta(d, 'pieno'), incidenti: conta(d, 'incidente'), persi: conta(d, 'perso'),
    rotti: conta(d, 'rotto'), lamentele: conta(d, 'lamentela'), complimenti: conta(d, 'complimento'), lento: conta(d, 'lento') };
  r.quota = r.giorni ? r.pieni / r.giorni : 1;
  return r;
}
// 1–5 stelle (con mezze), oppure null se lavora da troppo poco
function stelleDi(d) {
  const r = riepilogo(d);
  if (r.giorni < STELLE.giorniValutazione) return null;
  let s = 5 - 1 * r.incidenti - 0.35 * (r.persi + r.rotti) - 0.5 * r.lamentele + 0.35 * r.complimenti;
  if (d.ruolo !== 'autista') s -= r.lento / r.giorni > 0.5 ? 1.5 : 0;   // le zone sovraccariche non sono colpa dell'autista
  return Math.round(limita(s, 1, 5) * 2) / 2;
}
function inProva(d) { return S.giorno - d.assuntoGiorno < STELLE.prova; }

// autista: chiamata per ogni giornata di lavoro (pieno = la sua zona non ha lasciato pacchi indietro)
function giornataAutista(a, f, mie, pieno) {
  registra(a, 'giorno'); if (pieno) registra(a, 'pieno');
  const i = a.indole;
  if (Math.random() < (i === 'pasticcione' ? 0.35 : i === 'perla' ? 0.01 : 0.04)) {
    const n = casoInt(1, i === 'pasticcione' ? 3 : 1), costo = n * casoInt(25, 70);
    registra(a, 'perso', n); stat(a, 'persi', n); movimento('eventi', -costo);
    notizia(`${a.nome} ha perso ${n === 1 ? 'un pacco' : n + ' pacchi'}: ${costo} € di rimborsi.`, 'male', 'perso-' + a.id);
  }
  if (Math.random() < (i === 'scortese' ? 0.25 : i === 'pasticcione' ? 0.06 : i === 'perla' ? 0 : 0.02) * (a.richiamoFino >= S.giorno ? 0.5 : 1)) {   // richiamato: la metà delle lamentele
    registra(a, 'lamentela'); stat(a, 'lamentele', 1); cambiaFama(-0.4);
    emailLamentela(a);
  }
  if (Math.random() < (i === 'perla' ? 0.18 : i ? 0 : 0.025)) {
    registra(a, 'complimento'); stat(a, 'complimenti', 1); cambiaFama(0.2);
    notizia(`Un cliente ha fatto i complimenti a ${a.nome}.`, 'buono', 'compl-' + a.id);
  }
}
// moltiplicatori del carattere
function fattoreIncidenti(a) { return a.indole === 'distratto' ? 5 : a.indole === 'perla' ? 0.4 : 1; }
function fattoreSmistamento(m) { return m.indole === 'distratto' ? 0.75 : m.indole === 'perla' ? 1.15 : 1; }
function giornataMagazziniere(m) {
  registra(m, 'giorno');
  if (m.indole === 'distratto') registra(m, 'lento');
  if (Math.random() < (m.indole === 'pasticcione' ? 0.3 : m.indole === 'perla' ? 0.01 : 0.03)) {
    const n = casoInt(1, m.indole === 'pasticcione' ? 4 : 1), costo = n * casoInt(20, 60);
    registra(m, 'rotto', n); stat(m, 'rotti', n); movimento('eventi', -costo);
    notizia(`${m.nome} ha rotto ${n === 1 ? 'un pacco' : n + ' pacchi'} allo smistamento: ${costo} € di rimborsi.`, 'male', 'rotto-' + m.id);
  }
  if (m.indole === 'scortese' && Math.random() < 0.12) { registra(m, 'lamentela'); notizia(`Litigio in magazzino: ${m.nome} ha discusso con i colleghi.`, 'male', 'lite-' + m.id); }
}

// email di lamentela con il nome dell'autista (al massimo una a settimana per autista).
// Ogni tipo di lamentela ha le sue risposte: "mi scuso e parlo con l'autista" non è sempre quella giusta,
// a volte il cliente vuole un rimborso, a volte prove, a volte un provvedimento vero.
// Parlare con l'autista (o richiamarlo) dimezza le sue lamentele per 30 giorni.
const richiama = (id, giorni = 30) => { const d = dipendente(id); if (d) d.richiamoFino = S.giorno + giorni; };
const EMAIL_LAMENTELE = [
  { id: 'lamentela', testo: n => `${n} mi ha risposto male al citofono e se n'è andato senza aspettare che scendessi.`,
    scelte: [
      { testo: 'Mi scuso e mando un buono sconto', rep: 0, soldi: -40, esito: 'Il cliente ha preso il buono, ma ha scritto che non voleva soldi: voleva un corriere educato.' },
      { testo: 'Mi scuso e parlo con l\'autista', rep: 2, soldi: 0, fai: c => richiama(c.id), esito: 'Il cliente ringrazia. L\'autista ha capito: per un mese starà più attento ai modi.' },
      { testo: 'Ignoro', rep: -1, soldi: 0, esito: 'Il cliente ha lasciato una recensione negativa.' },
    ] },
  { id: 'lam-pioggia', testo: n => `Il vostro corriere ${n} ha lasciato il mio pacco sotto la pioggia, davanti al cancello. Dentro c'erano libri, tutti bagnati: 85 € buttati.`,
    scelte: [
      { testo: 'Mi scuso e parlo con l\'autista', rep: -1, soldi: 0, fai: c => richiama(c.id), esito: 'Le scuse non asciugano i libri: il cliente voleva i suoi 85 € e ha lasciato 2 stelle scrivendo "belle parole e basta".' },
      { testo: 'Mi scuso, rimborso gli 85 € e parlo con l\'autista', rep: 3, soldi: -85, fai: c => richiama(c.id), esito: 'Rimborso veloce e scuse vere: il cliente ha cambiato la recensione in 5 stelle.' },
      { testo: 'Rispondo che il pacco era stato consegnato', rep: -3, soldi: 0, esito: 'Tecnicamente vero, ma lasciato sotto la pioggia. Il cliente ha pubblicato le foto dei libri fradici.' },
    ] },
  { id: 'lam-schiacciato', testo: n => `Il pacco consegnato da ${n} è arrivato schiacciato: dentro c'era un servizio di piatti, metà sono rotti. Lui ha detto "non è colpa mia" senza nemmeno guardarlo.`,
    scelte: [
      { testo: 'Mi scuso e parlo con l\'autista', rep: 0, soldi: -120, fai: c => richiama(c.id), esito: 'Il cliente voleva sapere chi paga i piatti: senza risposta ha aperto una contestazione e l\'hai persa.' },
      { testo: 'Gli chiedo le foto e apro la pratica di rimborso', rep: 3, soldi: -40, esito: 'Con le foto la pratica è passata subito: hai pagato solo la franchigia e il cliente è rimasto.' },
      { testo: 'Dico che l\'imballo era del mittente, non nostro', rep: -2, soldi: 0, esito: 'Il mittente ha mostrato che l\'imballo era a norma. Due clienti persi invece di uno.' },
    ] },
  { id: 'lam-assente', testo: n => `${n} ha segnato "destinatario assente" ma io ero in casa tutto il giorno. Adesso dovrei venire io al deposito?`,
    scelte: [
      { testo: 'Mi scuso e parlo con l\'autista', rep: 0, soldi: 0, fai: c => richiama(c.id), esito: 'Il cliente ha apprezzato, ma il pacco è rimasto in deposito altri due giorni: voleva solo riaverlo.' },
      { testo: 'Controllo il GPS del furgone, poi gli riporto il pacco domani', rep: 3, soldi: -15, fai: c => richiama(c.id), esito: 'Il GPS dice che il furgone non è mai passato da lì. Pacco consegnato il giorno dopo e autista richiamato.' },
      { testo: 'Gli dico di ritirarlo al deposito', rep: -2, soldi: 0, esito: 'Ha fatto 20 km per un errore tuo. La recensione è arrivata prima di lui.' },
    ] },
  { id: 'lam-lanciato', testo: n => `Il corriere ${n} ha lanciato il pacco oltre il cancello. Ho il video dalla telecamera del giardino e lo pubblico se non fate qualcosa.`,
    scelte: [
      { testo: 'Mi scuso e parlo con l\'autista', rep: -1, soldi: 0, fai: c => richiama(c.id), esito: '"Parlerò con lui" non è bastato: il video è finito online con la tua risposta sotto.' },
      { testo: 'Mi scuso, chiedo il video e do un richiamo scritto all\'autista', rep: 3, soldi: 0, fai: c => richiama(c.id, 60), esito: 'Il cliente ha visto che hai preso provvedimenti e non ha pubblicato niente. Con il richiamo scritto l\'autista sta attento per due mesi.' },
      { testo: 'Offro un buono sconto se non pubblica il video', rep: -3, soldi: -50, esito: 'Ha pubblicato anche lo screenshot della tua offerta. Pessima figura.' },
    ] },
  { id: 'lam-smarrito', testo: n => `Il tracking dice "consegnato da ${n}" ma il pacco non c'è: né in portineria né dai vicini. Erano scarpe da 140 €.`,
    scelte: [
      { testo: 'Mi scuso e parlo con l\'autista', rep: -1, soldi: 0, fai: c => richiama(c.id), esito: 'Il cliente voleva il pacco o i soldi, non le scuse. Ha chiesto lo storno alla banca e hai pagato lo stesso, più le spese.' },
      { testo: 'Faccio cercare il pacco 48 ore, se non salta fuori rimborso', rep: 3, soldi: -140, esito: 'Il pacco non si è trovato e hai rimborsato nei tempi promessi. Il cliente ha ordinato di nuovo con voi.' },
      { testo: 'Rispondo che risulta consegnato', rep: -3, soldi: 0, esito: 'Il cliente ha fatto reclamo al negozio, che ha spostato i suoi pacchi a un altro corriere.' },
    ] },
];
function emailLamentela(a) {
  const tipo = scegli(EMAIL_LAMENTELE);
  if (gestito(magDi(a))) { rispondeResponsabile(magDi(a), tipo, { id: a.id }); return; }   // ci pensa il responsabile
  if ((a.ultimaLamentela || -99) > S.giorno - 7 || postaPiena()) { notizia(`Lamentela di un cliente su ${a.nome}.`, 'male', 'lam-' + a.id); return; }
  a.ultimaLamentela = S.giorno;
  S.posta = S.posta || [];
  S.posta.unshift({ id: tipo.id, lamentela: true, ctx: { id: a.id }, mag: magDi(a), giorno: S.giorno, scadenza: S.giorno + POSTA.giorniPerRispondere,
    mittente: 'Un cliente', oggetto: `Lamentela sul corriere ${a.nome}`, testo: tipo.testo(a.nome), letta: false, risposta: null, esito: '', ordine: mescola(tipo.scelte) });
}

// licenziamento: gratis durante la prova, dopo costa un mese di stipendio
function costoLicenziamento(d) { return inProva(d) ? 0 : d.stipendio; }
