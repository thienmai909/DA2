import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const N = 2 ** 16, r = 8, p = 1;

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize('NFKC'), salt, 32, { N, r, p, maxmem: 256 * N * r }, (e, key) => (e ? reject(e) : resolve(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}:${(await derive(password, salt)).toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [salt, key] = stored.split(':').map((s) => Buffer.from(s, 'base64'));
  if (!salt || key?.length !== 32) return false;
  return timingSafeEqual(await derive(password, salt), key);
}
