import ExcelJS from 'exceljs';
import type { StudyService } from '../../domain/study-service.ts';

export async function exportWorkbook(report: ReturnType<StudyService['report']>) {
  const workbook = new ExcelJS.Workbook();
  const summary = workbook.addWorksheet('Attendance Summary');
  const detail = workbook.addWorksheet('Attendance Details');
  summary.addRow([
    'Student Number',
    'Name',
    ...report.sessions.map((s) => s.title + ' (' + s.startAt + ')'),
    'Present Count',
    'Leave Count',
    'Absent Count',
    'Pending Count',
    'Makeup Submission Count',
  ]);
  const users = new Map(report.rows.map((row) => [row.user.id, row.user]));
  for (const user of users.values()) {
    const rows = report.rows.filter((row) => row.user.id === user.id);
    summary.addRow([
      user.studentNo,
      user.name,
      ...report.sessions.map(
        (session) => rows.find((r) => r.session.id === session.id)?.attendance.status ?? 'N/A',
      ),
      ...(['present', 'leave', 'absent', 'pending'] as const).map(
        (status) => rows.filter((r) => r.attendance.status === status).length,
      ),
      rows.filter((row) => row.makeup?.effective).length,
    ]);
  }
  detail.addRow([
    'Study Session',
    'Date (UTC)',
    'Start (UTC)',
    'End (UTC)',
    'Student Number',
    'Name',
    'Attendance Status',
    'Check-in Time (UTC)',
    'Leave Status',
    'Leave Reason',
    'Makeup Status',
    'Makeup Time (UTC)',
  ]);
  for (const row of report.rows)
    detail.addRow([
      row.session.title,
      row.session.startAt.slice(0, 10),
      row.session.startAt,
      row.session.endAt,
      row.user.studentNo,
      row.user.name,
      row.attendance.status,
      row.attendance.checkedInAt ?? '',
      row.leave
        ? row.leave.status +
          (row.leave.status === 'approved' && !row.leave.effective ? ' (historical)' : '')
        : '',
      row.leave?.reason ?? '',
      row.makeup?.effective ? 'received' : '',
      row.makeup?.submittedAt ?? '',
    ]);
  for (const sheet of [summary, detail]) {
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.columns.forEach((column) => {
      column.width = 24;
    });
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
