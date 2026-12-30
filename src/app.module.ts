import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import * as Joi from 'joi';
import { HeliosModule } from './helios/helios.module';
import { GoogleModule } from './google/google.module';
import { CronModule } from './cron/cron.module';
import { DagrapportModule } from './e-mail/dagrapport/dagrapport.module';
import { HerinneringDagrapportModule } from './e-mail/herinnering_dagrapport/herinnering-dagrapport.module';
import { HerinneringDienstenModule } from "./e-mail/herinnering_diensten/herinnering-diensten.module";
import {LogboekModule} from "./e-mail/dagelijks-logboek/logboek.module";
import {VluchtBevoegheidModule} from "./e-mail/vlucht_bevoegheid/vlucht-bevoegheid.module";
import {VluchtGeenMedicalModule} from "./e-mail/vlucht_geen_medical/vlucht-geen-medical.module";
import {MedicalVerlopenModule} from "./e-mail/medical_verlopen/medical-verlopen.module";
import {RollendModule} from "./e-mail/rollend/rollend.module";
import {VliegendModule} from "./e-mail/vliegend/vliegend.module";
import {VeiligheidModule} from "./e-mail/veiligheidsmanager/veiligheid.module";
import {SvsModule} from "./e-mail/svs/svs.module";
import {PenningmeesterModule} from "./e-mail/penningmeester/penningmeester.module";
import {DdwvModule} from "./e-mail/ddwv/ddwv.module";
import {HerinneringDienstSmsModule} from "./sms/herinnering_diensten/herinnering-dienst-sms.module";
import {MqttModule} from "./helios/mqtt/mqtt.module";
import {WelkomModule} from "./e-mail/welkom/welkom.module";
import {DtoVluchtenModule} from "./e-mail/dto-vluchten/dto-vluchten.module";
import {DboMaandoverzichtModule} from "./e-mail/dbo-maandoverzicht/dbo-maandoverzicht.module";
import {FactuurLidModule} from "./e-mail/factuur_lid/factuur-lid.module";
import {FacturenModule} from "./e-mail/facturen/facturen.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        HELIOS_URL: Joi.string().uri().required(),
        HELIOS_USERNAME: Joi.string().required(),
        HELIOS_SLEUTEL_PATH: Joi.string().required(),
        GOOGLE_CREDENTIALS_PATH: Joi.string().required(),
        GOOGLE_ADMIN_EMAIL: Joi.string().email().required(),
        NODE_ENV: Joi.string().optional().allow(''),   // alleen production of productie verstuurt e-mail
        MAIL_LOG_DIR: Joi.string().optional().allow(''),   // niet verstuurde mails als HTML, standaard ./mail-log/
        VERZENDEN_SMS: Joi.string().optional(),

        MESSAGEBIRD_API_KEY: Joi.string().optional(),
        MESSAGEBIRD_ORIGINATOR: Joi.string().optional(),

        CRON_DAGINFO: Joi.string().optional(),
        CRON_LOGBOEK: Joi.string().optional(),
        CRON_VLUCHT_GEEN_MEDICAL: Joi.string().optional(),
        CRON_MEDICAL_VERLOPEN: Joi.string().optional(),
        CRON_VLUCHT_BEVOEGHEID: Joi.string().optional(),
        CRON_ROLLEND: Joi.string().optional(),
        CRON_VLIEGEND: Joi.string().optional(),
        CRON_VEILIGHEIDSMANAGER: Joi.string().optional(),
        CRON_SVS: Joi.string().optional(),
        CRON_PENNINGMEESTER: Joi.string().optional(),
        CRON_DDWV: Joi.string().optional(),
        CRON_HERINNERING_DAGINFO: Joi.string().optional(),
        CRON_HERINNERING_DIENSTEN: Joi.string().optional(),
        CRON_DTO_VLUCHTEN: Joi.string().optional(),
        CRON_DBO_MAANDOVERZICHT: Joi.string().optional(),
        CRON_FACTUREN: Joi.string().optional(),
        CRON_FACTUUR_LID: Joi.string().optional(),
        FACTUUR_BERICHT_LID: Joi.string().valid('true', 'false').optional(),
        CRON_HERINNERING_DIENSTEN_SMS: Joi.string().optional(),
        CRON_TIMEZONE: Joi.string().optional(),

        DAGINFO_ALWAYS_TO: Joi.string().allow('').optional(),

        PENNINGMEESTER_EMAIL: Joi.string().email().optional(),
        STARTADMIN_EMAIL: Joi.string().email().optional(),
        CIMT_EMAIL: Joi.string().email().optional(),
        ICT_EMAIL: Joi.string().email().optional(),
        ROLLEND_EMAIL: Joi.string().email().optional(),
        VLIEGEND_EMAIL: Joi.string().email().optional(),
        VEILIGHEID_EMAIL: Joi.string().email().optional(),
        SVS_EMAIL: Joi.string().email().optional(),
        DDWV_EMAIL: Joi.string().email().optional(),
        BESTUUR_EMAIL: Joi.string().email().optional(),
        DTO_EMAIL: Joi.string().email().optional(),
        LEDEN_EMAIL: Joi.string().email().optional(),
        DBO_MAANDOVERZICHT_EMAIL: Joi.string().email().optional(),

        LOGGER_SERVER_URL: Joi.string().optional(),
        LOGGER_API_KEY: Joi.string().optional(),
        LOGGER_FILE_DIR: Joi.string().optional().allow(''),     // logbestand, zie common/file-log.ts
        LOGGER_FILE_LEVEL: Joi.string().optional().allow(''),
        INSTANCE: Joi.string().optional(),

        MQTT_BROKER_URL: Joi.string().allow('').optional(),
        MQTT_TOPIC: Joi.string().optional(),
        MQTT_USERNAME: Joi.string().allow('').optional(),
        MQTT_PASSWORD: Joi.string().allow('').optional(),
      })
    }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    HeliosModule,
    GoogleModule,
    LogboekModule,
    DagrapportModule,
    VluchtGeenMedicalModule,
    VluchtBevoegheidModule,
    MedicalVerlopenModule,
    RollendModule,
    VliegendModule,
    VeiligheidModule,
    SvsModule,
    PenningmeesterModule,
    DdwvModule,
    HerinneringDienstSmsModule,
    CronModule,                  // cron jobs met de hand starten: cron run <naam>
    MqttModule,
    WelkomModule,
    DtoVluchtenModule,
    HerinneringDienstenModule,
    HerinneringDagrapportModule,
    DboMaandoverzichtModule,
    FacturenModule,
    FactuurLidModule
  ]
})
export class AppModule {}
