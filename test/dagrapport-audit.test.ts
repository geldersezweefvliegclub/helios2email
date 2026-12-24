// De vier berichten die naar de audit van de dagrapporten kijken, met de audit zoals Helios.js die vastlegt:
// de naam van de service als tabel, DATUM als ISO tijdstip en platte tekst met nieuwe regels
import { test, beforeEach } from 'node:test';
import * as assert from 'node:assert/strict';
import { Logger } from '@nestjs/common';
import { AuditService } from '../src/helios/services/audit.service';
import { DagRapportMailBuilder } from '../src/e-mail/dagrapport/dagrapport-mail-builder.service';
import { DagrapportWorkflowService } from '../src/e-mail/dagrapport/dagrapport-workflow.service';
import { RollendMailBuilder } from '../src/e-mail/rollend/rollend-mail.builder';
import { RollendWorkflowService } from '../src/e-mail/rollend/rollend-workflow.service';
import { VeiligheidMailBuilder } from '../src/e-mail/veiligheidsmanager/veiligheid-mail.builder';
import { VeiligheidWorkflowService } from '../src/e-mail/veiligheidsmanager/veiligheid-workflow.service';
import { VliegendMailBuilder } from '../src/e-mail/vliegend/vliegend-mail.builder';
import { VliegendWorkflowService } from '../src/e-mail/vliegend/vliegend-workflow.service';

Logger.overrideLogger(false);

const TEKST = 'De lier <defect> startte vandaag niet\nMorgen & overmorgen kijken';
const HTML = 'De lier &lt;defect&gt; startte vandaag niet<br />Morgen &amp; overmorgen kijken';
const AVOND = new Date(2027, 5, 18, 23, 0);

let audit: any[] = [];
let mails: any[] = [];
let datums: string[] = [];
let rapporten: any[] = [];
let auditService: AuditService;
const login = { login: async () => undefined } as any;
const google = { sendHtmlEmail: async (mail: any) => { mails.push(mail); } } as any;

const rapport = (velden: object = {}) => ({ ID: 1, DATUM: '2027-06-14T00:00:00.000Z', ROLLENDMATERIEEL: null, VLIEGENDMATERIEEL: null, INCIDENTEN: null, ...velden });
const toevoegen = (na: object) => ({ VOOR: null, DATA: JSON.stringify(na), RESULTAAT: JSON.stringify(rapport(na)) });
const aanpassen = (voor: object, na: object) => ({ VOOR: JSON.stringify(rapport(voor)), DATA: JSON.stringify(na), RESULTAAT: JSON.stringify(rapport({ ...voor, ...na })) });

beforeEach(() => {
  audit = []; mails = []; datums = [];
  rapporten = [{ LAATSTE_AANPASSING: '2027-06-18T19:30:00.000Z', INGEVOERD: 'Jan', VELD_OMS: 'Terlet', VERSLAG: TEKST }];
  auditService = new AuditService({ get: async (_pad: string, params: any) =>
    ({ dataset: params.TABEL === 'DagRapportenService' && params.DATUM === '2027-06-18' ? audit : [] }) } as any);
});

const berichten: [string, string, () => { run(datum: Date): Promise<void> }][] = [
  ['rollend', 'ROLLENDMATERIEEL', () => new RollendWorkflowService(login, auditService, google, new RollendMailBuilder())],
  ['vliegend', 'VLIEGENDMATERIEEL', () => new VliegendWorkflowService(login, auditService, google, new VliegendMailBuilder())],
  ['veiligheid', 'INCIDENTEN', () => new VeiligheidWorkflowService(login, auditService, google, new VeiligheidMailBuilder())],
];
for (const [naam, veld, maak] of berichten) {
  test(`${naam}: nieuwe tekst wordt gemaild, met de vliegdag, ge-escaped en met regeleinden`, async () => {
    audit = [aanpassen({ [veld]: 'oud' }, { [veld]: TEKST }), toevoegen({ [veld]: 'een oudere versie van precies deze tekst' })];
    await maak().run(AVOND);
    assert.deepEqual(mails.map((m) => m.subject), [`Rapportage ${naam} 14-06-2027`]);   // nieuwste versie, één keer
    assert.ok(mails[0].html.includes(HTML));
  });

  test(`${naam}: geen mail als de tekst niet veranderd, te kort of verwijderd is`, async () => {
    audit = [aanpassen({ [veld]: TEKST }, { VERSLAG: 'x' }), toevoegen({ [veld]: 'geen bijzonderheden' }), { VOOR: JSON.stringify(rapport()), DATA: null, RESULTAAT: null }];
    await maak().run(AVOND);
    assert.equal(mails.length, 0);
  });
}

const dagrapport = () => new DagrapportWorkflowService(
  login,
  { getInstructeurs: async () => [{ ID: 1, NAAM: 'Anna', EMAIL: 'anna@example.org', EMAIL_DAGINFO: true }], getBeheerders: async () => [] } as any,
  auditService,
  { getDaginfo: async (datum: string) => { datums.push(datum); return { dataset: [] }; } } as any,
  { getDagrapporten: async (datum: string) => { datums.push(datum); return { dataset: rapporten }; } } as any,
  google,
  new DagRapportMailBuilder()
);

test('dagrapport: één mail per vliegdag, tijdstip in Nederlandse tijd', async () => {
  audit = [aanpassen({}, { VERSLAG: 'b' }), toevoegen({ VERSLAG: 'a' })];
  await dagrapport().run(AVOND);
  assert.deepEqual(datums, ['2027-06-14', '2027-06-14']);
  assert.deepEqual(mails.map((m) => [m.bcc, m.subject]), [[['anna@example.org'], 'Dagrapport van 14-06-2027']]);
  assert.match(mails[0].html, /Op 18-06-2027 om 21:30 schreef Jan/);
  assert.ok(mails[0].html.includes(HTML));
});

test('dagrapport: geen mail als het rapport intussen verwijderd is', async () => {
  audit = [aanpassen({}, { VERWIJDERD: true })];
  rapporten = [];
  await dagrapport().run(AVOND);
  assert.equal(mails.length, 0);
});
