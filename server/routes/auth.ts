import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db';
import { asyncHandler, HttpError } from '../http';
import { hashPassword, verifyPassword } from '../password';
import { logAudit } from '../audit';
import { requireAuth, signToken } from '../middleware/auth';
import { toPublicUser, type UserRow } from '../types';
import { demoCredentials } from '../seed';
import { findClassByCode, findSchoolByCode } from '../schools';
import { ensureGroup, normalizeMembers } from '../groups';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
      | UserRow
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      logAudit({ actorEmail: email, action: 'auth.login_failed', detail: 'Password salah / email tidak terdaftar' });
      throw new HttpError(401, 'Email atau password salah.');
    }

    if (user.approval_status === 'pending') {
      logAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'auth.login_pending',
        detail: 'Akun menunggu persetujuan super admin',
      });
      throw new HttpError(
        403,
        'Akun Anda masih menunggu persetujuan super admin. Silakan coba lagi setelah disetujui.',
      );
    }

    if (user.approval_status === 'rejected') {
      logAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'auth.login_rejected',
        detail: 'Pendaftaran ditolak administrator',
      });
      throw new HttpError(
        403,
        'Pendaftaran akun Anda ditolak administrator. Hubungi pihak sekolah untuk informasi lanjut.',
      );
    }

    if (user.is_active !== 1) {
      logAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'auth.login_blocked',
        detail: 'Akun nonaktif',
      });
      throw new HttpError(403, 'Akun Anda dinonaktifkan. Hubungi administrator.');
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now, user.id);
    logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'auth.login',
      target: user.role,
      detail: `Login berhasil sebagai ${user.role}`,
    });

    const token = signToken({ sub: user.id, role: user.role, email: user.email });
    res.json({ token, user: toPublicUser({ ...user, last_login_at: now }) });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: toPublicUser(req.user as UserRow) });
  }),
);

/**
 * Pendaftaran mandiri untuk siswa & guru.
 * Peran `superadmin` sengaja tidak diizinkan — akun admin hanya dibuat oleh
 * super admin lain melalui konsol admin.
 */
const registerSchema = z.object({
  name: z.string().trim().min(3, 'Nama minimal 3 karakter.').max(120, 'Nama terlalu panjang.'),
  email: z.string().trim().toLowerCase().email('Format email tidak valid.'),
  password: z.string().min(8, 'Password minimal 8 karakter.').max(72, 'Password terlalu panjang.'),
  role: z.enum(['siswa', 'guru'], {
    message: 'Pendaftaran hanya untuk siswa atau guru.',
  }),
  schoolCode: z.string().trim().max(30).optional().default(''),
  classCode: z.string().trim().max(30).optional().default(''),
  groupName: z.string().trim().max(120).optional().default(''),
  groupMembers: z.string().trim().max(400).optional().default(''),
});

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const payload = registerSchema.parse(req.body);

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(payload.email) as
      | { id: string }
      | undefined;
    if (existing) {
      throw new HttpError(
        409,
        'Email sudah terdaftar. Silakan masuk atau gunakan email lain.',
      );
    }

    let schoolId: string | null = null;
    let classId: string | null = null;
    let className: string | null = null;
    let groupName: string | null = null;
    let groupMembers: string | null = null;

    if (payload.role === 'guru') {
      if (!payload.schoolCode.trim()) {
        throw new HttpError(400, 'Kode sekolah wajib diisi untuk pendaftaran guru.');
      }
      const school = findSchoolByCode(payload.schoolCode);
      if (!school || school.is_active !== 1) {
        throw new HttpError(400, 'Kode sekolah tidak ditemukan atau sekolah tidak aktif.');
      }
      schoolId = school.id;
    } else {
      if (!payload.classCode.trim()) {
        throw new HttpError(400, 'Kode kelas wajib diisi untuk pendaftaran siswa.');
      }
      const cls = findClassByCode(payload.classCode);
      if (!cls || cls.school_active !== 1) {
        throw new HttpError(400, 'Kode kelas tidak ditemukan atau kelas tidak aktif.');
      }
      schoolId = cls.school_id;
      classId = cls.id;
      className = cls.name;
      groupName = payload.groupName || null;
      groupMembers = payload.groupMembers || null;
    }

    const id = randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO users (id, email, password_hash, name, role, school_id, class_id, class_name, group_name, group_members, is_active, approval_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'pending', ?)`,
    ).run(
      id,
      payload.email,
      hashPassword(payload.password),
      payload.name,
      payload.role,
      schoolId,
      classId,
      className,
      groupName,
      groupMembers,
      now,
    );

    logAudit({
      actorId: id,
      actorEmail: payload.email,
      action: 'auth.register',
      target: payload.role,
      detail: `Pendaftaran akun baru sebagai ${payload.role} (menunggu persetujuan super admin)`,
    });

    if (payload.role === 'siswa' && schoolId && classId && groupName) {
      let members = normalizeMembers(groupMembers);
      if (!members.toLowerCase().includes(payload.name.toLowerCase())) {
        members = normalizeMembers([payload.name, members]);
      }
      ensureGroup(schoolId, classId, groupName, members);
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow;

    // Akun hasil pendaftaran belum bisa dipakai: super admin harus menyetujui dulu.
    res.status(201).json({
      user: toPublicUser(user),
      requiresApproval: true,
      message:
        'Pendaftaran berhasil dikirim. Akun Anda menunggu persetujuan super admin sebelum dapat digunakan.',
    });
  }),
);

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Password lama wajib diisi.'),
  newPassword: z.string().min(8, 'Password baru minimal 8 karakter.'),
});

authRouter.post(
  '/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = passwordSchema.parse(req.body);
    const user = req.user as UserRow;

    if (!verifyPassword(currentPassword, user.password_hash)) {
      throw new HttpError(400, 'Password lama tidak sesuai.');
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      hashPassword(newPassword),
      user.id,
    );
    logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'auth.change_password',
      target: user.email,
    });

    res.json({ message: 'Password berhasil diperbarui.' });
  }),
);

authRouter.get(
  '/demo-accounts',
  asyncHandler(async (_req, res) => {
    if (process.env.DEMO_MODE === 'false') {
      res.json({ accounts: [] });
      return;
    }
    res.json({ accounts: demoCredentials() });
  }),
);
