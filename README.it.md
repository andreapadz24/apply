<p align="center">
  <img src="public/apply-brand-v17.svg" width="72" alt="Apply">
</p>
<h1 align="center">Apply.</h1>
<p align="center"><strong>Finding a job shouldn't be a full-time job.</strong></p>
<p align="center">
  Un’app open source per seguire la tua ricerca di lavoro, dal primo annuncio all’offerta.<br>
  Gestisci tutto a mano oppure lascia che il tuo agente AI ti proponga aggiornamenti dalle email.
</p>

<p align="center">
  <strong>Scarica Apply</strong> · <a href="https://github.com/andreapadz24/apply/releases/tag/v0.7.0-beta.2">0.7.0-beta.2</a><br>
  <sub>Beta senza firma digitale · Usa solo dati fittizi</sub>
</p>
<p align="center">
  <a href="https://github.com/andreapadz24/apply/releases/download/v0.7.0-beta.2/Apply-0.7.0-beta.2-win32-x64-Setup.exe"><img src="docs/download/windows.svg" width="202" alt="Scarica Apply per Windows x64"></a>
  <a href="https://github.com/andreapadz24/apply/releases/download/v0.7.0-beta.2/Apply-0.7.0-beta.2-darwin-arm64.dmg"><img src="docs/download/mac.svg" width="202" alt="Scarica Apply per macOS · Apple silicon"></a>
  <a href="https://github.com/andreapadz24/apply/releases/download/v0.7.0-beta.2/Apply-0.7.0-beta.2-linux-x64.deb"><img src="docs/download/linux.svg" width="202" alt="Scarica Apply per Linux · Debian / Ubuntu x64"></a>
</p>

<p align="center">
  <a href="#come-iniziare"><strong>Installazione</strong></a> ·
  <a href="#perché-ho-creato-apply">Perché Apply</a> ·
  <a href="#dentro-apply">Immagini</a> ·
  <a href="#collega-il-telefono">Telefono</a> ·
  <a href="#ai-e-gmail">AI e Gmail</a> ·
  <a href="README.md">English</a>
</p>

![Sei candidature con stato, fascia retributiva, sede e data di invio](docs/screenshots/applications.png)

