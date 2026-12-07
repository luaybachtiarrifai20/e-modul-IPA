import { randomUUID } from 'node:crypto';
import { db } from './db';
import type { AuditLogRow } from './types';

export function logAudit(input: {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  target?: string | null;
  detail?: string | null;
}): void {
  db.prepare(
    `INSERT INTO audit_logs (id, actor_id, actor_email, action, target, detail, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    randomUUID(),
    input.actorId ?? null,
    input.actorEmail ?? null,
    input.action,
    input.target ?? null,
    input.detail ?? null,
    new Date().toISOString(),
  );
}

export function listAuditLogs(limit = 50): AuditLogRow[] {
  return db
    .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?')
    .all(Math.min(Math.max(limit, 1), 500)) as AuditLogRow[];
}
