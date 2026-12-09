import { ref } from 'vue';
import type { ApiResult, User } from '@qiandao/contracts';

export const currentUser = ref<User | null>(null);
export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'X-QianDao-Request': '1' };
  const data =
    body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body);
  if (typeof data === 'string') headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/v1' + path, {
    method,
    headers,
    body: data,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const result = (await response.json()) as ApiResult<T>;
  if (response.status === 401) currentUser.value = null;
  if (!response.ok || result.error)
    throw new ApiError(result.error?.code ?? 'HTTP_ERROR', result.error?.message ?? '请求失败');
  return result.data as T;
}
export async function downloadReport(ids: string[]) {
  const response = await fetch('/api/v1/reports/export', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-QianDao-Request': '1' },
    body: JSON.stringify({ sessionIds: ids }),
  });
  if (!response.ok) {
    if (response.status === 401) currentUser.value = null;
    const result = (await response.json()) as ApiResult<never>;
    throw new ApiError(result.error?.code ?? 'HTTP_ERROR', result.error?.message ?? '导出失败');
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = 'attendance.xlsx';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const dateTime = (value?: string) =>
  value
    ? new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(value))
    : '—';
export const statusLabel: Record<string, string> = {
  pending: '待定',
  present: '已到',
  leave: '请假',
  absent: '缺勤',
  approved: '已批准',
  rejected: '已驳回',
  cancelled: '已取消',
};
/** Leave-request decisions are a separate concept from attendance status. */
export const leaveStatusLabel: Record<string, string> = {
  pending: '待审批',
  approved: '已批准',
  rejected: '已驳回',
  cancelled: '已取消',
};
export const errorText = (error: unknown) => {
  const messages: Record<string, string> = {
    QR_TOKEN_INVALID: '二维码无效或已过期，请重新扫描。',
    CHECK_IN_CLOSED: '签到未开启或已经结束。',
    NOT_PARTICIPANT: '你不是本场自习的参与者。',
    ATTENDANCE_CONFLICT: '当前考勤状态不允许此操作。',
    AUTH_REQUIRED: '登录已过期，请重新登录。',
    FORBIDDEN: '没有操作权限。',
    MAKEUP_INELIGIBLE: '当前自习不符合补自习条件。',
    MAKEUP_EXISTS: '已经提交过补自习凭证。',
    IMAGE_FORMAT: '只接受 JPEG、PNG、WebP 图片。',
    IMAGE_BUDGET: '图片容量不足，请联系管理员。',
    LEAVE_EXISTS: '已有有效或待审批的请假申请。',
  };
  return error instanceof ApiError
    ? (messages[error.code] ?? error.message)
    : error instanceof Error
      ? error.message
      : '操作失败，请重试。';
};
