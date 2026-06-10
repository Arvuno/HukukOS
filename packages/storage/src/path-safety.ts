import { InvalidKeyError } from './errors.js';

const SAFE_KEY_REGEX = /^[a-zA-Z0-9._/-]+$/;
const MAX_KEY_LEN = 1024;

export function assertSafeKey(key: string): void {
  if (typeof key !== 'string' || key.length === 0) {
    throw new InvalidKeyError('key is empty');
  }
  if (key.length > MAX_KEY_LEN) {
    throw new InvalidKeyError('key too long');
  }
  if (key.startsWith('/')) {
    throw new InvalidKeyError('key must not start with /');
  }
  if (key.includes('..')) {
    throw new InvalidKeyError('key must not contain ..');
  }
  if (!SAFE_KEY_REGEX.test(key)) {
    throw new InvalidKeyError('key has invalid characters');
  }
}
