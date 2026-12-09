import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { GoogleService } from '../../google/google.service';
import {nl2br} from "../../common/html.util";
import {buildEmailErrorHtml} from "../../common/error-mail.builder";

export interface KeyValueArray {
  [key: string]: string | number | boolean | undefined;
}

@Injectable()
export class APIService {
  private readonly logger = new Logger(APIService.name);
  private readonly url: string;
  private bearerToken?: string;

  constructor(private readonly googleService: GoogleService) {
    // url van de Helios.js api (HELIOS_URL in .env)
    const url = process.env.HELIOS_URL;
    if (!url) {
      throw new Error('HELIOS_URL niet gezet');
    }
    this.url = url.endsWith('/') ? url : `${url}/`;
  }

  async setBearerToken(token?: string): Promise<void> {
    this.bearerToken = token;
  }

  async get<T>(endpoint: string, params?: KeyValueArray, headers?: Headers): Promise<T> {
    const response = await this.request('GET', endpoint, undefined, params, headers);
    return response.json() as Promise<T>;
  }

  async post<T>(endpoint: string, body: unknown, headers?: Headers): Promise<T> {
    const apiHeaders = headers ?? new Headers();
    if (!apiHeaders.has('Content-Type')) {
      apiHeaders.set('Content-Type', 'application/json');
    }

    const response = await this.request(
      'POST',
      endpoint,
      typeof body === 'string' ? body : JSON.stringify(body),
      undefined,
      apiHeaders
    );
    return response.json() as Promise<T>;
  }

  private async request(
    method: string,
    endpoint: string,
    body?: BodyInit,
    params?: KeyValueArray,
    headers?: Headers
  ): Promise<Response> {
    const apiHeaders = headers ?? new Headers();
    if (!apiHeaders.has('Authorization') && this.bearerToken) {
      apiHeaders.set('Authorization', `Bearer ${this.bearerToken}`);
    }

    const url = new URL(endpoint, this.url);
    Object.entries(params ?? {}).forEach(([key, value]) => {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    });

    this.logger.verbose(`${method} ${url.toString()}`);

    // alleen fetch zelf in de try: een netwerkfout of ander exception. Een foutstatus van Helios.js wordt daarna
    // apart afgehandeld door handleError, zodat de status en de foutmelding niet verloren gaan
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: apiHeaders,
        body,
        credentials: 'include'
      });
    } catch (error: any) {
      var errorMessage = `API call to ${method} ${url.toString()} failed with an exception: ${error.message}` ;
      this.logger.error(errorMessage, error.stack);

      errorMessage += (body ? `\nBODY:\n${body}` : '') + `\n${error.stack}`;

      const html = buildEmailErrorHtml("Helios error", nl2br(errorMessage));
      await this.googleService.sendHtmlEmail({
          to: process.env.ICT_EMAIL || 'ict@gezc.org',
          subject: 'Helios2Email API Exception',
          html
      });
      throw new HttpException(errorMessage, HttpStatus.INTERNAL_SERVER_ERROR);
    }

    if (!response.ok) {
      await this.handleError(response, url.toString());
    }
    return response;
  }

  // logt een foutstatus van Helios.js, mailt ICT en gooit een HttpException met dezelfde status en melding
  private async handleError(response: Response, url: string): Promise<never> {
    const description = response.headers.get('X-Error-Message') || '';
    const errorMessage = `API call failed with status ${response.status} ${response.statusText} for ${url}. Description: ${description}`;
    this.logger.error(errorMessage);

    const html = buildEmailErrorHtml("Helios error", nl2br(errorMessage));

    await this.googleService.sendHtmlEmail({
        to: process.env.ICT_EMAIL || 'ict@gezc.org',
        subject: 'Helios2Email API Error',
        html
    });

    throw new HttpException(errorMessage, response.status);
  }
}
