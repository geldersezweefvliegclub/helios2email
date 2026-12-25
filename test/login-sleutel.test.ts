// Inloggen bij een nep Helios.js met de sleutel van de koppeling (Login/Systeem), en opnieuw inloggen na een 401
import { test, before, after, beforeEach } from 'node:test';
import * as assert from 'node:assert/strict';
import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { Logger } from '@nestjs/common';
import { APIService } from '../src/helios/services/api.service';
import { LoginService } from '../src/helios/services/login.service';
import { GoogleService } from '../src/google/google.service';
import { maakTestSleutel } from './nep-sleutel';

Logger.overrideLogger(false);

const sleutel = maakTestSleutel();
let logins = 0;
let geldigToken = '';
let foutmails: { html: string }[] = [];
let server: Server;
let api: APIService;
let login: LoginService;

before(async () => {
  server = createServer(async (req, res) => {
    let body = '';
    for await (const deel of req) body += deel;
    const auth = req.headers.authorization;
    if (req.method === 'POST' && req.url === '/api/Login/Systeem') {
      if (auth || !sleutel.geldig(body)) { res.statusCode = 401; return void res.end(); }
      geldigToken = `access-${++logins}`;
      return void res.end(JSON.stringify({ Authentication: { AccessToken: geldigToken, ExpiresInMs: 900000 } }));
    }
    if (auth !== `Bearer ${geldigToken}`) { res.statusCode = 401; return void res.end(); }
    res.end(JSON.stringify({ dataset: [{ ID: 1 }] }));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  process.env.HELIOS_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  process.env.HELIOS_USERNAME = 'koppeling';
});

after(async () => {
  await new Promise<void>((r) => server.close(() => r()));
  sleutel.opruimen();
});

beforeEach(() => {
  process.env.HELIOS_SLEUTEL_PATH = sleutel.pad;
  logins = 0;
  foutmails = [];
  api = new APIService({ sendHtmlEmail: async (mail: { html: string }) => { foutmails.push(mail); } } as unknown as GoogleService);
  login = new LoginService(api);
});

const haalLeden = () => api.get<{ dataset: unknown[] }>('Leden/GetObjects');

test('inloggen met een verklaring; een bestaande sessie wordt hergebruikt', async () => {
  await login.login();
  await login.login();
  assert.equal((await haalLeden()).dataset.length, 1);
  assert.equal(logins, 1);
});

test('401 → opnieuw inloggen → request opnieuw versturen, zonder foutmail', async () => {
  await login.login();
  geldigToken = 'verlopen';
  await Promise.all([haalLeden(), haalLeden()]);
  assert.equal(logins, 2);
  assert.equal(foutmails.length, 0);
});

test('vernieuwSessie haalt een nieuw access token op', async () => {
  assert.equal(await login.vernieuwSessie(), true);
  assert.equal(await login.vernieuwSessie(), true);
  assert.equal(logins, 2);
});

test('onbekende sleutel of ontbrekend bestand: fout, geen sessie en geen verklaring in de foutmail', async () => {
  process.env.HELIOS_SLEUTEL_PATH = sleutel.anderPad;
  await assert.rejects(login.login());
  assert.equal(foutmails.length, 1);
  assert.doesNotMatch(foutmails[0].html, /Verklaring|eyJ/);
  process.env.HELIOS_SLEUTEL_PATH = '/bestaat/niet.pem';
  await assert.rejects(login.login(), /ENOENT/);
  assert.equal(login.isIngelogd(), false);
});
