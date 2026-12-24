import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { FactuurLidWorkflowService } from './factuur-lid-workflow.service';

// Cron expressie voor het factuurbericht aan leden.
// Standaard waarde: dagelijks om 09:00 uur, over de facturen van gisteren (0 9 * * *)
const CRON_EXPRESSION = process.env.CRON_FACTUUR_LID || '0 9 * * *';

/**
 * Scheduler voor het bericht aan leden dat hun DDWV factuur is aangemaakt en verstuurd.
 */
@Injectable()
export class FactuurLidScheduler {
  private readonly logger = new Logger(FactuurLidScheduler.name);

  constructor(private readonly workflow: FactuurLidWorkflowService) {
    this.logger.log(`${FactuurLidScheduler.name}: Cron expressie: ${CRON_EXPRESSION}`);
  }

  @Cronjob({
    naam: 'factuur-lid',
    schema: CRON_EXPRESSION,
    omschrijving: 'Factuurbericht DDWV aan leden',
    datum: 'de dag na het aanmaken van de facturen'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')
  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen factuur-lid cron');
    await this.workflow.run(datum);
  }
}
