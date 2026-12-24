import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { LogboekWorkflowService } from './logboek-workflow.service';

/**
 * Scheduler voor het dagelijks logboek, die een cron job uitvoert om het workflow proces te starten.
 */
@Injectable()
export class LogboekScheduler
{
  private readonly logger = new Logger(LogboekScheduler.name);

  constructor(private readonly workflow: LogboekWorkflowService) {
    this.logger.log(`${LogboekScheduler.name}: Cron expression: ${process.env.CRON_LOGBOEK || '0 22 * * *'}`);
  }

  /**
   * Voert de logboek workflow uit wanneer de cron job wordt geactiveerd.
   * De starttijd kan via de environment variable aangepast worden
   */
  @Cronjob({
    naam: 'logboek',
    schema: process.env.CRON_LOGBOEK || '0 22 * * *',
    omschrijving: 'Dagelijks logboek aan de vliegers',
    datum: 'de vliegdag'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')
  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen dagelijks-logboek cron');
    await this.workflow.run(datum);
  }
}
