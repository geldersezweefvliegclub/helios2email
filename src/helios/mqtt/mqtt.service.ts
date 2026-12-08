import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import * as mqtt from 'mqtt';
import { lastWill } from './heartbeat.bericht';
import { RawHeliosMqttMessage } from './mqtt.types';
import { HeliosLid } from '../helios.types';
import { HELIOS_REF_LEDEN, HeliosRefLedenEvent, MQTT_VERBONDEN } from './mqtt.events';

// wachttijd tussen pogingen om een verbroken verbinding met de broker te herstellen
const RECONNECT_PERIOD = 5000;

@Injectable()
export class MqttService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(MqttService.name);
  private client!: mqtt.MqttClient;

  constructor(private readonly eventEmitter: EventEmitter2) {}

  onApplicationBootstrap(): void {
    const brokerUrl = process.env.MQTT_BROKER_URL;
    if (!brokerUrl) {
      this.logger.warn('MQTT_BROKER_URL niet gezet, MQTT staat uit (geen welkomstmails en geen heartbeat)');
      return;
    }

    // alleen gezc/helios: daar staan de wijzigingen van ref_leden voor de welkomstmail
    const topic = process.env.MQTT_TOPIC || 'gezc/helios';
    const username = process.env.MQTT_USERNAME || undefined;
    const password = process.env.MQTT_PASSWORD || undefined;

    // na een verbroken verbinding herstelt de mqtt-library hem zelf, iedere RECONNECT_PERIOD ms. Valt de verbinding
    // onverwacht weg, dan verstuurt de broker namens ons de Last Will: een heartbeat met STATUS_GOED = false
    this.client = mqtt.connect(brokerUrl, { username, password, reconnectPeriod: RECONNECT_PERIOD, will: lastWill() });

    this.client.on('connect', () => {
      this.logger.log(`Verbonden met MQTT broker: ${brokerUrl}`);
      this.eventEmitter.emit(MQTT_VERBONDEN);
      this.client.subscribe(topic, (err) => {
        if (err) {
          this.logger.error(`Fout bij subscriben op topic ${topic}: ${err.message}`);
        } else {
          this.logger.log(`Abbonement op topic: ${topic}`);
        }
      });
    });

    this.client.on('message', (receivedTopic, payload) => {
      if (receivedTopic === 'gezc/helios') {
        this.handleHeliosMessage(payload);
      } else {
        this.logger.debug(`Onbekend topic: ${receivedTopic}`);
      }
    });

    this.client.on('error', (err) => {
      this.logger.error(`MQTT fout: ${err.message}`);
    });

    this.client.on('offline', () => {
      this.logger.warn(`MQTT broker niet bereikbaar, opnieuw verbinden iedere ${RECONNECT_PERIOD / 1000} seconden`);
    });

    this.client.on('disconnect', () => {
      this.logger.warn('MQTT verbinding verbroken');
    });
  }

  // is er nu een verbinding met de broker?
  isVerbonden(): boolean {
    return this.client?.connected ?? false;
  }

  // verstuurt een bericht als JSON op een topic (bijv. de heartbeat), zonder verbinding een fout. Met retain bewaart
  // de broker het bericht als laatste van dit topic
  async publishRaw(topic: string, bericht: unknown, retain = false): Promise<void> {
    if (!this.isVerbonden()) {
      throw new Error('Geen verbinding met de MQTT broker');
    }
    await this.client.publishAsync(topic, JSON.stringify(bericht), { qos: 0, retain });
  }

  onApplicationShutdown(): void {
    this.client?.end();
  }

  // ── gezc/helios ─────────────────────────────────────────────────────────────

  private handleHeliosMessage(payload: Buffer): void {
    let raw: RawHeliosMqttMessage;
    try {
      raw = JSON.parse(payload.toString());
    } catch {
      this.logger.error(`Ongeldig JSON op gezc/helios: ${payload.toString()}`);
      return;
    }

    this.logger.verbose(`MQTT: ${raw.type} op ${raw.table} (id: ${raw.data.record_id})`);

    switch (raw.table) {
      case 'ref_leden':
        this.eventEmitter.emit(HELIOS_REF_LEDEN, new HeliosRefLedenEvent(
          raw.type,
          (raw.data.voor?.[0] ?? null) as HeliosLid | null,
          (raw.data.resultaat?.[0] ?? null) as HeliosLid | null,
        ));
        break;
      default:
        this.logger.debug(`Geen handler voor tabel: ${raw.table}`);
    }
  }

}