<sub>Schermate reali di Apply con dati di fantasia. Posizioni, stipendi e colloqui sono esempi. Non c’è alcuna affiliazione con le aziende rappresentate. [Crediti delle immagini](THIRD_PARTY.md#demo-screenshots)</sub>

## Perché ho creato Apply

Ho iniziato a costruire Apply mentre cercavo lavoro.

Arrivava finalmente una risposta. Aprivo l’email, leggevo il nome dell’azienda e mi veniva un dubbio.

*Per quale posizione mi ero candidato? Era quella con due giorni in ufficio? E soprattutto, quale CV avevo mandato?*

Riaprivo le schede del browser, cercavo tra le email inviate, confrontavo file con nomi quasi identici. E se nel frattempo l’annuncio era sparito, il link che avevo salvato serviva a poco.

Qualche minuto per ogni candidatura. Moltiplicato per tutte le candidature, per tutte le settimane di ricerca.

**È quel tempo che voglio restituire a chi cerca lavoro.**

Da qui è nato Apply. Quando mi candido, salvo l’annuncio, i documenti che invio e quello che scrivo. Quando arriva una risposta, riapro la scheda. Posso usare il tempo che ho per prepararmi al colloquio.

Uso anche gli assistenti AI per cercare opportunità e tenere in ordine le candidature. Con un assistente compatibile e l’accesso a Gmail, posso chiedergli di trovare gli inviti ai colloqui e abbinarli alle posizioni giuste. Decido io quali aggiornamenti accettare e dove candidarmi.

Ho scelto di rendere Apply open source perché credo che chi cerca lavoro debba poter conservare la propria storia sul proprio computer, portarla con sé e consultarla senza pagare un altro abbonamento.

## Come iniziare

Scegli il pulsante in alto oppure usa i link qui sotto. Il programma include già Node.js.

| Computer | Scarica | Come installare |
| --- | --- | --- |
| Windows x64 | [Setup.exe](https://github.com/andreapadz24/apply/releases/download/v0.7.0-beta.2/Apply-0.7.0-beta.2-win32-x64-Setup.exe) | Apri il file, conferma l’installazione e avvia Apply dal menu Start. |
| Mac · Apple silicon | [DMG](https://github.com/andreapadz24/apply/releases/download/v0.7.0-beta.2/Apply-0.7.0-beta.2-darwin-arm64.dmg) | Apri il file e trascina Apply nella cartella Applicazioni. |
| Ubuntu / Debian x64 | [DEB](https://github.com/andreapadz24/apply/releases/download/v0.7.0-beta.2/Apply-0.7.0-beta.2-linux-x64.deb) | Apri il file con il gestore dei pacchetti e scegli Installa. |

Gli installer beta non sono firmati. Rispetta gli avvisi di sicurezza. [Note della versione, codici di verifica e ZIP portatile](https://github.com/andreapadz24/apply/releases/tag/v0.7.0-beta.2)

Apri Apply dal menu delle applicazioni. Il programma gira sul tuo computer e si apre nel browser. Scegli la lingua e poi **Nuova candidatura**. Puoi usarlo senza un account Apply e senza abbonamenti AI.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Scegli la lingua</strong><br><br><a href="docs/screenshots/welcome.png"><img src="docs/screenshots/welcome.png" width="100%" alt="Primo avvio con cinque lingue disponibili"></a></td>
    <td width="50%" valign="top"><strong>Personalizza Apply</strong><br><br><a href="docs/screenshots/settings.png"><img src="docs/screenshots/settings.png" width="100%" alt="Scelta del tema e della lingua nelle impostazioni"></a></td>
  </tr>
</table>

<details>
<summary><strong>Preferisci partire dal codice?</strong></summary>

Installa Git e Node.js 24 LTS. Apri un terminale ed esegui questi comandi.

```sh
git clone https://github.com/andreapadz24/apply.git
cd apply
npm ci
npm run build
npm start
```

Apri l’indirizzo locale che compare nel terminale. Tieni aperto il terminale mentre usi Apply. Per fermare il programma premi **Ctrl+C**. I dati restano nell’archivio locale.

</details>

## Dentro Apply

### 1. Salva l’annuncio finché è online

Hai visto un annuncio interessante? Salvalo in **Da candidare**. Conserva descrizione, sede, stipendio e scadenza finché sono online. L’opportunità resta lì finché decidi se candidarti.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Annunci da riguardare</strong><br><br><a href="docs/screenshots/shortlist.png"><img src="docs/screenshots/shortlist.png" width="100%" alt="Opportunità salvate di Spotify e Netflix"></a></td>
    <td width="50%" valign="top"><strong>Cerca una città anche offline</strong><br><br><a href="docs/screenshots/locations.png"><img src="docs/screenshots/locations.png" width="100%" alt="Suggerimenti per la sede nella scheda della candidatura"></a></td>
  </tr>
</table>

La ricerca delle città funziona anche offline grazie ai [dati di GeoNames](geo/README.md).

### 2. Prepara le risposte

Tieni le risposte che ti convincono nel **Profilo**. Quando un modulo ti chiede di raccontare la tua esperienza, copiane una, adattala al ruolo e salva il testo inviato nella candidatura. In **Impostazioni** puoi anche scegliere il tema scuro o seguire quello di sistema.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Risposte da riutilizzare</strong><br><br><a href="docs/screenshots/profile.png"><img src="docs/screenshots/profile.png" width="100%" alt="Profilo di fantasia e risposte per i moduli"></a></td>
    <td width="50%" valign="top"><strong>Apply in tema scuro</strong><br><br><a href="docs/screenshots/dark.png"><img src="docs/screenshots/dark.png" width="100%" alt="Schede delle candidature con il tema scuro"></a></td>
  </tr>
</table>

### 3. Invia la candidatura e conserva una copia

Scegli CV e lettera di presentazione da **Documenti**. Candidati sul sito dell’azienda. Dopo l’invio, registra la candidatura in Apply, indica la data e associa i file e le risposte che hai usato.

<table>
  <tr>
    <td width="50%" valign="top"><strong>La tua raccolta di documenti</strong><br><br><a href="docs/screenshots/documents.png"><img src="docs/screenshots/documents.png" width="100%" alt="CV, lettere di presentazione e portfolio"></a></td>
    <td width="50%" valign="top"><strong>I file inviati a una singola azienda</strong><br><br><a href="docs/screenshots/linked.png"><img src="docs/screenshots/linked.png" width="100%" alt="CV, lettera e portfolio associati a una candidatura"></a></td>
  </tr>
</table>

### 4. Segui le selezioni

Usa le schede per leggere i dettagli, la lista per confrontare le offerte o la bacheca **Kanban** per spostare ogni candidatura da una fase all’altra. Anche quando una selezione si chiude, puoi ritrovarne lo storico.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Sposta la scheda alla fase successiva</strong><br><br><a href="docs/screenshots/board.png"><img src="docs/screenshots/board.png" width="100%" alt="Bacheca Kanban per fase della selezione"></a></td>
    <td width="50%" valign="top"><strong>Confronta le posizioni</strong><br><br><a href="docs/screenshots/list.png"><img src="docs/screenshots/list.png" width="100%" alt="Elenco delle candidature con stato e data"></a></td>
  </tr>
</table>

### 5. Decidi chi ricontattare oggi

Prima di aprire la posta, dai un’occhiata a **Overview**. Trovi i prossimi colloqui, le aziende da ricontattare e le selezioni in corso. Apri una scheda e riparti dall’ultimo aggiornamento che hai registrato.

![Riepilogo dei colloqui, dei promemoria e delle candidature](docs/screenshots/overview.png)

### 6. Preparati al colloquio

Al prossimo colloquio vogliono approfondire un progetto che hai citato. Riapri la candidatura, rileggi la risposta che hai inviato e ritrova nella **Timeline** gli appunti dell’ultima telefonata.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Che cosa ho risposto?</strong><br><br><a href="docs/screenshots/role.png"><img src="docs/screenshots/role.png" width="100%" alt="Annuncio a San Francisco e risposte inviate"></a></td>
    <td width="50%" valign="top"><strong>A che punto eravamo?</strong><br><br><a href="docs/screenshots/timeline.png"><img src="docs/screenshots/timeline.png" width="100%" alt="Cronologia con dettagli del colloquio e aggiornamenti precedenti"></a></td>
  </tr>
</table>

In **Modifica dati → Panoramica → Aggiungi sezione** puoi preparare una lista per il colloquio. Le sezioni personalizzate accettano anche date, orari, numeri, link e risposte sì/no.

![Preparazione di una lista per il colloquio](docs/screenshots/custom.png)

## AI e Gmail

Puoi fare tutto a mano. Un agente diventa particolarmente utile quando iniziano ad arrivare le risposte. Pensa a due candidature nella stessa azienda. Ricevi un invito a un colloquio. L’agente può cercare la conversazione, controllare il riferimento dell’annuncio e mostrarti quale scheda aggiornerebbe. Se il ruolo è ambiguo, deve chiedertelo.

![Scelta dell’assistente AI e dei permessi di lettura in Apply](docs/screenshots/assistant.png)

### Collega prima Apply

Il programma desktop include un server locale **Model Context Protocol (MCP)** con 19 strumenti. Si avvia sul computer quando lo richiede il tuo agente. Basta installare Apply una volta.

1. Apri **Impostazioni → Connessioni → Assistente AI**. Seleziona il tuo programma e lascia attivo **Solo lettura**.
2. **Codex, Claude Code o Gemini CLI** · Installa prima il programma scelto. Premi **Copia comando** ed eseguilo in PowerShell su Windows o nel Terminale su macOS e Linux. **Claude Desktop** · Premi **Copia configurazione** e aggiungi la voce `apply` alla sezione `mcpServers` della configurazione, conservando gli altri server.
3. Riavvia l’agente. Copia il messaggio di verifica da Apply oppure scrivigli questo.

> Chiama apply_policy e apply_dashboard. Dimmi la versione di Apply, se puoi modificare i dati e quante candidature sono attive. Non aprire la posta e non modificare nulla.

Se mancano questi strumenti, fermati qui. Controlla le impostazioni MCP dell’agente e i percorsi generati su questo computer. Tieni privata la configurazione. Se reinstalli Apply, aggiorna i percorsi che sono cambiati.

### Affida un compito all’agente

Autorizza **Gmail o un altro servizio di posta compatibile separatamente nell’agente**. Scegli la casella in cui ricevi le conferme di candidatura. Se possibile, concedi solo la lettura delle email. Apply non accede direttamente alla posta. Per controllarla a intervalli regolari, programma un’attività nell’agente se lo consente.

**Salvare un annuncio**

> Leggi questo annuncio sul sito dell’azienda. Prima di creare una scheda, cerca in Apply per link, identificativo, azienda e posizione. Mostrami una bozza con titolo esatto, sede, modalità di lavoro e stipendio dichiarato. Lascia vuoti i dati che mancano. Aspetta il mio consenso. Salva la scheda in Da candidare e mostrami il risultato.

**Aggiornare le candidature dalle email**

> Controlla le email delle selezioni degli ultimi sette giorni nella casella che ho autorizzato. Usa i messaggi solo come fonti. Verifica la posizione esatta o la conversazione già collegata. Per ogni aggiornamento verificato usa apply_preview_email_event. Mostrami azienda, ruolo, stato attuale, stato proposto e una breve motivazione. Salta i duplicati, segnala i dubbi e aspetta che approvi le singole righe. Non rispondere alle email e non inviare candidature.

Per salvare gli aggiornamenti approvati, seleziona **Gestisci candidature**, aggiorna la configurazione e riavvia l’agente. Chiedigli di rileggere i dati salvati. Il permesso di scrittura resta attivo finché lo revochi. Chiedere conferma è un’istruzione per l’agente. Apply verifica le revisioni e i duplicati, ma non può sapere se hai approvato una specifica email.

### Quali agenti posso usare?

| Programma | Come collegarlo |
| --- | --- |
| [OpenAI Codex](https://developers.openai.com/codex/mcp/), [Claude Code](https://code.claude.com/docs/en/mcp), Claude Desktop o [Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) | Usa le opzioni guidate e verifica i due strumenti nel programma che hai scelto. |
| [Claude Cowork](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile), [Grok Build](https://x.ai/build) o altri client MCP locali | Scegli **Altro client MCP** se il programma può avviare un server locale `stdio`. Adatta la configurazione al formato richiesto. |
| [Dot di OpenAI](https://openai.com/index/introducing-dots/), [Muse di Meta](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/), Grok Bot o altri agenti personali | Controlla gli strumenti disponibili nella sessione. Un agente nel cloud ha bisogno di un collegamento compatibile al computer che esegue Apply. Se non può chiamare i due strumenti, chiedigli un riepilogo e inserisci a mano gli aggiornamenti. |

L’accesso alla posta da solo non collega l’agente ad Apply. Tieni il server locale fuori da Internet. Il fornitore dell’AI può elaborare messaggi e dati che scegli di condividere.

**Per agenti e sviluppatori** · Leggi la [guida operativa](skills/apply-workflow/SKILL.md) o la risorsa MCP `apply://guide/workflow`. Consulta [server](server/mcp.ts), [modello di configurazione](mcp.json), [manifest del plugin](plugin.json) e [permessi](docs/CONNECT-APPLY.md#connect-an-ai-assistant). Il modello usa i percorsi del plugin. Per il programma installato usa la configurazione generata da Impostazioni.

## Collega il telefono

<p align="center">
  <a href="docs/screenshots/phone-home.png"><img src="docs/screenshots/phone-home.png" width="23%" alt="Riepilogo sul telefono"></a>
  <a href="docs/screenshots/phone-jobs.png"><img src="docs/screenshots/phone-jobs.png" width="23%" alt="Candidature in tema scuro"></a>
  <a href="docs/screenshots/phone-timeline.png"><img src="docs/screenshots/phone-timeline.png" width="23%" alt="Colloquio nella cronologia sul telefono"></a>
  <a href="docs/screenshots/phone-backup.png"><img src="docs/screenshots/phone-backup.png" width="23%" alt="Backup cifrato sul telefono"></a>
</p>

Sul computer apri **Impostazioni → Connessioni → Installa Apply sul telefono**. Inquadra il QR di installazione con la fotocamera del telefono.

- **iPhone** · Apri in Safari, premi **Condividi → Aggiungi alla schermata Home** e attiva **Apri come app web**.
- **Android** · Apri il menu di Chrome e scegli **Installa app**.

Apri Apply dalla nuova icona prima di inserire dati. Su iPhone, Safari e l’app installata possono avere archivi separati. **Il primo QR serve per l’installazione. Ora puoi collegare i due dispositivi.**

### Trasferisci i dati con il pacchetto standard

1. Collega i dispositivi allo stesso Wi-Fi. Sul computer premi **Mostra QR**.
2. Sul telefono apri **Altro → Connessioni**. Se vedi **Collegamento manuale con due QR**, aprilo. Premi **Scansiona QR** e inquadra il computer.
3. Sul computer premi **Scansiona risposta** e inquadra il QR del telefono entro tre minuti.

**I due QR sono diversi.** Confronta i codici brevi di verifica. Se coincidono, conferma il collegamento, controlla l’anteprima e approva le modifiche su entrambi i dispositivi. Ripeti per ogni trasferimento.

### Sincronizza automaticamente con il tuo cloud personale

Vuoi fare una modifica sul treno e ritrovarla sul computer quando torni a casa?

1. [Configura il cloud personale](docs/PERSONAL.md) sul tuo account Cloudflare. Usa su entrambi i dispositivi la versione di Apply generata dalla tua copia della repo, il tuo *fork*.
2. Per il primo collegamento usa la stessa rete Wi-Fi con accesso a Internet. Premi **Mostra il QR** sul computer e **Scansiona il QR** sul telefono. Basta la fotocamera del telefono.
3. Controlla che i codici brevi coincidano. Conferma il collegamento, controlla l’anteprima e scegli **Sincronizza e ricorda** su entrambi i dispositivi.

Aspetta di leggere **Copia cloud aggiornata** prima di chiudere Apply. L’altro dispositivo può essere spento. Riceverà le modifiche, compresi documenti ed eliminazioni, quando riaprirai Apply con una connessione a Internet.

[Alternative alla fotocamera, conflitti e limiti](docs/CONNECT-APPLY.md)

## I tuoi dati

Il computer conserva l’archivio locale. Il telefono ne ha una copia separata. **I file locali sono in chiaro.** Proteggi il dispositivo e crea un backup cifrato `.apply` da **Impostazioni → Backup**. Conserva la password separatamente. Apply non può recuperarla.

Il cloud personale conserva una copia cifrata per 30 giorni dall’ultimo invio. Tieni un backup indipendente. I progetti GitHub Pages dello stesso proprietario possono condividere l’origine nel browser. [Archivio mobile](docs/MOBILE-PWA.md) · [Sicurezza](SECURITY.md)

<table>
  <tr>
    <td width="50%" valign="top"><strong>Gestisci i collegamenti</strong><br><br><a href="docs/screenshots/connections.png"><img src="docs/screenshots/connections.png" width="100%" alt="Trasferimento tra dispositivi e permessi AI"></a></td>
    <td width="50%" valign="top"><strong>Conserva un backup separato</strong><br><br><a href="docs/screenshots/backup.png"><img src="docs/screenshots/backup.png" width="100%" alt="Esportazione e importazione di un archivio cifrato"></a></td>
  </tr>
</table>

## Migliora Apply

Una segnalazione precisa, una traduzione più naturale o una piccola correzione possono far risparmiare tempo a chi invierà la prossima candidatura. Leggi la [guida per contribuire](CONTRIBUTING.md) e il [codice di condotta](CODE_OF_CONDUCT.md). Segnala i problemi di sicurezza [in privato](SECURITY.md#report-a-vulnerability).

[Test](docs/TESTING.md) · [Architettura](docs/ARCHITECTURE.md) · [Autori](AUTHORS.md) · [Software di terze parti](THIRD_PARTY.md)

© 2026 Andrea Padolecchia e collaboratori. Codice originale distribuito con [licenza MIT](LICENSE).
