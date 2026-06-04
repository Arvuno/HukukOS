import argon2 from 'argon2';

/**
 * Hash a plaintext password using Argon2id.
 * Parameters chosen for production (m=64MB, t=3, p=4 per OWASP 2024 guidance).
 */
export async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, {
    type: argon2.argon2id,
    memoryCost: 64 * 1024,
    timeCost: 3,
    parallelism: 4,
  });
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}
