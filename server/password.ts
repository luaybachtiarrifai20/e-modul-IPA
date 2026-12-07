import bcrypt from 'bcryptjs';

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, bcryptRounds());
}

export function verifyPassword(plain: string, hash: string): boolean {
  return bcrypt.compareSync(plain, hash);
}

function bcryptRounds(): number {
  const raw = Number(process.env.BCRYPT_ROUNDS ?? 10);
  return Number.isFinite(raw) && raw >= 4 && raw <= 15 ? raw : 10;
}
