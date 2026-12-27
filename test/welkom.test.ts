// Test van de welkomstmail: wie krijgt hem, op welk adres, en met welk account
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { WelkomWorkflowService } from '../src/e-mail/welkom/welkom-workflow.service';
import { WelkomMailBuilder } from '../src/e-mail/welkom/welkom-mail.builder';

async function verstuur(event: Record<string, unknown>) {
  const mails: { to: string; html: string }[] = [];
  const google = { sendHtmlEmail: async (mail: { to: string; html: string }) => { mails.push(mail); } };
  await new WelkomWorkflowService(google as never, new WelkomMailBuilder()).onHeliosRefLeden(event as never);
  return mails;
}

const lid = { ID: 1, NAAM: 'Piet Puk', VOORNAAM: 'Piet', LIDTYPE_ID: 602, EMAIL: 'piet@example.org', GMAIL: 'piet.puk', GMAIL_VOORKEUR: true, GOOGLE_LICENTIE: true, INLOGNAAM: null };

test('nieuw lid met GMAIL: naar het eigen adres, met het Google account in de mail', async () => {
  const [mail, ...rest] = await verstuur({ type: 'toevoegen', voor: null, resultaat: lid });
  assert.equal(rest.length, 0);
  assert.equal(mail.to, 'piet@example.org');
  assert.match(mail.html, /piet\.puk@gezc\.org/);
  assert.doesNotMatch(mail.html, /\{[A-Z_]+\}/);
});

test('GMAIL later gevuld: wel een mail, behalve als het lid al een inlognaam had', async () => {
  const event = (voor: object) => ({ type: 'aanpassen', voor: { ...lid, GMAIL: null, ...voor }, resultaat: lid });
  assert.equal((await verstuur(event({}))).length, 1);
  assert.equal((await verstuur(event({ INLOGNAAM: 'piet' }))).length, 0);
  assert.equal((await verstuur(event({ GMAIL: 'piet' }))).length, 0);
});

test('geen mail: zonder GMAIL, zonder EMAIL of voor een lidtype dat niet kan inloggen', async () => {
  for (const anders of [{ GMAIL: null }, { EMAIL: null }, { LIDTYPE_ID: 611 }]) {
    assert.equal((await verstuur({ type: 'toevoegen', voor: null, resultaat: { ...lid, ...anders } })).length, 0, JSON.stringify(anders));
  }
});
