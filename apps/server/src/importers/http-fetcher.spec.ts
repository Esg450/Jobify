import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { BadRequestException } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HttpFetcher } from './http-fetcher.js';
import { isPrivateAddress } from './private-address.js';

describe('isPrivateAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.31.0.1',
    '192.168.1.20',
    '169.254.169.254',
    '100.100.0.1',
    '0.0.0.0',
    '::',
    '::1',
    'fd00::1',
    'fe80::1',
    '::ffff:192.168.0.1',
    '::ffff:7f00:1',
  ])('refuses %s', (address) => expect(isPrivateAddress(address)).toBe(true));

  it.each(['1.1.1.1', '172.32.0.1', '2606:4700::1111', '::ffff:1.1.1.1', 'example.com'])(
    'allows %s',
    (address) => expect(isPrivateAddress(address)).toBe(false),
  );
});

describe('HttpFetcher', () => {
  let server: Server;
  let port: number;
  let requests = 0;

  beforeAll(async () => {
    server = createServer((request, response) => {
      requests++;
      if (request.url === '/redirect') {
        response.writeHead(302, { Location: '/page' }).end();
      } else if (request.url === '/endless') {
        const chunk = Buffer.alloc(1024 * 1024, 'a');
        const send = () => {
          while (!response.destroyed && response.write(chunk));
        };
        response.on('drain', send);
        send();
      } else {
        response.end('<h1>Zoë</h1>');
      }
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = (server.address() as AddressInfo).port;
  });

  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  it.each(['127.0.0.1', 'localhost', '2130706433', '[::ffff:127.0.0.1]'])(
    'never connects to a private address given as %s',
    async (host) => {
      requests = 0;
      const fetcher = new HttpFetcher({ allowPrivateImports: false });
      await expect(fetcher.text(`http://${host}:${port}/page`)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(requests).toBe(0);
    },
  );

  it('fetches private addresses and follows redirects when allowed', async () => {
    const fetcher = new HttpFetcher({ allowPrivateImports: true });
    await expect(fetcher.text(`http://127.0.0.1:${port}/redirect`)).resolves.toBe('<h1>Zoë</h1>');
  });

  it('stops reading a page that is too large', async () => {
    const fetcher = new HttpFetcher({ allowPrivateImports: true });
    await expect(fetcher.text(`http://127.0.0.1:${port}/endless`)).rejects.toThrow('too large');
  });
});
