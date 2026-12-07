import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { db } from '../db';
import { HttpError } from '../http';
import type { AuthPayload, Role, UserRow } from '../types';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthPayload;
      user?: UserRow;
    }
  }
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new HttpError(401, 'Token autentikasi tidak ditemukan.');
    }

    let payload: AuthPayload;
    try {
      payload = jwt.verify(token, config.jwtSecret) as AuthPayload;
    } catch {
      throw new HttpError(401, 'Sesi berakhir atau token tidak valid. Silakan login kembali.');
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub) as
      | UserRow
      | undefined;

    if (!user) throw new HttpError(401, 'Akun tidak ditemukan.');
    if (user.approval_status === 'pending') {
      throw new HttpError(403, 'Akun Anda masih menunggu persetujuan super admin.');
    }
    if (user.approval_status === 'rejected') {
      throw new HttpError(403, 'Pendaftaran akun Anda ditolak. Hubungi administrator sekolah.');
    }
    if (user.is_active !== 1) throw new HttpError(403, 'Akun Anda sedang dinonaktifkan.');

    req.auth = { sub: user.id, role: user.role, email: user.email };
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new HttpError(401, 'Belum terautentikasi.'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new HttpError(403, 'Anda tidak memiliki akses ke sumber daya ini.'));
      return;
    }
    next();
  };
}
