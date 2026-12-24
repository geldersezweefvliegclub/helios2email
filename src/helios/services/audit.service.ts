import { Injectable, Logger } from '@nestjs/common';
import { APIService } from './api.service';
import { HeliosDatasetResponse } from './leden.service';

/**
 * Geparste inhoud van het VOOR of RESULTAAT veld van een audit record.
 * In Helios zijn dit JSON strings, hier opgeslagen als object zodat callers
 * niet zelf hoeven te parsen.
 */
export interface AuditPayload {
  DATUM?: string;
  VERSLAG?: string;
  METEO?: string;
  VLIEGBEDRIJF?: string;
  ROLLENDMATERIEEL?: string;
  VLIEGENDMATERIEEL?: string;
  INCIDENTEN?: string;

  [key: string]: unknown;
}

/**
 * Audit record zoals door de service teruggeven.
 * VOOR en RESULTAAT zijn al van JSON-string omgezet naar objecten.
 */
export interface AuditRecord {
  VOOR?: AuditPayload;
  DATA?: AuditPayload;
  RESULTAAT?: AuditPayload;
}

// Tussenliggend type dat de ruwe respons van Helios beschrijft (VOOR/RESULTAAT als JSON strings)
interface RawAuditRecord {
  VOOR?: string;
  DATA?: string;
  RESULTAAT?: string;
}

/**
 * Geparste inhoud van het VOOR, DATA of RESULTAAT veld van een transactie audit record.
 */
export interface TransactieAuditPayload {
  NAAM?: string;
  VLIEGDAG?: string;
  EXT_REF?: string | null;
  BEDRAG?: number | string | null;   // Prisma Decimal, in de audit als tekst
  ID?: number;
  LID_ID?: number;
  BETAAL_URL?: string | null;

  [key: string]: unknown;
}

/**
 * Audit record voor de oper_transacties tabel. VOOR, DATA en RESULTAAT zijn al van
 * JSON-string omgezet naar objecten.
 */
export interface TransactieAuditRecord {
  VOOR?: TransactieAuditPayload;
  DATA?: TransactieAuditPayload;
  RESULTAAT?: TransactieAuditPayload;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly apiService: APIService) {}

  /**
   * Haalt de audit records op voor de oper_dagrapporten tabel voor een gegeven datum.
   * De velden VOOR en RESULTAAT komen van Helios als JSON strings binnen, en worden hier
   * direct geparseerd zodat de aanroepende code er als objecten mee kan werken. DATUM (de vliegdag) is yyyy-MM-dd.
   */
  async getDagrapportAudit(datum: string): Promise<AuditRecord[]> {
    const response = await this.apiService.get<HeliosDatasetResponse<RawAuditRecord>>('Audit/GetObjects', {
      DATUM: datum,
      TABEL: 'DagRapportenService'   // Helios.js legt de naam van de service vast, niet die van de tabel
    });

    const dataset = response.dataset ?? [];

    // Per record VOOR en RESULTAAT van JSON string naar object omzetten
    return dataset.map((record) => ({
      VOOR: this.metDatum(this.parsePayload(record.VOOR)),
      DATA: this.metDatum(this.parsePayload(record.DATA)),
      RESULTAAT: this.metDatum(this.parsePayload(record.RESULTAAT))
    }));
  }

  /**
   * Haalt de audit records op voor de oper_transacties tabel voor een gegeven datum.
   * De velden VOOR, DATA en RESULTAAT komen van Helios als JSON strings binnen, en worden hier
   * direct geparseerd zodat de aanroepende code er als objecten mee kan werken.
   */
  async getTransactieAudit(datum: string): Promise<TransactieAuditRecord[]> {
    const response = await this.apiService.get<HeliosDatasetResponse<RawAuditRecord>>('Audit/GetObjects', {
      DATUM: datum,
      TABEL: 'TransactiesService'   // Helios.js legt de naam van de service vast, niet die van de tabel
    });

    const dataset = response.dataset ?? [];

    return dataset.map((record) => ({
      VOOR: this.parsePayload<TransactieAuditPayload>(record.VOOR),
      DATA: this.parsePayload<TransactieAuditPayload>(record.DATA),
      RESULTAAT: this.parsePayload<TransactieAuditPayload>(record.RESULTAAT)
    }));
  }

  /** De audit bewaart een datum als ISO tijdstip (2027-06-14T00:00:00.000Z), wij gebruiken yyyy-MM-dd. */
  private metDatum(payload?: AuditPayload): AuditPayload | undefined {
    return payload?.DATUM ? { ...payload, DATUM: payload.DATUM.substring(0, 10) } : payload;
  }

  /**
   * Parseert een JSON-string payload (VOOR, DATA of RESULTAAT) naar een object.
   * Onge-escapete nieuwe regels worden eerst ge-escaped, daar struikelt JSON.parse anders over. De teksten zijn
   * platte tekst met nieuwe regels: gebruik nl2br() om ze in HTML te zetten.
   * Geeft undefined terug als de payload leeg is of niet geparseerd kan worden.
   */
  private parsePayload<T = AuditPayload>(payload?: string): T | undefined {
    if (!payload) {
      return undefined;
    }

    try {
      const normalized = payload.trim().replace(/\r?\n/g, '\\n');
      return JSON.parse(normalized) as T;
    } catch (error) {
      this.logger.warn(`Verwerkingsfout audit payload: ${payload}`);
      return undefined;
    }
  }
}
