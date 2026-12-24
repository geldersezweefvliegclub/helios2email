import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { VliegendWorkflowService } from './vliegend-workflow.service';

// Cron expressie voor de vliegend scheduler.
// Standaard waarde: dagelijks om 23:05 uur (5 23 * * *)
const CRON_EXPRESSION = process.env.CRON_VLIEGEND || '5 23 * * *';

/**
 * Scheduler voor het versturen van een rapportage naar de commissaris vliegend met opmerkingen
 * over vliegend materieel die op de huidige dag in de daginfo zijn gewijzigd.
 */
@Injectable()
export class VliegendScheduler {
  private readonly logger = new Logger(VliegendScheduler.name);

  /**
   * Initialiseert de VliegendScheduler en logt de cron expressie.
   */
  constructor(private readonly workflow: VliegendWorkflowService) {
    this.logger.log(`${VliegendScheduler.name}: Cron expressie: ${CRON_EXPRESSION}`);
  }

  /**
   * Voert de vliegend workflow uit wanneer de cron job wordt geactiveerd.
   * De starttijd kan via de environment variable CRON_VLIEGEND aangepast worden.
   */
  @Cronjob({
    naam: 'vliegend',
    schema: CRON_EXPRESSION,
    omschrijving: 'Meldingen vliegend materieel uit de dagrapporten',
    datum: 'de dag waarop de dagrapporten ingevoerd of gewijzigd zijn'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')
  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen vliegend cron');
    await this.workflow.run(datum);
  }
}
