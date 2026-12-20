import { env } from './env.js';

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'currentpassword',
  'newpassword',
  'token',
  'sessiontoken',
  'tokenhash',
  'csrftoken',
  'secret',
  'mfasecret',
  'mfasecretencrypted',
  'apisecret',
  'api_secret',
  'apikey',
  'api_key',
  'authorization',
  'cookie',
  'set-cookie',
  'smtp_pass',
  'pass',
  'email',
  'phone',
  'message',
  'captchatoken'
]);

function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      ...(env.isProduction ? {} : { stack: value.stack })
    };
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactValue(v, depth + 1);
    }
  }
  return out;
}

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

function emit(level: LogLevel, msg: string, meta?: Record<string, unknown>): void {
  if (env.isTest && level !== 'error') return;
  const entry = {
    ts: new Date().toISOString(),
    level,
    msg,
    ...(meta ? { meta: redactValue(meta) } : {})
  };
  const serialized = JSON.stringify(entry);
  if (level === 'error') {
    console.error(serialized);
  } else if (level === 'warn') {
    console.warn(serialized);
  } else {
    console.log(serialized);
  }
}

export const logger = {
  info: (msg: string, meta?: Record<string, unknown>) => emit('info', msg, meta),
  warn: (msg: string, meta?: Record<string, unknown>) => emit('warn', msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => emit('error', msg, meta),
  debug: (msg: string, meta?: Record<string, unknown>) => emit('debug', msg, meta)
};
