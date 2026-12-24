import { Injectable, Logger } from '@nestjs/common';
import { Cronjob } from '../../cron/cronjob';
import { DtoVluchtenWorkflowService } from './dto-vluchten-workflow.service';

// Cron expressie voor de DTO vluchten scheduler.
// Standaard waarde: eerste dag van de maand om 05:30 uur, april t/m oktober (30 5 1 4-10 *)
const CRON_EXPRESSION = process.env.CRON_DTO_VLUCHTEN || '30 5 1 4-10 *';

@Injectable()
export class DtoVluchtenScheduler {
  private readonly logger = new Logger(DtoVluchtenScheduler.name);

  constructor(private readonly workflow: DtoVluchtenWorkflowService) {
    this.logger.log(`${DtoVluchtenScheduler.name}: Cron expressie: ${CRON_EXPRESSION}`);
  }

  @Cronjob({
    naam: 'dto-vluchten',
    schema: CRON_EXPRESSION,
    omschrijving: 'Overzicht vluchten DBO en solisten voor de DTO',
    datum: 'een dag in het laatste jaar van het overzicht'
  }, process.env.CRON_TIMEZONE || 'Europe/Amsterdam')
  async handleCron(datum = new Date()): Promise<void> {
    this.logger.log('Aanroepen DTO vluchten cron');
    await this.workflow.run(datum);
  }
}