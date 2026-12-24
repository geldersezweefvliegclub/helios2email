import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { FacturenWorkflowService } from './facturen-workflow.service';

// Cron expressie voor de facturen scheduler.
// Standaard waarde: dagelijks om 23:55 uur (55 23 * * *)
const CRON_EXPRESSION = process.env.CRON_FACTUREN || '55 23 * * *';

/**
 * Scheduler voor het versturen van een facturen rapportage naar de penningmeester met de
 * transacties met een EXT_REF van de dag.
 */
@Injectable()
export class FacturenScheduler {
  private readonly logger = new Logger(FacturenScheduler.name);

  /**
   * Initialiseert de FacturenScheduler en logt de cron expressie.
   */
  constructor(private readonly workflow: FacturenWorkflowService) {
    this.logger.log(`${FacturenScheduler.name}: Cron expressie: ${CRON_EXPRESSION}`);
  }

  /**
   * Voert de facturen workflow uit wanneer de cron job wordt geactiveerd.
   * De starttijd kan via de environment variable CRON_FACTUREN aangepast worden.
   */
  @Cronjob({
    naam: 'facturen',
    schema: CRON_EXPRESSION,
    omschrijving: 'Overzicht van de aangemaakte facturen',
    datum: 'de dag waarop de facturen aangemaakt zijn'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')
  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen facturen cron');

    await this.workflow.run(datum);
  }
}
