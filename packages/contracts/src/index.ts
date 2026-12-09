import { z } from 'zod';

export const id = z.string().uuid();
export const userId = z.string().min(1).max(64);
export const attendanceStatus = z.enum(['pending', 'present', 'leave', 'absent']);
export const correctionStatus = z.enum(['present', 'leave', 'absent']);
export const sessionInput = z
  .object({
    title: z.string().trim().min(1).max(100),
    startAt: z.string().datetime({ offset: true }),
    endAt: z.string().datetime({ offset: true }),
    checkInStartAt: z.string().datetime({ offset: true }),
    checkInEndAt: z.string().datetime({ offset: true }),
  })
  .strict();
export const loginInput = z.object({ userId }).strict();
export const checkInInput = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
export const leaveInput = z
  .object({ sessionId: id, reason: z.string().trim().min(1).max(500) })
  .strict();
export const reviewInput = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    comment: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((value) => value.decision !== 'rejected' || !!value.comment, {
    message: 'Rejection requires a reason',
  });
export const correctionInput = z
  .object({
    status: correctionStatus,
    reason: z.string().trim().min(1).max(500),
  })
  .strict();
export const reportInput = z.object({ sessionIds: z.array(id).min(1).max(100) }).strict();
export const promotionInput = z.object({ role: z.literal('admin') }).strict();

export type AttendanceStatus = z.infer<typeof attendanceStatus>;
export type SessionInput = z.infer<typeof sessionInput>;
export type User = { id: string; studentNo: string; name: string; role: 'student' | 'admin' };
export type StudySession = SessionInput & {
  id: string;
  checkInEnabled: boolean;
  participantIds: string[];
  createdBy: string;
  createdAt: string;
};
export type AttendanceRecord = {
  id: string;
  sessionId: string;
  userId: string;
  status: AttendanceStatus;
  checkedInAt?: string;
  updatedAt: string;
  updatedBy?: string;
};
export type LeaveRequest = {
  id: string;
  sessionId: string;
  userId: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  effective: boolean;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewComment?: string;
};
export type MakeupRecord = {
  id: string;
  sessionId: string;
  userId: string;
  imageIds: string[];
  submittedAt: string;
  leaveId: string;
  effective: boolean;
};
export type AttendanceCorrection = {
  id: string;
  sessionId: string;
  userId: string;
  operatorId: string;
  previousStatus: AttendanceStatus;
  newStatus: AttendanceStatus;
  reason: string;
  createdAt: string;
};
export type ApiResult<T> =
  { data: T; error: null } | { data: null; error: { code: string; message: string } };
