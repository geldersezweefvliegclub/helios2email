import { Injectable } from '@nestjs/common';
import { APIService } from './api.service';
import { HeliosDatasetResponse, LedenService } from './leden.service';

export interface ProgressieRecord {
  COMPETENTIE_ID?: number;
}

@Injectable()
export class ProgressieService {
  constructor(private readonly apiService: APIService,
              private readonly ledenService: LedenService) {}

  async getProgressiesForLid(lidId: number, competentieIds: number[]): Promise<ProgressieRecord[]> {
    if (!competentieIds.length) {
      return [];
    }

    const response = await this.apiService.get<HeliosDatasetResponse<ProgressieRecord>>('Progressie/GetObjects', {
      LID_GUID: await this.ledenService.guidVanLid(lidId),
      IN: competentieIds.join(',')
    });
    return response.dataset ?? [];
  }
}
