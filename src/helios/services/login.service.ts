import { Injectable } from '@nestjs/common';
import { Base64 } from 'js-base64';
import { APIService } from './api.service';

/** Response van Helios.js Login/Login */
interface LoginResponse {
  Authentication: { AccessToken: string; ExpiresInMs: number };
  Refresh: { AccessToken: string; ExpiresInMs: number };
}

@Injectable()
export class LoginService {
  private isLoggedIn = false;

  constructor(private readonly apiService: APIService) {}

  async login(): Promise<boolean> {
    // account van deze koppeling (rol Systeem koppeling), HELIOS_USERNAME en HELIOS_PASSWORD in .env
    const username = process.env.HELIOS_USERNAME;
    const password = process.env.HELIOS_PASSWORD;
    if (!username || !password) {
      throw new Error('HELIOS_USERNAME of HELIOS_PASSWORD niet gezet');
    }

    const headers = new Headers({
      Authorization: `Basic ${Base64.encode(`${username}:${password}`)}`
    });

    const login = await this.apiService.get<LoginResponse>('Login/Login', {}, headers);
    if (!login?.Authentication?.AccessToken) {
      throw new Error('Helios Login/Login gaf geen access token, is HELIOS_URL een Helios.js api?');
    }
    await this.apiService.setBearerToken(login.Authentication.AccessToken);
    this.isLoggedIn = true;
    return true;
  }

  isIngelogd(): boolean {
    return this.isLoggedIn;
  }
}
