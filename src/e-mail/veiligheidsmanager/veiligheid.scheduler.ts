import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { VeiligheidWorkflowService } from './veiligheid-workflow.service';

// Cron expressie voor de veiligheidsmanager scheduler.
// Standaard waarde: dagelijks om 23:10 uur (10 23 * * *)
const CRON_EXPRESSION = process.env.CRON_VEILIGHEIDSMANAGER || '10 23 * * *';

/**
 * Scheduler voor het versturen van een rapportage naar de veiligheidsmanager met incidenten
 * die op de huidige dag in de daginfo zijn gewijzigd.
 */
@Injectable()
export class VeiligheidScheduler {
  private readonly logger = new Logger(VeiligheidScheduler.name);

  /**
   * Initialiseert de VeiligheidScheduler en logt de cron expressie.
   */
  constructor(private readonly workflow: VeiligheidWorkflowService) {
    this.logger.log(`${VeiligheidScheduler.name}: Cron expressie: ${CRON_EXPRESSION}`);
  }

  /**
   * Voert de veiligheidsmanager workflow uit wanneer de cron job wordt geactiveerd.
   * De starttijd kan via de environment variable CRON_VEILIGHEIDSMANAGER aangepast worden.
   */
  @Cronjob({
    naam: 'veiligheid',
    schema: CRON_EXPRESSION,
    omschrijving: 'Veiligheidsmeldingen uit de dagrapporten',
    datum: 'de dag waarop de dagrapporten ingevoerd of gewijzigd zijn'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')
  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen veiligheidsmanager cron');
    await this.workflow.run(datum);
  }
}
