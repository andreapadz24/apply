<p align="center">
  <img src="public/apply-brand-v17.svg" width="72" alt="Apply">
</p>
<h1 align="center">Apply.</h1>
<p align="center"><strong>Cercare lavoro non dovrebbe diventare un lavoro.</strong></p>
<p align="center">Ritrova le candidature, i colloqui e il CV che hai inviato per ogni posizione.<br>L’archivio rimane sul tuo dispositivo. Sincronizzazione e AI sono facoltative.</p>
<p align="center">
  <a href="docs/PERSONAL.md"><strong>Installa da GitHub</strong></a> ·
  <a href="docs/Dispositivi e AI-APPLY.md">CONNECT</a> ·
  <a href="LICENSE">MIT</a> ·
  <a href="README.md">English</a>
</p>

![Apply on desktop](docs/screenshots/applications.png)

*Le posizioni, le retribuzioni e i colloqui sono inventati. Nomi e marchi delle aziende compaiono solo a scopo dimostrativo. [Crediti](THIRD_PARTY.md#demo-screenshots).*

## Come iniziare

**Anteprima · Usa solo dati fittizi.** Il codice è in fase di collaudo. La precedente beta per telefono rimane una versione separata.

1. **Sul computer**, crea una copia della repo con **Fork** e mantieni il nome `apply`. Segui la [guida GitHub](docs/PERSONAL.md) per generare il programma da **Actions → Apply personal**. Gli installer per Windows, macOS e Linux includono Node.js.
2. **Per aggiungere il telefono**, sul computer apri **Impostazioni → Connessioni → Installa Apply sul telefono**. Scansiona il QR, aggiungi Apply alla schermata Home e apri la nuova icona prima di inserire dati.
3. **Scegli come sincronizzare**. Puoi scambiare i codici a ogni trasferimento oppure configurare il tuo Cloudflare per la sincronizzazione automatica cifrata. Prima di chiudere il primo dispositivo, controlla che la copia cloud sia aggiornata.

Se ti basta un computer, puoi usare direttamente il codice con Git e Node.js 24 LTS.

```sh
git clone https://github.com/andreapadz24/apply.git
cd apply
npm ci
npm run build
npm start
```

Apri l’indirizzo locale che compare nel terminale. Dopo la configurazione puoi lavorare offline senza creare un account Apply.

## Dentro Apply

Scegli tra schede, elenco e bacheca Kanban. Per ogni candidatura trovi colloqui, promemoria, note e documenti inviati. Le immagini mostrano dati di esempio nelle viste desktop e mobile.

<p align="center">
  <img src="docs/screenshots/overview.png" width="49%" alt="Apply on desktop, light theme">
  <img src="docs/screenshots/dark.png" width="49%" alt="Apply on desktop, dark theme">
</p>
<p align="center">
  <img src="docs/screenshots/phone-home.png" width="29%" alt="Apply on mobile, overview">
  &nbsp;&nbsp;
  <img src="docs/screenshots/phone-jobs.png" width="29%" alt="Apply on mobile, applications">
</p>

## I tuoi dati

- Crea un backup cifrato in **Impostazioni → Backup**. Conserva la password separatamente. Il database locale è in chiaro.
- [L’app per telefono](docs/MOBILE-PWA.md) conserva i dati nell’installazione. I progetti GitHub Pages dello stesso proprietario possono condividere l’origine nel browser.
- [Collega un assistente AI compatibile](docs/CONNECT-APPLY.md) tramite MCP locale. Inizia in sola lettura. L’accesso a Gmail si autorizza separatamente. Apply non invia email e non presenta candidature al posto tuo.

## Progetto

[Contribuisci](CONTRIBUTING.md) · [Test](docs/TESTING.md) · [Sicurezza](SECURITY.md) · [Architettura](docs/ARCHITECTURE.md) · [Autori](AUTHORS.md) · [Software di terze parti](THIRD_PARTY.md)

Codice originale di Apply © 2026 Andrea Padolecchia e collaboratori. [Licenza MIT](LICENSE).
