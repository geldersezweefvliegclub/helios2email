import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { HerinneringDienstenWorkflowService } from './herinnering-diensten-workflow.service';

/**
 * Scheduler voor herinnering diensten, die een cron job uitvoert om herinnerings e-mails te versturen.
 */
@Injectable()
export class HerinneringDienstenScheduler {
  private readonly logger = new Logger(HerinneringDienstenScheduler.name);

  /**
   * Initialiseert de HerinneringDienstenScheduler en logt de cron expressie.
   */
  constructor(private readonly workflow: HerinneringDienstenWorkflowService) {
    this.logger.log(`${HerinneringDienstenScheduler.name}: Cron expression: ${process.env.CRON_HERINNERING_DIENSTEN || '0 19 * * *'}`);
  }

  /**
   * Voert de herinnering diensten workflow uit wanneer de cron job wordt geactiveerd.
   */
  @Cronjob({
    naam: 'herinnering-diensten',
    schema: process.env.CRON_HERINNERING_DIENSTEN || '0 19 * * *',
    omschrijving: 'Herinnering dienst per e-mail',
    datum: 'drie dagen voor de dienst'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')
  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen herinnering_diensten cron');
    await this.workflow.run(datum);
  }
}
