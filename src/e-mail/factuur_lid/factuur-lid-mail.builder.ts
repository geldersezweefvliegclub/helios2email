import { Injectable } from '@nestjs/common';
import { ymdToDutchDisplay } from '../../common/date.util';
import { escapeHtml, loadTemplate, renderTemplate } from '../../common/html.util';
import { DdwvFactuur, formatBedrag } from '../facturen/facturen-audit';

/**
 * Bouwer voor het bericht aan een lid dat zijn DDWV factuur is aangemaakt en verstuurd, met een link naar de factuur.
 */
@Injectable()
export class FactuurLidMailBuilder {
  buildHtml(input: { voornaam: string; verstuurdOp: string; factuur: DdwvFactuur }): string {
    const { voornaam, verstuurdOp, factuur } = input;
    return renderTemplate(loadTemplate('factuur-lid.html'), {
      VOORNAAM: escapeHtml(voornaam),
      VLIEGDAG: escapeHtml(factuur.vliegdag ? ymdToDutchDisplay(factuur.vliegdag) : ''),
      FACTUURNUMMER: escapeHtml(factuur.factuurnummer),
      BEDRAG: escapeHtml(formatBedrag(factuur.bedrag)),
      VERSTUURD_OP: escapeHtml(verstuurdOp),
      FACTUUR_URL: escapeHtml(factuur.factuurUrl),
      DDWV_EMAIL: escapeHtml(process.env.DDWV_EMAIL || 'ddwv@gezc.org')
    });
  }
}
