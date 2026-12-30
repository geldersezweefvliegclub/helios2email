# helios2email

Achtergronddienst (NestJS) die op vaste tijden, en bij wijzigingen in Helios.js, e-mail en SMS verstuurt aan leden en
functionarissen van de club.

De volledige beschrijving staat in de [handleiding van Helios.js, 10.3](https://geldersezweefvliegclub.github.io/Helios.js/430-email.html).

## Wat doet helios2email

| Bericht | Voor wie |
|---|---|
| Dagrapport, en de herinnering om het in te vullen | Instructeurs en beheerders |
| Dagelijks logboek | De vliegers van die dag |
| Vlucht zonder geldig medical of zonder bevoegdheid, medical dat verloopt | De vlieger, met CIMT in kopie |
| Herinnering voor een dienst, per e-mail en per SMS | Leden met een dienst |
| Meldingen over materieel en veiligheid uit de dagrapporten | Commissarissen en veiligheidsmanager |
| Overzichten van vluchten, facturen, DTO en DBO | Penningmeester, DTO, DDWV |
| Bericht over de DDWV factuur | Het lid |
| Welkomstmail, zodra een nieuw lid een Google account (`GMAIL`) heeft | Nieuwe leden |

De gegevens komen uit de API van Helios.js. Alleen de welkomstmail wordt gestart door een wijziging (MQTT), de rest door een
cron job.

## Beginnen: de ontwikkelomgeving

**Nodig:** Git, Node.js 24 en een werkende Helios.js op je eigen computer, met de database en de MQTT broker in Docker. Hoe je
die opzet staat in de handleiding: [ontwikkelomgeving (3)](https://geldersezweefvliegclub.github.io/Helios.js/030-ontwikkelen.html) en [Helios.js starten (5)](https://geldersezweefvliegclub.github.io/Helios.js/050-starten.html).

1. **Haal de code op en installeer:**

   ```bash
   git clone https://github.com/geldersezweefvliegclub/helios2email.git
   cd helios2email
   npm install
   ```
2. **Maak een account voor de koppeling** in je eigen Helios: een lid met de inlognaam `helios2email` en het lidtype
   *Systeem account*. Een wachtwoord is niet nodig.
3. **Maak een sleutel.** Lokaal draait Helios.js niet in Docker, dus voer dit uit in de map van **Helios.js**:

   ```bash
   (umask 077; npm run -s sleutel -- maak helios2email "mijn computer" > ../helios2email/helios-sleutel.pem)
   ```

   De `-s` is nodig, anders komt er ook tekst van npm in het bestand. Gebruik op Windows Git Bash, want PowerShell kan het
   bestand in een andere tekencodering opslaan.
4. **Maak de instellingen.** Kopieer `.env.example` naar `.env` en pas minimaal dit aan:

   ```ini
   HELIOS_URL=http://localhost:3000/
   HELIOS_USERNAME=helios2email
   HELIOS_SLEUTEL_PATH=./helios-sleutel.pem
   MQTT_BROKER_URL=mqtt://localhost:1883
   GOOGLE_ADMIN_EMAIL=helios@example.org
   VERZENDEN_SMS=false
   GOOGLE_CREDENTIALS_PATH=./google-sa.json
   PORT=3011
   ```

   Helios.js gebruikt zelf poort 3000. Geef de koppeling daarom een andere poort, hier 3011.
5. **Google service account** (voor het versturen van e-mail): zet de JSON sleutel op de plek van
   `GOOGLE_CREDENTIALS_PATH`. Die krijg je van de beheerder van Google Workspace.
6. **Start de applicatie.** Die herstart vanzelf na een wijziging in de code:

   ```bash
   npm run start:dev
   ```
7. **Controleer.** In het logbestand staat `Ingelogd bij Helios` (met `LOGGER_FILE_DIR` en `LOGGER_FILE_LEVEL=verbose`), en
   [http://localhost:3011/Health](http://localhost:3011/Health) geeft HTTP 200. Lukt het inloggen niet, dan is dat 503 en staat de
   reden in de log van Helios.js.

> **Let op.** Laat `NODE_ENV=development` staan. Iedere mail wordt dan opgeslagen als HTML bestand in `./mail-log/`, met een link in de log,
> en niet verstuurd. SMS heeft een eigen schakelaar: zet `VERZENDEN_SMS=false`.

Testen en bouwen:

```bash
npm test
npm run build
```

## Inloggen met een sleutel

helios2email logt bij Helios.js in met een **privésleutel**, niet met een wachtwoord (`private_key_jwt`, zie de
[handleiding, 10.0](https://geldersezweefvliegclub.github.io/Helios.js/345-koppelingen-sleutel.html)).

- **Hoe het werkt.** De koppeling ondertekent met zijn privésleutel een verklaring die een minuut geldig is. Helios.js
  controleert die met de publieke sleutel en geeft een access token van 15 minuten. Iedere 10 minuten, en na een 401, logt de
  koppeling opnieuw in.
- **Waarom.** De sleutel zelf gaat nooit over het netwerk en Helios.js bewaart alleen de publieke helft. Een gelekte sleutel
  trek je in zonder dat de andere koppelingen er last van hebben.
- **Eén sleutel per koppeling.** De sleutel hoort bij het account in `HELIOS_USERNAME`, met het lidtype *Systeem account*.
  Gebruik per omgeving (ontwikkeling, test, productie) een andere sleutel.

**Maken**, op de server van Helios.js. De container heet hier `helios`, in het compose voorbeeld van de handleiding `dev-helios`:

```bash
(umask 077; docker exec helios sleutel maak helios2email "omschrijving" > helios-sleutel.pem)
```

Helios.js toont de privésleutel één keer en bewaart hem niet. Door `>` komt hij in een bestand op de server, niet in de
container. Zet de plek van dat bestand in `HELIOS_SLEUTEL_PATH`.

**Bekijken, vervangen en intrekken:**

```bash
docker exec helios sleutel lijst                       # eerst de ingetrokken, daarna de actieve sleutels
docker exec helios sleutel intrekken <kenmerk>         # werkt direct
docker exec helios sleutel opruimen                    # alle ingetrokken sleutels definitief verwijderen
```

Een account mag twee actieve sleutels hebben, zodat je kunt vervangen zonder onderbreking: maak een nieuwe, zet die op de plek
van de oude en trek daarna de oude in.

> Zet de privésleutel nooit in git, in een image, in een e-mail of in een chat. `*.pem` staat in `.gitignore` en `.dockerignore`.

## Docker

De image `gezc/helios2email:latest` staat op Docker Hub en wordt bij iedere push gebouwd. Voorbeeld van een `docker-compose.yml`:

```yaml
services:
  helios2email:
    image: gezc/helios2email:latest
    container_name: helios2email
    restart: unless-stopped
    env_file: .env                 # de overige instellingen, zie .env.example
    environment:
      HELIOS_URL: "http://helios:3000/"
      HELIOS_USERNAME: "helios2email"
      HELIOS_SLEUTEL_PATH: "/data/helios-sleutel.pem"
      GOOGLE_CREDENTIALS_PATH: "/data/google-sa.json"
      MQTT_BROKER_URL: "mqtt://mosquitto:1883"
      INSTANCE: "Productie"
      MAIL_LOG_DIR: "/data/mail-log"
    volumes:
      - ./helios-sleutel.pem:/data/helios-sleutel.pem:ro
      - ./google-sa.json:/data/google-sa.json:ro
      - ./mail-log:/data/mail-log
    networks: [backend]

networks:
  backend:                         # hierin draaien Helios.js en de MQTT broker
    external: true
```

- **Eerst de bestanden, dan starten.** Maak `helios-sleutel.pem`, `google-sa.json` en `.env` voordat je
  de container start. Bestaat een bestand niet, dan maakt Docker op die plek een lege map en werkt de koppeling niet. Hoe je dat
  herstelt staat in de [handleiding, 10.0.8](https://geldersezweefvliegclub.github.io/Helios.js/345-koppelingen-sleutel.html#overstappen).
- **Instellingen.** Begin op de server met een nieuwe kopie van `.env.example`, niet met de `.env` van je eigen computer.
- **E-mail.** In `.env.example` staat `NODE_ENV=development`: mail wordt dan niet verstuurd maar opgeslagen in `mail-log`. Zet voor
  productie `NODE_ENV=production`.
- **Namen.** `helios`, `mosquitto` en de netwerken zijn voorbeelden: gebruik de namen van je eigen installatie.
- **Controle.** `docker ps` toont `healthy` zodra de koppeling is ingelogd.

```bash
docker compose up -d
docker logs -f helios2email
```

Een cron job met de hand starten:

```bash
docker exec helios2email cron list
docker exec helios2email cron run dagrapport --datum 2026-06-17
```

Een compleet voorbeeld met de database, Helios.js en alle koppelingen staat in de
[handleiding, 2.5](https://geldersezweefvliegclub.github.io/Helios.js/020-beginnen.html#compose). Zelf een image bouwen: `docker build -t helios2email .`

## Projectstructuur

- `src/e-mail/<bericht>`: per e-mail een scheduler (cron), workflow service, mail builder en module.
- `src/sms`: MessageBird en de SMS herinnering voor diensten.
- `src/helios`: toegang tot de Helios.js API (login, services per tabel) en MQTT (welkomstmail, heartbeat).
- `src/google`: e-mail versturen via de Gmail API (domain-wide delegation).
- `src/common`: HTML hulpfuncties en de foutmail.
- `templates`: HTML templates en het logo.

## Opmerkingen

- De cron jobs gebruiken `CRON_TIMEZONE`, standaard `Europe/Amsterdam`.
- E-mail wordt alleen verstuurd met `NODE_ENV=production` (of `productie`); de Docker image zet dit zelf. Anders wordt iedere mail opgeslagen als HTML bestand in `MAIL_LOG_DIR` (standaard `./mail-log/`, wordt zo nodig aangemaakt), met een link in de log.
- SMS heeft een eigen schakelaar: met `VERZENDEN_SMS=false` wordt niets verstuurd, alleen gelogd.
- `DAGINFO_ALWAYS_TO`: extra ontvangers van het dagrapport, gescheiden door komma's.
- Persoonlijke berichten gaan als **een e-mail per ontvanger**.
- `FACTUUR_BERICHT_LID=false` zet het bericht aan leden over hun DDWV factuur uit (`src/e-mail/factuur_lid`, tijdelijk).
- Foutmeldingen gaan naar `ICT_EMAIL`.
- **E-mailadres van een lid:** `GMAIL_VOORKEUR` bepaalt of de mail naar `EMAIL` of naar het Google Workspace adres (`GMAIL` + `@` + `GOOGLE_DOMAIN`, standaard `gezc.org`) gaat, zie `src/helios/lid-email.ts`. Is het voorkeursadres leeg of ongeldig, dan wordt het andere adres gebruikt. Weigert Gmail het adres bij het versturen (400), of komt er later een bounce van mailer-daemon, dan wordt de mail opnieuw verstuurd naar het andere adres. De bounces worden iedere 10 minuten gezocht (`CRON_AFLEVERING`, `src/google/aflevering.service.ts`) voor de mails van de laatste 3 dagen (in het geheugen, `verzonden.register.ts`). Daarvoor heeft het service account naast `gmail.send` ook de scope `gmail.readonly` nodig; zonder die scope wordt de controle met een waarschuwing uitgeschakeld. Ongeldige adressen, geweigerde adressen en niet afgeleverde mail staan als waarschuwing in de log.
- **MQTT:** zonder `MQTT_BROKER_URL` start de service zonder MQTT (geen welkomstmails, geen heartbeat). Standaard topic `gezc/helios` (`MQTT_TOPIC`); alleen de wijzigingen van `ref_leden` worden gebruikt, voor de welkomstmail.
- **Heartbeat:** na het opstarten, iedere minuut (cron, op seconde 0, alle applicaties tegelijk) en bij iedere ERROR in de log stuurt de service een heartbeat op `gezc/heartbeat/<applicatie>/<INSTANCE>`, retained (`{NAAM: '<applicatie>/<INSTANCE>', STATUS_GOED, TIJD, DETAILS: {UPTIME, VERSIE, LAATSTE_FOUT_TIJD, LAATSTE_FOUT}}`), zie `heartbeat.service.ts`, `heartbeat.bericht.ts` en `heartbeat.transport.ts` in de `mqtt` map. Bij netjes afsluiten volgt `Applicatie gestopt`; bij een onverwachte verbreking verstuurt de broker de Last Will (`STATUS_GOED: false`). Fouten worden een seconde gebufferd; meer dan 5 per seconde geeft `Heel veel fouten`. Helios.js toont de status via `SysteemStatus/GetSystemStatus` (handleiding 7.6). Een verbroken MQTT verbinding wordt iedere 5 seconden opnieuw opgezet. Geef iedere installatie een eigen `INSTANCE`.
- **Health:** `GET /Health` op `PORT` (standaard 3000, `0` = uit) geeft het laatste heartbeat bericht: HTTP 200 als `STATUS_GOED`, anders 503, ook zonder MQTT (zie `health.server.ts` in de `mqtt` map en handleiding 7.8). De Docker image gebruikt het als `HEALTHCHECK`.

## Cron jobs met de hand starten

```bash
docker exec helios2email cron list                               # alle jobs
docker exec helios2email cron run dagrapport --datum 2026-06-17
```

Lokaal, terwijl de applicatie draait: `npm run cron -- list`. De job werkt alsof het `--datum` is, standaard vandaag. Het gaat via een Unix socket in de container, zonder poort (`src/cron`). Een nieuwe job: gebruik `@Cronjob` in plaats van `@Cron` en zet hem in de handleiding (4.7).
