import { Injectable, Logger } from '@nestjs/common';
import { toDutchLongDate, toYmd, ymdToDutchDisplay } from '../../common/date.util';
import { buildEmailErrorHtml } from '../../common/error-mail.builder';
import { nl2br } from '../../common/html.util';
import { GoogleService } from '../../google/google.service';
import { lidEmail } from '../../helios/lid-email';
import { AuditService } from '../../helios/services/audit.service';
import { LedenService } from '../../helios/services/leden.service';
import { LoginService } from '../../helios/services/login.service';
import { facturenUitAudit } from '../facturen/facturen-audit';
import { FactuurLidMailBuilder } from './factuur-lid-mail.builder';

/**
 * Stuurt ieder lid een bericht dat zijn DDWV factuur is aangemaakt en verstuurd, met een link naar de factuur.
 * e-Boekhouden mailt de factuur zelf, maar die mail komt niet altijd aan. Tijdelijk: FACTUUR_BERICHT_LID=false zet het uit.
 */
@Injectable()
export class FactuurLidWorkflowService {
  private readonly logger = new Logger(FactuurLidWorkflowService.name);

  constructor(
    private readonly loginService: LoginService,
    private readonly auditService: AuditService,
    private readonly ledenService: LedenService,
    private readonly googleService: GoogleService,
    private readonly mailBuilder: FactuurLidMailBuilder
  ) {}

  /** Verstuurt de berichten voor de facturen van de dag vóór baseDate, één bericht per factuur. */
  async run(baseDate = new Date()): Promise<void> {
    if (process.env.FACTUUR_BERICHT_LID === 'false') {
      this.logger.log('Factuurbericht aan leden staat uit (FACTUUR_BERICHT_LID=false)');
      return;
    }

    const gisteren = new Date(baseDate);
    gisteren.setDate(gisteren.getDate() - 1);
    this.logger.log(`Start factuur-lid workflow, facturen van ${toYmd(gisteren)}`);

    await this.loginService.login();

    // helios-sync zet het factuurnummer en de link samen. Zonder link is het nummer met de hand ingevuld (dan heeft
    // e-Boekhouden niets verstuurd), of gaf e-Boekhouden geen bruikbare link (helios-sync logt dat)
    const alle = facturenUitAudit(await this.auditService.getTransactieAudit(toYmd(gisteren)));
    const facturen = alle.filter((factuur) => factuur.factuurUrl);
    if (facturen.length < alle.length) {
      this.logger.warn(`${alle.length - facturen.length} factuur/facturen zonder link (BETAAL_URL), geen bericht aan het lid`);
    }
    if (facturen.length === 0) {
      this.logger.log('Geen DDWV facturen, geen berichten aan leden nodig');
      return;
    }

    const leden = new Map((await this.ledenService.getLedenByIds([...new Set(facturen.map((f) => f.lidId))])).map((lid) => [lid.ID, lid]));
    const verstuurdOp = toDutchLongDate(gisteren);
    const mislukt: string[] = [];

    for (const factuur of facturen) {
      const lid = leden.get(factuur.lidId);
      const ontvanger = lid && lidEmail(lid);   // voorkeursadres (EMAIL of GMAIL), zie lid-email.ts
      if (!lid || !ontvanger) {
        const reden = lid ? 'geen (geldig) e-mailadres' : 'lid niet gevonden';
        this.logger.warn(`Factuur ${factuur.factuurnummer}: ${lid?.NAAM ?? `lid ${factuur.lidId}`}, ${reden}`);
        mislukt.push(`${factuur.factuurnummer}, ${lid?.NAAM ?? `lid ${factuur.lidId}`}: ${reden}`);
        continue;
      }

      try {
        await this.googleService.sendHtmlEmail({
          from: process.env.DDWV_EMAIL || 'ddwv@gezc.org',
          to: ontvanger.adres,
          leden: [ontvanger],
          subject: `Factuur ${factuur.factuurnummer} DDWV vliegdag ${factuur.vliegdag ? ymdToDutchDisplay(factuur.vliegdag) : ''}`.trim(),
          html: this.mailBuilder.buildHtml({ voornaam: lid.VOORNAAM || lid.NAAM || 'lid', verstuurdOp, factuur })
        });
        this.logger.log(`Factuurbericht ${factuur.factuurnummer} verstuurd naar ${ontvanger.adres}`);
      } catch (error) {
        const reden = (error as Error)?.message ?? String(error);
        this.logger.error(`Factuurbericht ${factuur.factuurnummer} aan ${ontvanger.adres} niet verstuurd: ${reden}`);
        mislukt.push(`${factuur.factuurnummer}, ${lid.NAAM} <${ontvanger.adres}>: ${reden}`);
      }
    }

    if (mislukt.length > 0) {
      await this.stuurFoutmail(mislukt);
    }
  }

  /** Eén foutmail met alle leden die geen bericht kregen. Mislukt die ook, dan alleen loggen. */
  private async stuurFoutmail(mislukt: string[]): Promise<void> {
    const onderwerp = 'helios2email: factuurbericht aan lid niet verstuurd';
    try {
      await this.googleService.sendHtmlEmail({
        to: process.env.ICT_EMAIL || 'ict@gezc.org',
        subject: onderwerp,
        html: buildEmailErrorHtml(onderwerp, nl2br(mislukt.map((regel) => `- ${regel}`).join('\n')))
      });
    } catch (error) {
      this.logger.error(`Foutmail niet verstuurd: ${(error as Error)?.message ?? error}`);
    }
  }
}
