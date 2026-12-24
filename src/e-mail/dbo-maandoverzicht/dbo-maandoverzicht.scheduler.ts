import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { DboMaandoverzichtWorkflowService } from './dbo-maandoverzicht-workflow.service';

// Cron expressie voor het DBO maandoverzicht: de 1e van april t/m november om 03:50
const CRON_EXPRESSION = process.env.CRON_DBO_MAANDOVERZICHT || '50 3 1 4-11 *';

@Injectable()
export class DboMaandoverzichtScheduler {
  private readonly logger = new Logger(DboMaandoverzichtScheduler.name);

  constructor(private readonly workflow: DboMaandoverzichtWorkflowService) {
    this.logger.log(`${DboMaandoverzichtScheduler.name}: Cron expression: ${CRON_EXPRESSION}`);
  }

  @Cronjob({
    naam: 'dbo-maandoverzicht',
    schema: CRON_EXPRESSION,
    omschrijving: 'DBO maandoverzicht',
    datum: 'een dag in de maand na het overzicht'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')
  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen DBO maandoverzicht cron');
    await this.workflow.run(datum);
  }
}
