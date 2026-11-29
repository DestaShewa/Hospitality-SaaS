import 'server-only';
import {
  parseAuthEnv,
  parseServerEnv,
  type AuthEnv,
  type ServerEnv,
} from './env-schema';

let cachedServerEnv: ServerEnv | null = null;
let cachedAuthEnv: AuthEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedServerEnv) {
    return cachedServerEnv;
  }

  cachedServerEnv = parseServerEnv(process.env);
  return cachedServerEnv;
}

export function getAuthEnv(): AuthEnv {
  if (cachedAuthEnv) {
    return cachedAuthEnv;
  }

  cachedAuthEnv = parseAuthEnv(process.env);
  return cachedAuthEnv;
}
