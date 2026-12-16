import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Absolute path of the server package (apps/server), independent of the working directory. */
export const SERVER_ROOT = path.resolve(fileURLToPath(import.meta.url), '../../..');

export interface AppConfig {
  /** Set at image build time from the release tag. */
  version: string;
  port: number;
  /** One of fatal, error, warn, log, debug or verbose. */
  logLevel: string;
  host: string;
  dataDir: string;
  /**
   * Express's "trust proxy": whose X-Forwarded-* headers to believe. Trusting everyone would let
   * clients make up their IP address and so avoid the sign-in rate limit.
   */
  trustProxy: boolean | number | string;
  /** Lets imports fetch pages from private network addresses. */
  allowPrivateImports: boolean;
  staticDir: string;
  /**
   * The password from the single-user version. Only used to confirm the first-run setup of an
   * upgraded instance, so that whoever reaches it first can't claim the existing data.
   */
  legacyPassword: string | undefined;
  ai: {
    provider: string | undefined;
    model: string | undefined;
    apiKey: string | undefined;
    baseUrl: string | undefined;
  };
  /** The JobSpy service used by the Find jobs page (see apps/jobspy). */
  search: {
    baseUrl: string | undefined;
    apiKey: string | undefined;
  };
}

/** Reverse proxies normally reach Jobify from the same machine or network. */
const DEFAULT_TRUST_PROXY = 'loopback, linklocal, uniquelocal';

function parseTrustProxy(value: string | undefined): boolean | number | string {
  const setting = value?.trim();
  if (!setting) return DEFAULT_TRUST_PROXY;
  if (setting === 'true' || setting === 'false') return setting === 'true';
  return /^\d+$/.test(setting) ? Number(setting) : setting;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    version: env.JOBIFY_VERSION || 'dev',
    port: Number(env.PORT ?? 3000),
    logLevel: env.LOG_LEVEL || 'log',
    host: env.HOST ?? '0.0.0.0',
    dataDir: path.resolve(env.DATA_DIR ?? path.join(SERVER_ROOT, 'data')),
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
    allowPrivateImports: env.IMPORT_ALLOW_PRIVATE === 'true',
    staticDir: path.resolve(env.STATIC_DIR ?? path.join(SERVER_ROOT, '../web/dist')),
    legacyPassword: env.JOBIFY_PASSWORD || undefined,
    ai: {
      provider: env.AI_PROVIDER || undefined,
      model: env.AI_MODEL || undefined,
      apiKey: env.AI_API_KEY || undefined,
      baseUrl: env.AI_BASE_URL || undefined,
    },
    search: {
      baseUrl: env.JOBSPY_URL || undefined,
      apiKey: env.JOBSPY_API_KEY || undefined,
    },
  };
}
