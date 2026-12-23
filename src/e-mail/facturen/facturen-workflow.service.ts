import { Injectable, Logger } from '@nestjs/common';
import { GoogleService } from '../../google/google.service';
import { AuditService } from '../../helios/services/audit.service';
import { LedenService } from '../../helios/services/leden.service';
import { LoginService } from '../../helios/services/login.service';
import { toDutchLongDate, toYmd } from '../../common/date.util';
import { facturenUitAudit } from './facturen-audit';
import { FacturenMailBuilder, FactuurRegel } from './facturen-mail.builder';

/**
 * Service voor de facturen workflow, die op basis van de audit trail van de oper_transacties
 * tabel een rapport stuurt naar de penningmeester met alle transacties die een externe
 * referentie (EXT_REF) hebben, één regel per EXT_REF met het totale BEDRAG.
 */
@Injectable()
export class FacturenWorkflowService {
  private readonly logger = new Logger(FacturenWorkflowService.name);

  /**
   * Initialiseert de FacturenWorkflowService met alle vereiste dependencies.
   */
  constructor(
    private readonly loginService: LoginService,
    private readonly auditService: AuditService,
    private readonly ledenService: LedenService,
    private readonly googleService: GoogleService,
    private readonly mailBuilder: FacturenMailBuilder
  ) {}

  /**
   * Voert de volledige workflow uit. Haalt de audit trail van de transacties van vandaag op,
   * telt het BEDRAG per nieuw gezette EXT_REF bij elkaar op (facturenUitAudit) en
   * stuurt het resultaat naar de penningmeester.
   */
  async run(baseDate = new Date()): Promise<void> {
    const datum = toYmd(baseDate);
    this.logger.log(`Start facturen workflow, datum ${datum}`);

    // Inloggen bij Helios om data op te kunnen halen
    await this.loginService.login();

    // Audit trail van de transacties van vandaag ophalen
    const auditRecords = await this.auditService.getTransactieAudit(datum);
    if (auditRecords.length === 0) {
      this.logger.log('Geen audit records voor oper_transacties vandaag, geen facturen mail nodig');
      return;
    }

    // Eén regel per factuur: alle transacties waarbij vandaag hetzelfde factuurnummer (EXT_REF) gezet is
    const facturen = facturenUitAudit(auditRecords);
    if (facturen.length === 0) {
      this.logger.log('Geen transacties met een nieuw factuurnummer, geen facturen mail nodig');
      return;
    }

    // De audit bevat alleen LID_ID, de naam komt uit de ledenlijst
    const leden = await this.ledenService.getLedenByIds([...new Set(facturen.map((factuur) => factuur.lidId))]);
    const namen = new Map(leden.map((lid) => [lid.ID, lid.NAAM]));
    const regels: FactuurRegel[] = facturen.map((factuur) => ({
      naam: namen.get(factuur.lidId) ?? `lid ${factuur.lidId}`,
      vliegdag: factuur.vliegdag,
      extRef: factuur.factuurnummer,
      bedrag: factuur.bedrag
    }));

    // Datum in Nederlandse weergave (lange vorm met dag van de week)
    const datumString = toDutchLongDate(baseDate);

    // Bouw de inhoud van de e-mail met de factuurregels in een tabel
    const html = this.mailBuilder.buildHtml({ datumString, regels });

    // Bepaal het e-mailadres van de penningmeester (ontvanger) en de DDWV beheerder (afzender)
    const ontvanger = process.env.PENNINGMEESTER_EMAIL || 'penningmeester@gezc.org';
    const afzender = process.env.DDWV_EMAIL || 'ddwv@gezc.org';

    // Verstuur de mail via de Google api
    await this.googleService.sendHtmlEmail({
      from: afzender,
      to: ontvanger,
      subject: `Facturen ${datumString}`,
      html
    });

    this.logger.log(`Facturen mail verstuurd naar ${ontvanger} vanaf ${afzender}, ${regels.length} regel(s)`);
  }
}
