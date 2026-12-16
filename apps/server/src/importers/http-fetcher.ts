import { BadGatewayException, BadRequestException, Inject, Injectable } from '@nestjs/common';
import { Agent, fetch, type Response } from 'undici';
import { describeFetchError } from '../common/errors.js';
import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/configuration.js';
import { createPublicAgent, PrivateAddressError } from './private-address.js';

const TIMEOUT_MS = 20_000;
const MAX_PAGE_BYTES = 5 * 1024 * 1024;
// Some job board APIs only return the whole board, which can be large.
const MAX_JSON_BYTES = 30 * 1024 * 1024;

// Many job sites serve reduced pages (or nothing) to unknown clients.
const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
};

@Injectable()
export class HttpFetcher {
  private readonly agent: Agent;

  constructor(@Inject(APP_CONFIG) config: Pick<AppConfig, 'allowPrivateImports'>) {
    // Any user can import a URL, so by default the server won't fetch from its own network.
    this.agent = config.allowPrivateImports ? new Agent() : createPublicAgent();
  }

  text(url: string | URL): Promise<string> {
    return this.request(url, 'text/html,application/xhtml+xml', MAX_PAGE_BYTES);
  }

  async json<T>(url: string | URL): Promise<T> {
    const body = await this.request(url, 'application/json', MAX_JSON_BYTES);
    try {
      return JSON.parse(body) as T;
    } catch {
      throw new BadGatewayException(`Expected JSON from ${HttpFetcher.validate(url).hostname}`);
    }
  }

  private async request(url: string | URL, accept: string, maxBytes: number): Promise<string> {
    const target = HttpFetcher.validate(url);
    let response: Response;
    try {
      response = await fetch(target, {
        headers: { ...BROWSER_HEADERS, Accept: accept },
        redirect: 'follow',
        dispatcher: this.agent,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof Error && error.cause instanceof PrivateAddressError) {
        throw new BadRequestException(
          `${error.cause.message}, so it can't be imported. Paste the page instead.`,
        );
      }
      throw new BadGatewayException(
        `Could not reach ${target.hostname}: ${describeFetchError(error)}`,
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(`${target.hostname} responded with ${response.status}`);
    }
    return HttpFetcher.readBody(response, maxBytes);
  }

  /** Reads the body, giving up as soon as it passes the limit rather than buffering it all. */
  private static async readBody(response: Response, maxBytes: number): Promise<string> {
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body ?? []) {
      size += chunk.byteLength;
      if (size > maxBytes) throw new BadGatewayException('The page is too large to import');
      chunks.push(chunk);
    }
    return new TextDecoder().decode(Buffer.concat(chunks));
  }

  private static validate(url: string | URL): URL {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new BadRequestException('Only http and https URLs can be imported');
    }
    return parsed;
  }
}
