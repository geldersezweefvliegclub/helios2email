import { Injectable, Logger } from '@nestjs/common';
import { GoogleService } from '../../google/google.service';
import { AuditService, TransactieAuditRecord } from '../../helios/services/audit.service';
import { LoginService } from '../../helios/services/login.service';
import { toDutchLongDate, toYmd } from '../../common/date.util';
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
    private readonly googleService: GoogleService,
    private readonly mailBuilder: FacturenMailBuilder
  ) {}

  /**
   * Voert de volledige workflow uit. Haalt de audit trail van de transacties van vandaag op,
   * selecteert de transacties met een EXT_REF, telt het BEDRAG per EXT_REF bij elkaar op en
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

    // Een transactie is kandidaat voor de rapportage als het DATA veld een EXT_REF bevat
    const factuurTransacties = auditRecords.filter((record) => !!record.DATA?.EXT_REF);
    if (factuurTransacties.length === 0) {
      this.logger.log('Geen transacties met EXT_REF gevonden, geen facturen mail nodig');
      return;
    }

    // Er kunnen meerdere records met dezelfde EXT_REF bestaan. We nemen per EXT_REF één
    // rapportregel op, met het BEDRAG van alle records met diezelfde EXT_REF bij elkaar opgeteld.
    const regels = this.buildRegels(factuurTransacties);
    if (regels.length === 0) {
      this.logger.log('Geen facturatie regels gevonden, geen facturen mail nodig');
      return;
    }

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

  /**
   * Groepeert de kandidaat transacties op EXT_REF (uit het RESULTAAT veld) en telt het
   * BEDRAG van alle records met diezelfde EXT_REF bij elkaar op. NAAM en VLIEGDAG worden
   * overgenomen van het eerste record met die EXT_REF.
   */
  private buildRegels(kandidaten: TransactieAuditRecord[]): FactuurRegel[] {
    const regelPerExtRef = new Map<string, FactuurRegel>();

    for (const record of kandidaten) {
      const resultaat = record.RESULTAAT;
      const extRef = resultaat?.EXT_REF;
      if (!extRef) {
        continue;
      }

      const bedrag = Number(resultaat?.BEDRAG ?? 0);
      const bestaandeRegel = regelPerExtRef.get(extRef);
      if (bestaandeRegel) {
        bestaandeRegel.bedrag += bedrag;
      } else {
        regelPerExtRef.set(extRef, {
          naam: resultaat?.NAAM ?? '',
          vliegdag: resultaat?.VLIEGDAG ?? '',
          extRef,
          bedrag
        });
      }
    }

    return [...regelPerExtRef.values()];
  }
}
