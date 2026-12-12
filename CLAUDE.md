# Tycoon Logistica – istruzioni per Claude

- Tutto in italiano: codice, commenti, commit e PR. Ogni modifica su un suo branch con una PR; una PR già unita non si riapre, le modifiche dopo vanno in una PR nuova.
- A ogni aggiornamento del gioco: una voce nuova **in cima** a `NOVITA` in `js/novita.js` (con la traduzione in `js/lingua-en.js`), così i giocatori vedono "Cosa cambia".
- Testi nuovi a schermo: traduzione inglese in `js/lingua-en.js` (`node scripts/testi-mancanti.js` elenca quelli che mancano).

## graphify

Il progetto ha una mappa del codice in `graphify-out/` (funzioni, file e collegamenti tra loro): serve a leggere solo i pezzi che servono e risparmiare token.

Regole:
- Se esiste `graphify-out/graph.json`, per ogni domanda sul codice lancia prima `graphify query "<domanda>"`, prima di grep, ricerche o letture di file, e metti questa regola anche nei prompt dei subagent che esplorano il codice. Leggi i file solo nelle righe che il grafo (o una lettura precedente) ha già trovato. `graphify path "<A>" "<B>"` per i collegamenti, `graphify explain "<funzione>"` per un concetto preciso.
- Dopo aver modificato il codice: `graphify update .` (solo analisi del codice, nessun costo).
- Il grafo NON si committa (è in `.gitignore`, si rigenera in pochi secondi). Se `graphify-out/graph.json` non esiste: `graphify extract js --code-only --out .` (solo codice, offline, nessun costo). Dopo ogni pull rigeneralo.
- Installazione una tantum su ogni PC: `uv tool install graphifyy` (doppia y; serve Python 3.10+). Senza, le hook non fanno nulla e si lavora come prima.
- Solo modalità codice (`GRAPHIFY_BACKEND=none`): niente documenti o immagini.
