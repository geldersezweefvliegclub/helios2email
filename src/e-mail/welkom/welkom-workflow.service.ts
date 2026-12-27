import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { HELIOS_REF_LEDEN, HeliosRefLedenEvent } from '../../helios/mqtt/mqtt.events';
import { gmailAdres, lidEmail } from '../../helios/lid-email';
import { GoogleService } from '../../google/google.service';
import { WelkomMailBuilder } from './welkom-mail.builder';
import { HeliosLidTypes } from '../../helios/helios.types';

const WELKOM_LIDTYPES = new Set<number>([
  HeliosLidTypes.STUDENTENLID,
  HeliosLidTypes.LID,
  HeliosLidTypes.DONATEUR,
  HeliosLidTypes.ERELID,
  HeliosLidTypes.JEUGDLID,
  HeliosLidTypes.PRIVATE_OWNER,
  HeliosLidTypes.VETERAAN,
  HeliosLidTypes.DDWV_VLIEGER,
]);

/**
 * Krijgt dit lid nu voor het eerst een Google account (GMAIL) om mee in te loggen? Een bestaand lid dat al een
 * inlognaam had, telt niet mee: dat is al lang lid en hoort geen welkomstbrief te krijgen als GMAIL alsnog gevuld wordt.
 */
export function isNieuwAccount({ type, voor, resultaat }: Pick<HeliosRefLedenEvent, 'type' | 'voor' | 'resultaat'>): boolean {
  if (!resultaat?.GMAIL?.trim()) return false;
  return type === 'toevoegen' || (type === 'aanpassen' && !!voor && !voor.GMAIL?.trim() && !voor.INLOGNAAM);
}

@Injectable()
export class WelkomWorkflowService {
  private readonly logger = new Logger(WelkomWorkflowService.name);

  constructor(
    private readonly googleService: GoogleService,
    private readonly mailBuilder: WelkomMailBuilder,
  ) {}

  @OnEvent(HELIOS_REF_LEDEN)
  async onHeliosRefLeden(event: HeliosRefLedenEvent): Promise<void> {
    if (!isNieuwAccount(event)) return;

    const lid = event.resultaat!;

    if (!WELKOM_LIDTYPES.has(lid.LIDTYPE_ID)) {
      this.logger.log(`Geen welkom email voor lidtype ${lid.LIDTYPE_ID} (${lid.GMAIL})`);
      return;
    }

    // altijd naar het eigen adres (EMAIL): in de mailbox van het nieuwe Google account kan het lid nog niet
    const ontvanger = lidEmail({ ...lid, GMAIL_VOORKEUR: false });
    if (!ontvanger || ontvanger.adres === gmailAdres(lid.GMAIL)) {
      this.logger.warn(`Lid ${lid.NAAM} heeft geen (geldig) EMAIL, welkomstmail niet verstuurd`);
      return;
    }

    const html = this.mailBuilder.buildHtml({
      voornaam: lid.VOORNAAM || lid.NAAM || '',
      inlogNaam: gmailAdres(lid.GMAIL)!,
    });

    await this.googleService.sendHtmlEmail({
      from: process.env.ICT_EMAIL || 'ict@gezc.org',
      to: ontvanger.adres,
      leden: [ontvanger],
      subject: 'Welkom bij de Gelderse Zweefvliegclub',
      html,
    });

    this.logger.log(`Welkomstmail verstuurd naar ${ontvanger.adres} (${lid.GMAIL})`);
  }
}
