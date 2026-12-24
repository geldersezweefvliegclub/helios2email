import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { VluchtBevoegheidWorkflowService } from './vlucht-bevoegheid-workflow.service';

// Cron expressie voor de vluchtbevoegdheid scheduler
const CRON_EXPRESSION = process.env.CRON_VLUCHT_BEVOEGHEID || '10 21 * * *';

/**
 * Scheduler voor het verzenden van een e-mail als de vlieger een vlucht gemaakt heeft op een type waarvoor hij/zij niet bevoegd is
 */
@Injectable()
export class VluchtBevoegheidScheduler {
  private readonly logger = new Logger(VluchtBevoegheidScheduler.name);

  /**
   * Initialiseert de VluchtBevoegdheidScheduler en logt de cron expressie.
   */
  constructor(private readonly workflow: VluchtBevoegheidWorkflowService) {
    this.logger.log(`${VluchtBevoegheidScheduler.name}: Cron expressie: ${CRON_EXPRESSION}`);
  }

  /**
   * Voert de vlucht bevoegdheid workflow uit wanneer de cron job wordt geactiveerd.
   */
  @Cronjob({
    naam: 'vlucht-bevoegdheid',
    schema: CRON_EXPRESSION,
    omschrijving: 'Vlucht zonder bevoegdheid',
    datum: 'de vliegdag'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')
  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen vlucht-bevoegdheid cron');
    await this.workflow.run(datum);
  }
}
