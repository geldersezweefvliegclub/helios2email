import { Injectable } from '@nestjs/common';
import { DaginfoRecord } from '../../helios/services/daginfo.service';
import { DagrapportRecord } from '../../helios/services/dagrapporten.service';
import { ymdToDutchDisplay } from '../../common/date.util';
import { escapeHtml, nl2br, renderTemplate, loadTemplate } from '../../common/html.util'

/**
 * Bouwer voor dagrapport e-mails, die HTML genereert voor dagelijkse rapporten.
 */
@Injectable()
export class DagRapportMailBuilder
{
  /**
   * Bouwt HTML voor de daginfo, de eerste sectie van het dagrapport.
   */
  buildDaginfoHtml(daginfo?: DaginfoRecord): string {
    if (!daginfo) {
      return '';
    }

    // Type vliegbedrijf in tekst
    const bedrijf = [
      daginfo.DDWV ? 'DDWV' : '',
      daginfo.CLUB_BEDRIJF ? 'club bedrijf' : ''
    ].filter(Boolean).join(' en ');


    // Vervang placeholders door echte waarden
    const inhoud =
      {
         VELD_OMS: escapeHtml(daginfo.VELD_OMS),
         BAAN_OMS: escapeHtml(daginfo.BAAN_OMS),
         STARTMETHODE_OMS: escapeHtml(daginfo.STARTMETHODE_OMS),
         BEDRIJF: escapeHtml(bedrijf),
         DIENSTEN: nl2br(daginfo.DIENSTEN)
      }
      return renderTemplate(loadTemplate('dagrapport-info.html'), inhoud);
  }

  /**
   * Bouwt HTML voor de voor de dagrapporten. Een dag kan meer dan 1 dagrapport hebben
   */
  buildDetailsHtml(records: DagrapportRecord[]): string {
    var template = loadTemplate('/dagrapport-details.html');

    return records
      .map((record) => {
        const { displayDate, hhmm } = geschrevenOp(record.LAATSTE_AANPASSING);

         // Vervang placeholders door echte waarden
        const inhoud =
        {
           displayDate: escapeHtml(displayDate),
           hhmm: escapeHtml(hhmm),
           INGEVOERD: escapeHtml(record.INGEVOERD),
           VELD_OMS: escapeHtml(record.VELD_OMS),
           VLIEGENDMATERIEEL: nl2br(record.VLIEGENDMATERIEEL),
           ROLLENDMATERIEEL: nl2br(record.ROLLENDMATERIEEL),
           VERSLAG: nl2br(record.VERSLAG),
           INCIDENTEN: nl2br(record.INCIDENTEN)

        }
        return renderTemplate(template, inhoud)
      }).join('\n');
  }

  /**
   * Bouwt de volledige HTML e-mail voor het dagrapport met daginfo en details.
   */
  buildCompleteMail({
    dag,
    daginfo,
    dagrapporten
  }: {
    dag: string;
    daginfo?: DaginfoRecord;
    dagrapporten: DagrapportRecord[];
  }): string {

    const datum = ymdToDutchDisplay(dag);

     // Vervang placeholders door echte waarden die in de hoofdtemplate worden gebruikt
    const inhoud =
    {
       DATUM: escapeHtml(datum),
       DAG_INFO: this.buildDaginfoHtml(daginfo),
       DAGRAPPORT_DETAILS: this.buildDetailsHtml(dagrapporten)
    }
    return renderTemplate(loadTemplate('dagrapport.html'), inhoud);
  }
}

/** Datum en tijd (Nederlandse tijd) van een ISO tijdstip uit Helios.js; leeg als het tijdstip ontbreekt of ongeldig is. */
function geschrevenOp(tijdstip?: string): { displayDate: string; hhmm: string } {
  const moment = new Date(tijdstip ?? '');
  if (isNaN(moment.getTime())) {
    return { displayDate: '', hhmm: '' };
  }
  const timeZone = process.env.CRON_TIMEZONE || 'Europe/Amsterdam';
  return {
    displayDate: ymdToDutchDisplay(moment.toLocaleDateString('sv-SE', { timeZone })),
    hhmm: moment.toLocaleTimeString('nl-NL', { timeZone, hour: '2-digit', minute: '2-digit' })
  };
}
