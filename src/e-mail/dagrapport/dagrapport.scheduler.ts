import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { DagrapportWorkflowService } from './dagrapport-workflow.service';

/**
 * Scheduler voor het dagrapport, die dagelijks een cron job uitvoert om het workflow proces te starten.
 */
@Injectable()
export class DagrapportScheduler
{
  private readonly logger = new Logger(DagrapportScheduler.name);

  constructor(private readonly workflow: DagrapportWorkflowService) {
    this.logger.log(`${DagrapportScheduler.name}: Cron expression: ${process.env.CRON_DAGINFO || '30 22 * * *'}`);
  }

  /**
   * Voert de dagrapport workflow uit wanneer de cron job wordt geactiveerd.
   */
  @Cronjob({
    naam: 'dagrapport',
    schema: process.env.CRON_DAGINFO || '30 22 * * *',
    omschrijving: 'Dagrapport aan instructeurs en beheerders',
    datum: 'de dag waarop de dagrapporten ingevoerd of gewijzigd zijn'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')
  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen dagrapport e-mail cron');
    await this.workflow.run(datum);
  }
}
