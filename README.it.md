<p align="center">
  <img src="public/apply-brand-v17.svg" width="72" alt="Apply">
</p>
<h1 align="center">Apply.</h1>
<p align="center"><strong>Finding a job shouldn't be a full-time job.</strong></p>
<p align="center">
  Un’app open source per seguire la tua ricerca di lavoro, dal primo annuncio all’offerta.<br>
  Ritrova il CV che hai inviato, le risposte che hai dato e il prossimo passo da fare.
</p>

<p align="center">
  <a href="#come-iniziare"><strong>Come iniziare</strong></a> ·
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

> **Versione di prova. Usa solo dati fittizi.** Gli installer sono ancora senza firma digitale. L’anteprima già disponibile sul telefono è la beta.10.

### Scarica il programma sul computer

1. Accedi a GitHub e apri [i pacchetti di prova di Apply](https://github.com/andreapadz24/apply/actions/workflows/personal.yml). Scegli un’esecuzione di `main` con il segno di spunta verde.
2. Scorri fino a **Artifacts**. Scarica lo ZIP per il tuo computer ed estrailo. Il programma include già Node.js. Il file `.sha256` serve a controllare l’integrità del download.
3. Dopo l’installazione apri Apply dal menu delle applicazioni. Il programma gira sul tuo computer e si apre nel browser. Scegli la lingua e premi **Nuova candidatura**.

| Computer | Pacchetto su GitHub | Cosa aprire |
| --- | --- | --- |
| Windows x64 | `Apply-windows-latest` | Avvia il file che termina in `Setup.exe`. |
| Mac con chip Apple | `Apply-macos-latest` | Apri il file `.dmg` e trascina Apply in Applicazioni. |
| Ubuntu o Debian x64 | `Apply-ubuntu-latest` | Installa il file `.deb` con il gestore dei pacchetti. |

<table>
  <tr>
    <td width="50%" valign="top"><strong>Scegli la lingua</strong><br><br><a href="docs/screenshots/welcome.png"><img src="docs/screenshots/welcome.png" width="100%" alt="Primo avvio con cinque lingue disponibili"></a></td>
    <td width="50%" valign="top"><strong>Personalizza Apply</strong><br><br><a href="docs/screenshots/settings.png"><img src="docs/screenshots/settings.png" width="100%" alt="Scelta del tema e della lingua nelle impostazioni"></a></td>
  </tr>
</table>

Rispetta gli avvisi di sicurezza del sistema operativo. I pacchetti di prova su GitHub hanno una scadenza. Se il download è scaduto, [genera una nuova copia dal tuo fork](docs/PERSONAL.md).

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

### Salva l’annuncio finché è online

Tieni in **Da candidare** le opportunità che vuoi valutare. Annota descrizione, retribuzione, sede e modalità di lavoro. Quando invii la candidatura, registra la data, collega il CV e la lettera che hai usato e conserva una copia delle risposte.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Annunci da riguardare</strong><br><br><a href="docs/screenshots/shortlist.png"><img src="docs/screenshots/shortlist.png" width="100%" alt="Opportunità salvate di Spotify e Netflix"></a></td>
    <td width="50%" valign="top"><strong>Cerca una città anche offline</strong><br><br><a href="docs/screenshots/locations.png"><img src="docs/screenshots/locations.png" width="100%" alt="Suggerimenti per la sede nella scheda della candidatura"></a></td>
  </tr>
</table>

La ricerca delle città funziona anche offline grazie ai [dati di GeoNames](geo/README.md).

### Preparati al colloquio

Al prossimo colloquio vogliono approfondire un progetto che hai citato. Riapri la candidatura, rileggi la risposta che hai inviato e ritrova nella **Timeline** gli appunti dell’ultima telefonata.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Che cosa ho risposto?</strong><br><br><a href="docs/screenshots/role.png"><img src="docs/screenshots/role.png" width="100%" alt="Annuncio a San Francisco e risposte inviate"></a></td>
    <td width="50%" valign="top"><strong>A che punto eravamo?</strong><br><br><a href="docs/screenshots/timeline.png"><img src="docs/screenshots/timeline.png" width="100%" alt="Cronologia con dettagli del colloquio e aggiornamenti precedenti"></a></td>
  </tr>
</table>

### Decidi chi ricontattare oggi

Prima di aprire la posta, dai un’occhiata a **Overview**. Trovi i prossimi colloqui, le aziende da ricontattare e le selezioni in corso. Apri una scheda e riparti dall’ultimo aggiornamento che hai registrato.

![Riepilogo dei colloqui, dei promemoria e delle candidature](docs/screenshots/overview.png)

### Segui le selezioni

Usa le schede per leggere i dettagli, la lista per confrontare le offerte o la bacheca **Kanban** per spostare ogni candidatura da una fase all’altra. Anche quando una selezione si chiude, puoi ritrovarne lo storico.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Sposta la scheda alla fase successiva</strong><br><br><a href="docs/screenshots/board.png"><img src="docs/screenshots/board.png" width="100%" alt="Bacheca Kanban per fase della selezione"></a></td>
    <td width="50%" valign="top"><strong>Confronta le posizioni</strong><br><br><a href="docs/screenshots/list.png"><img src="docs/screenshots/list.png" width="100%" alt="Elenco delle candidature con stato e data"></a></td>
  </tr>
</table>

### Quale CV ho mandato?

Conserva le versioni dei tuoi file in **Documenti**. Apri la stessa voce dentro una candidatura per vedere quali hai associato a quell’azienda.

<table>
  <tr>
    <td width="50%" valign="top"><strong>La tua raccolta di documenti</strong><br><br><a href="docs/screenshots/documents.png"><img src="docs/screenshots/documents.png" width="100%" alt="CV, lettere di presentazione e portfolio"></a></td>
    <td width="50%" valign="top"><strong>I file inviati a una singola azienda</strong><br><br><a href="docs/screenshots/linked.png"><img src="docs/screenshots/linked.png" width="100%" alt="CV, lettera e portfolio associati a una candidatura"></a></td>
  </tr>
</table>

### Riparti dalle risposte che hai già scritto

Tieni le risposte che ti convincono nel **Profilo**. Quando un modulo ti chiede di raccontare la tua esperienza, copiane una, adattala al ruolo e salva il testo inviato nella candidatura. In **Impostazioni** puoi anche scegliere il tema scuro o seguire quello di sistema.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Risposte da riutilizzare</strong><br><br><a href="docs/screenshots/profile.png"><img src="docs/screenshots/profile.png" width="100%" alt="Profilo di fantasia e risposte per i moduli"></a></td>
    <td width="50%" valign="top"><strong>Apply in tema scuro</strong><br><br><a href="docs/screenshots/dark.png"><img src="docs/screenshots/dark.png" width="100%" alt="Schede delle candidature con il tema scuro"></a></td>
  </tr>
</table>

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

## AI e Gmail

Puoi usare Apply senza attivare l’AI. Se hai già un assistente, la versione desktop può mettergli a disposizione alcune funzioni tramite il protocollo MCP.

1. Apri **Impostazioni → Connessioni → Assistente AI**. Scegli Codex, Claude Desktop, Claude Code, Gemini CLI oppure un altro client compatibile con MCP locale.
2. Inizia in **Solo lettura**. Copia la configurazione nell’assistente, riavvialo e prova il messaggio di verifica di Apply.
3. Se vuoi aiuto con le email, autorizza Gmail separatamente nell’assistente. Abilita **Gestisci candidature** quando vuoi consentirgli di registrare aggiornamenti.

**Tre richieste da provare**

> Quali aziende dovrei ricontattare questa settimana? Mostrami l’ultimo aggiornamento per ciascuna.

> Confronta questo annuncio con le posizioni che ho salvato. Segnalami se mancano informazioni sulla sede o sullo stipendio e chiedimi conferma prima di salvarlo.

> Cerca in Gmail gli inviti ai colloqui degli ultimi sette giorni. Abbina ciascuno alla candidatura giusta e mostrami l’email di riferimento prima di aggiornare i dati.

Gli strumenti di Apply non inviano email e non presentano candidature. Il fornitore dell’assistente può elaborare le informazioni che scegli di condividere. [Guida ai collegamenti e ai permessi](docs/CONNECT-APPLY.md#connect-an-ai-assistant)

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
