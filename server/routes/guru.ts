import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { asyncHandler, HttpError } from '../http';
import { requireAuth, requireRole } from '../middleware/auth';
import { logAudit } from '../audit';
import { summarizeState } from '../progress';
import type { GradesRow, UserRow } from '../types';

export const guruRouter = Router();

guruRouter.use(requireAuth, requireRole('guru', 'superadmin'));

interface StudentJoinRow {
  id: string;
  name: string;
  email: string;
  class_name: string | null;
  group_name: string | null;
  group_members: string | null;
  is_active: number;
  last_login_at: string | null;
  state_json: string | null;
  state_updated_at: string | null;
  lkpd: number | null;
  eksperimen: number | null;
  produk: number | null;
  presentasi: number | null;
  appreciation_note: string | null;
  guidance: string | null;
}

const STUDENT_QUERY = `
  SELECT u.id, u.name, u.email, u.class_name, u.group_name, u.group_members,
         u.is_active, u.last_login_at,
         m.state_json, m.updated_at AS state_updated_at,
         g.lkpd, g.eksperimen, g.produk, g.presentasi, g.appreciation_note, g.guidance
  FROM users u
  LEFT JOIN module_states m ON m.user_id = u.id
  LEFT JOIN grades g ON g.student_id = u.id
  WHERE u.role = 'siswa'
`;

function mapStudent(row: StudentJoinRow) {
  const progress = summarizeState(row.state_json);
  const grades = {
    lkpd: row.lkpd ?? 0,
    eksperimen: row.eksperimen ?? 0,
    produk: row.produk ?? 0,
    presentasi: row.presentasi ?? 0,
  };
  const average = Math.round(
    (grades.lkpd + grades.eksperimen + grades.produk + grades.presentasi) / 4,
  );

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    className: row.class_name,
    groupName: row.group_name,
    groupMembers: row.group_members,
    isActive: row.is_active === 1,
    lastLoginAt: row.last_login_at,
    progress,
    grades,
    average,
    appreciationNote: row.appreciation_note ?? '',
    guidance: row.guidance ?? '',
    stateUpdatedAt: row.state_updated_at,
  };
}

guruRouter.get(
  '/students',
  asyncHandler(async (req, res) => {
    const className = typeof req.query.className === 'string' ? req.query.className : '';
    const rows = db
      .prepare(`${STUDENT_QUERY} ORDER BY u.class_name, u.name`)
      .all() as StudentJoinRow[];

    const students = rows
      .map(mapStudent)
      .filter((student) => (className ? student.className === className : true));

    const classes = [...new Set(rows.map((row) => row.class_name).filter(Boolean))] as string[];

    res.json({ students, classes });
  }),
);

guruRouter.get(
  '/students/:id',
  asyncHandler(async (req, res) => {
    const row = db.prepare(`${STUDENT_QUERY} AND u.id = ?`).get(req.params.id) as
      | StudentJoinRow
      | undefined;
    if (!row) throw new HttpError(404, 'Siswa tidak ditemukan.');

    const stateRow = db
      .prepare('SELECT state_json FROM module_states WHERE user_id = ?')
      .get(req.params.id) as { state_json: string } | undefined;

    res.json({
      student: mapStudent(row),
      state: stateRow ? JSON.parse(stateRow.state_json) : null,
    });
  }),
);

const gradeSchema = z.object({
  lkpd: z.number().int().min(0).max(100),
  eksperimen: z.number().int().min(0).max(100),
  produk: z.number().int().min(0).max(100),
  presentasi: z.number().int().min(0).max(100),
  appreciationNote: z.string().max(2000).optional().default(''),
});

guruRouter.put(
  '/students/:id/grades',
  asyncHandler(async (req, res) => {
    const teacher = req.user as UserRow;
    const payload = gradeSchema.parse(req.body);
    const now = new Date().toISOString();

    const exists = db
      .prepare("SELECT id FROM users WHERE id = ? AND role = 'siswa'")
      .get(req.params.id) as { id: string } | undefined;
    if (!exists) throw new HttpError(404, 'Siswa tidak ditemukan.');

    db.prepare(
      `INSERT INTO grades (student_id, lkpd, eksperimen, produk, presentasi, appreciation_note, guidance, updated_at, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, '', ?, ?)
       ON CONFLICT(student_id) DO UPDATE SET
         lkpd = excluded.lkpd,
         eksperimen = excluded.eksperimen,
         produk = excluded.produk,
         presentasi = excluded.presentasi,
         appreciation_note = excluded.appreciation_note,
         updated_at = excluded.updated_at,
         updated_by = excluded.updated_by`,
    ).run(
      req.params.id,
      payload.lkpd,
      payload.eksperimen,
      payload.produk,
      payload.presentasi,
      payload.appreciationNote,
      now,
      teacher.id,
    );

    logAudit({
      actorId: teacher.id,
      actorEmail: teacher.email,
      action: 'guru.update_grades',
      target: String(req.params.id),
      detail: `LKPD ${payload.lkpd}, Eksperimen ${payload.eksperimen}, Produk ${payload.produk}, Presentasi ${payload.presentasi}`,
    });

    res.json({ message: 'Nilai rubrik berhasil disimpan.' });
  }),
);

const guidanceSchema = z.object({ guidance: z.string().min(1).max(2000) });

guruRouter.put(
  '/students/:id/guidance',
  asyncHandler(async (req, res) => {
    const teacher = req.user as UserRow;
    const { guidance } = guidanceSchema.parse(req.body);
    const now = new Date().toISOString();

    const existing = db
      .prepare('SELECT student_id FROM grades WHERE student_id = ?')
      .get(req.params.id) as { student_id: string } | undefined;

    if (existing) {
      db.prepare(
        'UPDATE grades SET guidance = ?, updated_at = ?, updated_by = ? WHERE student_id = ?',
      ).run(guidance, now, teacher.id, req.params.id);
    } else {
      db.prepare(
        `INSERT INTO grades (student_id, lkpd, eksperimen, produk, presentasi, appreciation_note, guidance, updated_at, updated_by)
         VALUES (?, 0, 0, 0, 0, '', ?, ?, ?)`,
      ).run(req.params.id, guidance, now, teacher.id);
    }

    logAudit({
      actorId: teacher.id,
      actorEmail: teacher.email,
      action: 'guru.send_guidance',
      target: String(req.params.id),
    });

    res.json({ message: 'Arahan bimbingan terkirim ke siswa.' });
  }),
);

guruRouter.get(
  '/grades',
  asyncHandler(async (_req, res) => {
    const rows = db.prepare('SELECT * FROM grades').all() as GradesRow[];
    res.json({ grades: rows });
  }),
);

