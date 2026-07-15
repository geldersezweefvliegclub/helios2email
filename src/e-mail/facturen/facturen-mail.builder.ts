import { Injectable } from '@nestjs/common';
import { escapeHtml, loadTemplate, renderTemplate } from '../../common/html.util';
import { ymdToDutchDisplay } from '../../common/date.util';

/**
 * Eén regel in het facturen rapport: één vlucht/transactie met een externe referentie,
 * met het BEDRAG van alle transacties met diezelfde EXT_REF bij elkaar opgeteld.
 */
export interface FactuurRegel {
  naam: string;
  vliegdag: string;
  extRef: string;
  bedrag: number;
}

/**
 * Bouwer voor facturen e-mails, die HTML genereert met een tabel van alle transacties
 * met een externe referentie (EXT_REF), voor de penningmeester.
 */
@Injectable()
export class FacturenMailBuilder {
  /**
   * Bouwt de HTML voor de facturen mail met de datum en een tabel van factuurregels.
   */
  buildHtml(input: { datumString: string; regels: FactuurRegel[] }): string {
    const inhoud = {
      DATUM_STRING: escapeHtml(input.datumString),
      AANTAL: String(input.regels.length),
      FACTUUR_REGELS: this.buildRows(input.regels),
      STYLE: this.tableStyle()
    };
    return renderTemplate(loadTemplate('facturen.html'), inhoud);
  }

  /**
   * Genereert HTML rijen voor elke factuurregel in de tabel.
   */
  private buildRows(regels: FactuurRegel[]): string {
    return regels
      .map((regel) => `
        <tr>
          <td {STYLE}>${escapeHtml(regel.naam)}</td>
          <td {STYLE}>${escapeHtml(regel.vliegdag ? ymdToDutchDisplay(regel.vliegdag) : '')}</td>
          <td {STYLE}>${escapeHtml(regel.extRef)}</td>
          <td {STYLE}>${escapeHtml(this.formatBedrag(regel.bedrag))}</td>
        </tr>`)
      .join('\n');
  }

  /**
   * Formatteert een bedrag als Nederlandse valuta notatie (bijv. "€ 12,50").
   */
  private formatBedrag(bedrag: number): string {
    return `€ ${bedrag.toFixed(2).replace('.', ',')}`;
  }

  /**
   * Geeft de CSS stijl voor tabel cellen terug.
   */
  private tableStyle(): string {
    return 'style="border:1px solid #333; padding:6px 8px;"';
  }
}
