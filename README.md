# Calcolo fattura acqua - PWA

Applicazione PWA responsive (smartphone, tablet, PC) per il calcolo della fattura del servizio idrico integrato di **Sistemi Salerno Servizi Idrici S.p.A.** secondo la Delibera EIC n. 53/2026.

## Contenuto del pacchetto
- `index.html`: struttura dell'applicazione web in layout Showroom Bento Grid.
- `styles.css`: stili responsive con tipografia Inter Tight / Inter.
- `app.js`: logica di calcolo, salvataggio locale e generazione PDF client-side.
- `manifest.json`: configurazione PWA e metadati di installazione.
- `sw.js`: Service Worker per l'uso offline.
- `icons/`: icone ad alta risoluzione (192px e 512px).

## Come caricare e installare su Smartphone (Android/iOS)
1. Estrai il contenuto di questo file `.zip`.
2. Carica i file nella radice (`root`) di un repository pubblico su **GitHub**.
3. Nelle impostazioni del repository (**Settings -> Pages**), imposta il deployment da branch `main` (`/root`).
4. Apri l'URL generato su Chrome dal tuo smartphone Android e seleziona **"Installa App"** o **"Aggiungi a schermata Home"**.
