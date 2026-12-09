import { Injectable, Logger } from '@nestjs/common';
import {Cron} from '@nestjs/schedule';
import { DboMaandoverzichtWorkflowService } from './dbo-maandoverzicht-workflow.service';

// Cron expressie voor het DBO maandoverzicht: de 1e van april t/m november om 03:50
const CRON_EXPRESSION = process.env.CRON_DBO_MAANDOVERZICHT || '50 3 1 4-11 *';

@Injectable()
export class DboMaandoverzichtScheduler {
  private readonly logger = new Logger(DboMaandoverzichtScheduler.name);

  constructor(private readonly workflow: DboMaandoverzichtWorkflowService) {
    this.logger.log(`${DboMaandoverzichtScheduler.name}: Cron expression: ${CRON_EXPRESSION}`);
  }

  @Cron(CRON_EXPRESSION, {
    timeZone: process.env.CRON_TIMEZONE || 'Europe/Amsterdam'
  })
  async handleCron(): Promise<void> {
    this.logger.log('Aanroepen DBO maandoverzicht cron');
    await this.workflow.run();
  }
}
