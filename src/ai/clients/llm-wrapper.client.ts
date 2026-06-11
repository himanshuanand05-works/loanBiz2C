import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { randomUUID } from 'crypto';

export interface LlmQueryResponse {
  response?: string;
  result?: string;
  text?: string;
  [key: string]: unknown;
}

@Injectable()
export class LlmWrapperClient {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async query(prompt: string, traceId = randomUUID()): Promise<string> {
    const baseUrl = this.configService.get<string>(
      'LLM_WRAPPER_URL',
      'https://llm-wrapper-741152993481.asia-south1.run.app',
    );
    const token = this.configService.get<string>('LLM_WRAPPER_TOKEN', '');

    const response = await firstValueFrom(
      this.httpService.post<LlmQueryResponse>(
        `${baseUrl}/llm/query`,
        {
          prompt,
          metadata: {
            client: 'pricing-engine',
            traceId,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        },
      ),
    );

    const data = response.data;
    if (typeof data === 'string') {
      return data;
    }

    if (typeof data.response === 'string') {
      return data.response;
    }
    if (typeof data.result === 'string') {
      return data.result;
    }
    if (typeof data.text === 'string') {
      return data.text;
    }

    return JSON.stringify(data);
  }
}
