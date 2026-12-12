import { Injectable } from '@nestjs/common';
import { APIService } from './api.service';
import { HeliosDatasetResponse } from './leden.service';

export interface RoosterRecord {
  CLUB_BEDRIJF?: boolean;
  DDWV?: boolean;
}

export interface RoosterDagRecord {
  DATUM?: string;
  CLUB_BEDRIJF?: boolean;
  DDWV?: boolean;
}

@Injectable()
export class RoosterService {
  constructor(private readonly apiService: APIService) {}

  // Rooster/GetObject in Helios.js vraagt een GUID, daarom de roosterdag via GetObjects op datum ophalen.
  // Geen roosterdag gevonden betekent een leeg record (geen clubdag, geen DDWV).
  async getRooster(datum: string): Promise<RoosterRecord> {
    const response = await this.apiService.get<HeliosDatasetResponse<RoosterDagRecord>>('Rooster/GetObjects', {
      BEGIN_DATUM: datum,
      EIND_DATUM: datum,
    });
    return response.dataset?.[0] ?? {};
  }

  async getClubBedrijfDagen(beginDatum: string, eindDatum: string): Promise<RoosterDagRecord[]> {
    const response = await this.apiService.get<HeliosDatasetResponse<RoosterDagRecord>>('Rooster/GetObjects', {
      BEGIN_DATUM: beginDatum,
      EIND_DATUM: eindDatum,
    });
    return (response.dataset ?? []).filter(r => r.CLUB_BEDRIJF === true);
  }
}