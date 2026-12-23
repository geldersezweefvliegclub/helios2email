// Het factuurbericht aan leden en de facturen mail aan de penningmeester, uit de audit zoals Helios.js die vastlegt:
// VOOR en RESULTAAT zijn het kale record (LID_ID zonder naam, VLIEGDAG als ISO tijdstip, BEDRAG als tekst)
import { test, beforeEach } from 'node:test';
import * as assert from 'node:assert/strict';
import { Logger } from '@nestjs/common';
import { AuditService } from '../src/helios/services/audit.service';
import { FacturenMailBuilder } from '../src/e-mail/facturen/facturen-mail.builder';
import { FacturenWorkflowService } from '../src/e-mail/facturen/facturen-workflow.service';
import { FactuurLidMailBuilder } from '../src/e-mail/factuur_lid/factuur-lid-mail.builder';
import { FactuurLidWorkflowService } from '../src/e-mail/factuur_lid/factuur-lid-workflow.service';

Logger.overrideLogger(false);

const URL = 'https://e-boekhouden.example/f/1?a=1&b=2';
let audit: any[] = [];
let verzoeken: any[] = [];
let mails: any[] = [];
let weiger = '';
let lidWorkflow: FactuurLidWorkflowService;
let penningmeester: FacturenWorkflowService;

// audit record van een PUT Transacties/SaveObject
const wijziging = (ID: number, LID_ID: number, data: object, voor: object = {}, extra: object = {}) => {
  const record = { ID, LID_ID, VLIEGDAG: '2027-06-14T00:00:00.000Z', BEDRAG: '20', EXT_REF: null, BETAAL_URL: null, ...extra, ...voor };
  return { VOOR: JSON.stringify(record), DATA: JSON.stringify(data), RESULTAAT: JSON.stringify({ ...record, ...data }) };
};
const factuur = (ID: number, LID_ID: number, EXT_REF = 'F1', extra: object = {}) => wijziging(ID, LID_ID, { EXT_REF, BETAAL_URL: URL }, {}, extra);

beforeEach(() => {
  audit = []; verzoeken = []; mails = []; weiger = '';
  delete process.env.FACTUUR_BERICHT_LID;
  const leden = [
    { ID: 10, VOORNAAM: 'Jan', NAAM: 'Jan <Jansen>', EMAIL: 'jan@example.org' },
    { ID: 11, VOORNAAM: 'Anna', NAAM: 'Anna', EMAIL: 'anna@example.org' },
    { ID: 12, NAAM: 'Zonder Mail', EMAIL: '' },
  ];
  const auditService = new AuditService({ get: async (_pad: string, params: any) => {
    verzoeken.push(params);
    return { dataset: params.TABEL === 'TransactiesService' ? audit : [] };   // exacte vergelijking, zoals Helios.js
  } } as any);
  const login = { login: async () => undefined } as any;
  const ledenService = { getLedenByIds: async (ids: number[]) => leden.filter((lid) => ids.includes(lid.ID)) } as any;
  const google = { sendHtmlEmail: async (mail: any) => {
    if (mail.to === weiger) throw new Error('Gmail weg');
    mails.push(mail);
  } } as any;
  lidWorkflow = new FactuurLidWorkflowService(login, auditService, ledenService, google, new FactuurLidMailBuilder());
  penningmeester = new FacturenWorkflowService(login, auditService, ledenService, google, new FacturenMailBuilder());
});

const OCHTEND = new Date(2027, 5, 19, 9, 0);   // zaterdag

test('één bericht per factuur van gisteren, met link, vliegdag en totaalbedrag', async () => {
  audit = [factuur(1, 10), factuur(2, 10, 'F1', { BEDRAG: '1.5' }), factuur(3, 11, 'F2')];
  await lidWorkflow.run(OCHTEND);
  assert.equal(verzoeken[0].DATUM, '2027-06-18');
  assert.deepEqual(mails.map((m) => [m.from, m.to, m.subject]), [
    ['ddwv@gezc.org', 'jan@example.org', 'Factuur F1 DDWV vliegdag 14-06-2027'],
    ['ddwv@gezc.org', 'anna@example.org', 'Factuur F2 DDWV vliegdag 14-06-2027'],
  ]);
  assert.match(mails[0].html, /Beste Jan,/);
  assert.match(mails[0].html, /€ 21,50/);
  assert.match(mails[0].html, /vrijdag 18-06-2027/);
  assert.ok(mails[0].html.includes('href="https://e-boekhouden.example/f/1?a=1&amp;b=2"'));
  assert.doesNotMatch(mails[0].html, /\{[A-Z_]+\}/);
  assert.deepEqual(mails[0].leden.map((l: any) => l.adres), ['jan@example.org']);   // voor de bounce controle
});

test('geen bericht bij een latere wijziging, een dubbele opslag of een met de hand ingevuld nummer zonder link', async () => {
  audit = [
    wijziging(1, 10, { OMSCHRIJVING: 'x', EXT_REF: 'F1' }, { EXT_REF: 'F1', BETAAL_URL: URL }),
    wijziging(2, 10, { EXT_REF: 'contant' }),
    wijziging(3, 11, { BETWIST: true }),
  ];
  await lidWorkflow.run(OCHTEND);
  assert.equal(mails.length, 0);
});

test('FACTUUR_BERICHT_LID=false: niets versturen, ook niets opvragen', async () => {
  process.env.FACTUUR_BERICHT_LID = 'false';
  audit = [factuur(1, 10)];
  await lidWorkflow.run(OCHTEND);
  assert.equal(mails.length + verzoeken.length, 0);
});

test('een mislukte mail of een lid zonder adres stopt de rest niet: één foutmail', async () => {
  audit = [factuur(1, 10, 'F1'), factuur(2, 12, 'F2'), factuur(3, 99, 'F3'), factuur(4, 11, 'F4')];
  weiger = 'jan@example.org';
  await lidWorkflow.run(OCHTEND);
  assert.deepEqual(mails.map((m) => m.to), ['anna@example.org', 'ict@gezc.org']);
  assert.match(mails[1].html, /F1, Jan &lt;Jansen&gt;.*Gmail weg/);
  assert.match(mails[1].html, /F2, Zonder Mail/);
  assert.match(mails[1].html, /F3, lid 99/);
});

test('penningmeester: facturen van vandaag, met naam uit de ledenlijst en vliegdag als datum', async () => {
  audit = [factuur(1, 10), factuur(2, 10, 'F1', { BEDRAG: '1.5' })];
  await penningmeester.run(new Date(2027, 5, 18, 23, 55));
  assert.equal(verzoeken[0].DATUM, '2027-06-18');
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'penningmeester@gezc.org');
  assert.match(mails[0].html, /Jan &lt;Jansen&gt;/);
  assert.match(mails[0].html, />14-06-2027</);
  assert.match(mails[0].html, /€ 21,50/);
});
