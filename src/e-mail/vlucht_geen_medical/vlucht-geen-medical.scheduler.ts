import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { VluchtGeenMedicalWorkflowService } from './vlucht-geen-medical-workflow.service';

/**
 * Scheduler voor vlucht geen medical, die dagelijks een cron job uitvoert om waarschuwings e-mails te versturen.
 */
@Injectable()
export class VluchtGeenMedicalScheduler {
  private readonly logger = new Logger(VluchtGeenMedicalScheduler.name);

  /**
   * Initialiseert de VluchtGeenMedicalScheduler en logt de cron expressie.
   */
  constructor(private readonly workflow: VluchtGeenMedicalWorkflowService) {
    this.logger.log(`${VluchtGeenMedicalScheduler.name}: Cron expression: ${process.env.CRON_VLUCHT_GEEN_MEDICAL || '5 22 * * *'}`);
  }

  /**
   * Voert de geen medical workflow uit wanneer de cron job wordt geactiveerd.
   */
  @Cronjob({
    naam: 'vlucht-geen-medical',
    schema: process.env.CRON_VLUCHT_GEEN_MEDICAL || '5 22 * * *',
    omschrijving: 'Vlucht zonder geldig medical',
    datum: 'de vliegdag'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')
  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen vlucht-geen-medical cron');
    await this.workflow.run(datum);
  }
}
