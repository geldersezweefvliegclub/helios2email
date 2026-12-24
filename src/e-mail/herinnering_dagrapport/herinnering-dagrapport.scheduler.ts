import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { HerinneringDagrapportWorkflowService } from './herinnering-dagrapport-workflow.service';

/**
 * Scheduler voor herinnering dagrapport, die een cron job uitvoert om herinneringse-mails te versturen.
 */
@Injectable()
export class HerinneringDagrapportScheduler
{
  private readonly logger = new Logger(HerinneringDagrapportScheduler.name);

  /**
   * Initialiseert de HerinneringDagrapportScheduler en logt de cron expressie.
   */
  constructor(private readonly workflow: HerinneringDagrapportWorkflowService) {
    this.logger.log(`${HerinneringDagrapportScheduler.name}: Cron expression: ${process.env.CRON_HERINNERING_DAGINFO || '30 19 * * *'}`);
  }

  /**
   * Voert de herinnering dagrapport workflow uit wanneer de cron job wordt geactiveerd.
   */
  @Cronjob({
    naam: 'herinnering-dagrapport',
    schema: process.env.CRON_HERINNERING_DAGINFO || '30 19 * * *',
    omschrijving: 'Herinnering om het dagrapport in te vullen',
    datum: 'de vliegdag'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')

  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen herinnering_dagrapport cron');
    await this.workflow.run(datum);
  }
}
