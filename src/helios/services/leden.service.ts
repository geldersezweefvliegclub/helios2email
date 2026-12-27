import { Injectable } from '@nestjs/common';
import { APIService } from './api.service';
import { HeliosLidTypes, HeliosVliegstatusTypes } from '../helios.types';

export interface HeliosDatasetResponse<T> {
  totaal?: number;
  dataset: T[];
  hash?: string;
}

export interface LidRecord {
  ID?: number;
  GUID?: string;        // Helios.js wijst een record aan met de GUID, niet met het ID
  VOORNAAM?: string;
  TUSSENVOEGSEL?: string;
  ACHTERNAAM?: string;
  NAAM: string;
  EMAIL: string;
  GMAIL?: string | null;          // gebruikersnaam van het Google Workspace account (deel vóór de @)
  GMAIL_VOORKEUR?: boolean;       // true: mail naar het GMAIL adres, false: naar EMAIL (zie lid-email.ts)
  GOOGLE_LICENTIE?: boolean;      // false: Google account zonder mailbox
  EMAIL_DAGINFO?: boolean;
  LIDNR?: string;
  LIDTYPE_ID?: number;
  LIDTYPE?: string;
  STATUSTYPE_ID?: number;
  STATUS?: string;
  ZUSTERCLUB?: string;
  MEDICAL?: string;
  TELEFOON?: string;
  MOBIEL?: string;
  INLOGNAAM?: string;
}

// hoe lang de ledenlijst in het geheugen bruikbaar is voor het opzoeken van een lid op ID
const LEDEN_CACHE_MS = 5 * 60 * 1000;

@Injectable()
export class LedenService {
  private ledenCache: { tijd: number; perId: Map<number, LidRecord> } | null = null;

  constructor(private readonly apiService: APIService) {}

  async getInstructeurs(): Promise<LidRecord[]> {
    const response = await this.apiService.get<HeliosDatasetResponse<LidRecord>>('Leden/GetObjects', {
      INSTRUCTEURS: true
    });
    return response.dataset ?? [];
  }

  async getBeheerders(): Promise<LidRecord[]> {
    const response = await this.apiService.get<HeliosDatasetResponse<LidRecord>>('Leden/GetObjects', {
      BEHEERDERS: true
    });
    return response.dataset ?? [];
  }

  // Helios.js vraagt een lid op met zijn GUID. De e-mails werken met het ID uit de gegevens (VLIEGER_ID, LID_ID),
  // daarom zoeken we het lid op in de ledenlijst
  async getLidById(id: number): Promise<LidRecord> {
    const lid = (await this.ledenPerId()).get(id);
    if (!lid) {
      throw new Error(`Lid ${id} niet gevonden in Helios`);
    }
    return lid;
  }

  // De GUID van een lid, voor endpoints die een lid aanwijzen (LID_GUID, VLIEGER_GUID)
  async guidVanLid(id: number): Promise<string> {
    const guid = (await this.getLidById(id)).GUID;
    if (!guid) {
      throw new Error(`Lid ${id} heeft geen GUID`);
    }
    return guid;
  }

  /**
   * Haalt meerdere leden tegelijk op via de GetObjects API met een ID lijst als CSV string.
   * Veel efficienter dan per ID een aparte call doen, zeker bij grote aantallen.
   * Geeft een lege array terug als er geen IDs zijn meegegeven.
   */
  async getLedenByIds(ids: number[]): Promise<LidRecord[]> {
    if (ids.length === 0) {
      return [];
    }

    // Helios.js filtert niet op ID (alleen op GUID): de leden uit de ledenlijst halen
    const perId = await this.ledenPerId();
    return ids.map(id => perId.get(id)).filter((lid): lid is LidRecord => lid !== undefined);
  }

  // Alle leden op ID, een paar minuten in het geheugen zodat een workflow niet per lid de hele lijst ophaalt
  private async ledenPerId(): Promise<Map<number, LidRecord>> {
    if (!this.ledenCache || Date.now() - this.ledenCache.tijd > LEDEN_CACHE_MS) {
      const response = await this.apiService.get<HeliosDatasetResponse<LidRecord>>('Leden/GetObjects', {});
      const perId = new Map<number, LidRecord>();
      for (const lid of response.dataset ?? []) {
        if (typeof lid.ID === 'number') {
          perId.set(lid.ID, lid);
        }
      }
      this.ledenCache = { tijd: Date.now(), perId };
    }
    return this.ledenCache.perId;
  }

  /**
   * Haalt alle leden op met vliegstatus DBO of Solist, gefilterd op relevante lidtypes.
   * De API ondersteunt geen statusfilter, dus statusfiltering vindt client-side plaats.
   */
  async getLedenDTO(): Promise<LidRecord[]> {
    const types = [
      HeliosLidTypes.STUDENTENLID,
      HeliosLidTypes.LID,
      HeliosLidTypes.JEUGDLID,
      HeliosLidTypes.VETERAAN,
    ].join(',');

    const response = await this.apiService.get<HeliosDatasetResponse<LidRecord>>('Leden/GetObjects', {
      TYPES: types,
    });
    return (response.dataset ?? []).filter(lid =>
      lid.STATUSTYPE_ID === HeliosVliegstatusTypes.DBO ||
      lid.STATUSTYPE_ID === HeliosVliegstatusTypes.SOLIST
    );
  }

  /**
   * Haalt alle leden op die in aanmerking komen voor een medical herinnering.
   * Filtert op de lidtypes ERELID, LID, JEUGDLID en PRIVATE_OWNER.
   */
  async getLedenMetMedical(): Promise<LidRecord[]> {
    const types = [
      HeliosLidTypes.ERELID,
      HeliosLidTypes.LID,
      HeliosLidTypes.JEUGDLID,
      HeliosLidTypes.STUDENTENLID,
      HeliosLidTypes.PRIVATE_OWNER
    ].join(',');

    const response = await this.apiService.get<HeliosDatasetResponse<LidRecord>>('Leden/GetObjects', {
      TYPES: types,
    });
    return response.dataset ?? [];
  }
}
