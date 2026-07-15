import { Module } from '@nestjs/common';
import { HeliosModule } from '../../helios/helios.module';
import { GoogleModule } from '../../google/google.module';
import { FacturenScheduler } from './facturen.scheduler';
import { FacturenWorkflowService } from './facturen-workflow.service';
import { FacturenMailBuilder } from './facturen-mail.builder';

// Module die de scheduler, workflow en mail builder voor de facturen rapportage registreert
@Module({
  imports: [HeliosModule, GoogleModule],
  providers: [FacturenScheduler, FacturenWorkflowService, FacturenMailBuilder]
})
export class FacturenModule {}
