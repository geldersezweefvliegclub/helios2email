import { Module } from '@nestjs/common';
import { HeliosModule } from '../../helios/helios.module';
import { GoogleModule } from '../../google/google.module';
import { FactuurLidScheduler } from './factuur-lid.scheduler';
import { FactuurLidWorkflowService } from './factuur-lid-workflow.service';
import { FactuurLidMailBuilder } from './factuur-lid-mail.builder';

// Module die de scheduler, workflow en mail builder voor het factuurbericht aan leden registreert
@Module({
  imports: [HeliosModule, GoogleModule],
  providers: [FactuurLidScheduler, FactuurLidWorkflowService, FactuurLidMailBuilder]
})
export class FactuurLidModule {}
