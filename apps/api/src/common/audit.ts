import type { Prisma } from '../generated/prisma/client.js';
import type { Tx } from './prisma.service.js';

/** Ghi nhật ký trong cùng giao dịch với thay đổi, nên không thể có thay đổi mà thiếu nhật ký. */
export const audit = (tx: Tx, actorId: string, action: string, target: string, detail: Prisma.InputJsonObject) => tx.auditLog.create({ data: { actorId, action, target, detail } });
