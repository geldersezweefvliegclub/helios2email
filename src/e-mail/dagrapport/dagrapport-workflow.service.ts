import { Injectable, Logger } from '@nestjs/common';
import { GoogleService } from '../../google/google.service';
import { AuditService } from '../../helios/services/audit.service';
import { DaginfoService } from '../../helios/services/daginfo.service';
import { DagrapportenService } from '../../helios/services/dagrapporten.service';
import { LedenService } from '../../helios/services/leden.service';
import { LidEmail, lidEmail } from '../../helios/lid-email';
import { LoginService } from '../../helios/services/login.service';
import { DagRapportMailBuilder } from './dagrapport-mail-builder.service';
import { toYmd, ymdToDutchDisplay } from '../../common/date.util';

/**
 * Service voor het dagrapport workflow, die e-mails verstuurt met dagrapport informatie naar abonnees.
 */
@Injectable()
export class DagrapportWorkflowService
{
  private readonly logger = new Logger(DagrapportWorkflowService.name);

  /**
   * Initialiseert de DagrapportWorkflowService met alle vereiste dependencies.
   */
  constructor(
    private readonly loginService: LoginService,
    private readonly ledenService: LedenService,
    private readonly auditService: AuditService,
    private readonly daginfoService: DaginfoService,
    private readonly dagrapportenService: DagrapportenService,
    private readonly googleService: GoogleService,
    private readonly mailBuilder: DagRapportMailBuilder
  ) {}

  /**
   * Voert de volledige workflow uit om dagrapport e-mails te versturen
   * Datum is vandaag
   */
  async run(forDate = new Date()): Promise<void> {
    const today = toYmd(forDate);
    this.logger.log(`Start daginfo workflow, datum ${today}`);

    await this.loginService.login();

    // Ophalen wie zich hebben geabonneerd op het dagrapport. Dit staat in het profiel
    const ontvangers = await this.getSubscribers();
    if (ontvangers.length === 0) {
      this.logger.warn('Niemand heeft zich aangemeld');
      return;
    }

    // Dagrapport kan later geschreven worden (dus niet op de vliegdag).
    // Via de audit log kunnen we zien welke dagrapporten geschreven zijn
    // Dat kunnen meerdere dagrapporten zijn, en bovendien van verschillende datatums.
    // We moeten dus per datum een mail sturen, en daarin alle dagrapporten van die datum opnemen.
    const auditRecords = await this.auditService.getDagrapportAudit(today);
    if (auditRecords.length === 0) {
      this.logger.log('Vandaag geen gewijzigde dagrapporten, niets te melden');
      return;
    }

    // Zoek uit om welke dagen het gaat. RESULTAAT is door de AuditService al geparseerd naar object.
    const dagen = new Set<string>();
    for (const record of auditRecords) {
      if (record.RESULTAAT?.DATUM) {
        dagen.add(record.RESULTAAT.DATUM);
      }
    }

    // Voor iedere dag een dagrapport
    for (const dag of dagen) {
      await this.sendDagMailForDate(dag, ontvangers);
    }
  }

  /**
   * Verzendt dagrapport e-mail voor een specifieke datum naar alle leden die zich aangemeld hebben.
   */
  private async sendDagMailForDate(dag: string, ontvangers: LidEmail[]): Promise<void> {
    const daginfoResponse = await this.daginfoService.getDaginfo(dag);
    const dagrapportResponse = await this.dagrapportenService.getDagrapporten(dag);

    const daginfo = daginfoResponse.dataset?.[0];
    const dagrapporten = dagrapportResponse.dataset ?? [];
    if (dagrapporten.length === 0) {   // vandaag verwijderd
      this.logger.log(`Geen dagrapporten (meer) voor ${dag}, geen mail`);
      return;
    }
    const html = this.mailBuilder.buildCompleteMail({ dag, daginfo, dagrapporten });

    const subject = `Dagrapport van ${ymdToDutchDisplay(dag)}`;

    const alwaysTo = (process.env.DAGINFO_ALWAYS_TO ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    // Zorg dat e-mail niet meerdere keren verstuurd wordt naar dezelfde ontvanger
    // Optineel kan e-mail ook verstuurd worden naar AlwaysTo
    const addressees = [...new Map(
      [...ontvangers.map((lid) => lid.adres), ...alwaysTo].map((adres) => [adres.toLowerCase(), adres])
    ).values()];

    // Verstuur de mail via de Google api. De leden worden meegegeven zodat een mail die niet afgeleverd kan worden
    // naar hun andere adres gaat
    await this.googleService.sendHtmlEmail({
      bcc: addressees,
      subject,
      html,
      leden: ontvangers
    });
    this.logger.log(`Dagrapport mail verstuurd naar ${addressees}, datum ${dag}`);

  }

  /**
   * Haalt alle abonnees op die dagrapport e-mails willen ontvangen (instructeurs en beheerders).
   */
  private async getSubscribers(): Promise<LidEmail[]> {
    const [instructeurs, beheerders] = await Promise.all([
      this.ledenService.getInstructeurs(),
      this.ledenService.getBeheerders()
    ]);

    // per lid het voorkeursadres (EMAIL of GMAIL), leden zonder geldig adres vallen af
    const ontvangers = [...instructeurs, ...beheerders]
      .filter((lid) => lid.EMAIL_DAGINFO === true)
      .map((lid) => lidEmail(lid))
      .filter((ontvanger): ontvanger is LidEmail => !!ontvanger);
    return this.uniqueByEmail(ontvangers);
  }

  /**
   * Verwijdert duplicate records op basis van e-mailadres, waarbij het eerste record per e-mail behouden blijft.
   */
  private uniqueByEmail(records: LidEmail[]): LidEmail[] {
    const map = new Map<string, LidEmail>();
    for (const record of records) {
      const email = record.adres.toLowerCase();
      if (map.has(email)) {
        continue;
      }
      map.set(email, record);
    }
    return [...map.values()];
  }
}
