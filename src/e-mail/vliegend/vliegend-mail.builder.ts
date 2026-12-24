import { Injectable } from '@nestjs/common';
import { escapeHtml, loadTemplate, nl2br, renderTemplate } from '../../common/html.util';

/**
 * Bouwer voor vliegend e-mails, die HTML genereert voor de rapportage richting de commissaris vliegend.
 */
@Injectable()
export class VliegendMailBuilder {
  /**
   * Bouwt de HTML voor de vliegend mail met de datum van het dagrapport en de inhoud van het
   * VLIEGENDMATERIEEL veld. De vliegend materieel tekst is platte tekst en wordt
   * ge-escaped, met <br /> voor nieuwe regels.
   */
  buildHtml(input: { datumString: string; vliegendMaterieel: string }): string {
    // Vervang placeholders door echte waarden
    const inhoud = {
      DATUM_STRING: escapeHtml(input.datumString),
      VLIEGEND_MATERIEEL: nl2br(input.vliegendMaterieel)
    };
    return renderTemplate(loadTemplate('vliegend.html'), inhoud);
  }
}
