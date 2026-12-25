# helios2email

NestJS achtergronddienst die op vaste tijden e-mail en SMS verstuurt op basis van de gegevens in Helios.js:
dagrapport, logboek, medical en bevoegdheid, herinneringen voor diensten, financiële overzichten, welkomstmail en
overzichten voor DTO en DBO. De volledige beschrijving van ieder bericht, de configuratie en de benodigde rechten
staat in de Helios.js handleiding, hoofdstuk 43 tot en met 49 (`handleiding/430-email.html`).

## Projectstructuur

- `src/e-mail/<bericht>`: per e-mail een scheduler (cron), workflow service, mail builder en module.
- `src/sms`: MessageBird en de SMS herinnering voor diensten.
- `src/helios`: toegang tot de Helios.js API (login, services per tabel) en MQTT (welkomstmail, heartbeat).
- `src/google`: e-mail versturen via de Gmail API (domain-wide delegation).
- `src/common`: HTML hulpfuncties en de foutmail.
- `templates`: HTML templates en het logo.

## Inloggen bij Helios.js

helios2email logt bij Helios.js in met een privésleutel, niet met een wachtwoord: het ondertekent een verklaring van een minuut
en krijgt daarvoor een access token van 15 minuten (`Login/Systeem`). Iedere 10 minuten wordt opnieuw ingelogd. Krijgt een
aanroep toch een 401, dan wordt opnieuw ingelogd en de aanroep één keer herhaald. Een zo opgeloste 401
geeft geen foutmail naar `ICT_EMAIL`, een mislukte login wel.

De sleutel maak je op de server van Helios.js (handleiding 10.0): `docker exec helios sleutel maak <inlognaam> >
helios-sleutel.pem`. Zet de plek van het bestand in `HELIOS_SLEUTEL_PATH`; het hoort niet in git.

## Installatie

1. Kopieer `.env.example` naar `.env` en vul de waarden in.
2. Vul in `.env` de url en het account van Helios.js in: `HELIOS_URL`, `HELIOS_USERNAME` en `HELIOS_SLEUTEL_PATH`.
3. Zet de JSON sleutel van het Google service account op de plek van `GOOGLE_CREDENTIALS_PATH`.
4. Installeer de dependencies:

```bash
npm install
```

## Lokaal starten

```bash
npm run start:dev
```

## Build

```bash
npm run build
npm start
```

## Test

```bash
npm test
```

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
