import {
  DEFAULT_TIMEZONE,
  getClassDisplayName,
  getEffectiveEnrollmentStatus,
  getEffectiveScheduleStatus,
  getStudentDisplayName,
  getStudentEmail,
} from '../enrollments/utils';
import type {
  ClassEnrollment,
  EnrollmentScheduleSession,
  EnrollmentStatus,
  RescheduleRequestStatus,
} from '../../lib/dashboard/types';

export interface ScheduleSessionEntry {
  enrollmentId: string;
  className: string;
  studentName: string;
  studentEmail: string;
  enrollmentStatus: EnrollmentStatus;
  session: EnrollmentScheduleSession;
  startMs: number;
  dateKey: string;
  isToday: boolean;
  isUpcoming: boolean;
}

export interface RescheduleRequestEntry {
  enrollment: ClassEnrollment;
  studentName: string;
  studentEmail: string;
  className: string;
  status: RescheduleRequestStatus;
  requestedAt: string;
  requestedAtMs: number;
  reason: string;
}

export function getJakartaDateKey(dateMs: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DEFAULT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(dateMs));
  const map = new Map(parts.map((part) => [part.type, part.value]));
  return `${map.get('year')}-${map.get('month')}-${map.get('day')}`;
}

export function dateToDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dateKeyToLocalDate(dateKey: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) {
    return undefined;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function matchesSessionDateRange(
  sessionDateKey: string,
  fromKey?: string,
  toKey?: string,
): boolean {
  const from = fromKey?.trim() || '';
  const to = toKey?.trim() || '';

  if (!from && !to) {
    return true;
  }

  if (!sessionDateKey) {
    return false;
  }

  if (from && !to) {
    return sessionDateKey === from;
  }

  if (!from && to) {
    return sessionDateKey <= to;
  }

  const [start, end] = from <= to ? [from, to] : [to, from];
  return sessionDateKey >= start && sessionDateKey <= end;
}

function parseIsoMs(value?: string | null): number {
  if (!value) {
    return 0;
  }
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

export function flattenEnrollmentSessions(
  enrollments: ClassEnrollment[],
  nowMs = Date.now(),
): ScheduleSessionEntry[] {
  const todayKey = getJakartaDateKey(nowMs);
  const entries: ScheduleSessionEntry[] = [];

  for (const enrollment of enrollments) {
    const effectiveStatus = getEffectiveEnrollmentStatus(enrollment, nowMs);
    const sessions = enrollment.schedule?.sessions ?? [];
    if (sessions.length === 0) {
      continue;
    }

    const className = getClassDisplayName(enrollment);
    const studentName = getStudentDisplayName(enrollment);
    const studentEmail = getStudentEmail(enrollment);

    for (const session of sessions) {
      const startMs = parseIsoMs(session.startsAt);
      const dateKey = startMs > 0 ? getJakartaDateKey(startMs) : '';
      const isToday = Boolean(dateKey) && dateKey === todayKey;
      const isUpcoming =
        startMs >= nowMs &&
        session.status !== 'completed' &&
        session.status !== 'cancelled';

      entries.push({
        enrollmentId: enrollment.id,
        className,
        studentName,
        studentEmail,
        enrollmentStatus: effectiveStatus,
        session,
        startMs,
        dateKey,
        isToday,
        isUpcoming,
      });
    }
  }

  return entries.sort((a, b) => {
    const aActive = a.session.status !== 'completed' && a.session.status !== 'cancelled';
    const bActive = b.session.status !== 'completed' && b.session.status !== 'cancelled';
    if (aActive !== bActive) {
      return aActive ? -1 : 1;
    }
    if (aActive && bActive) {
      return a.startMs - b.startMs;
    }
    return b.startMs - a.startMs;
  });
}

export function getPendingScheduleEnrollments(
  enrollments: ClassEnrollment[],
  nowMs = Date.now(),
): ClassEnrollment[] {
  return enrollments.filter((enrollment) => {
    const effectiveStatus = getEffectiveEnrollmentStatus(enrollment, nowMs);
    const effectiveScheduleStatus = getEffectiveScheduleStatus(enrollment, nowMs);
    return (
      enrollment.payment.status === 'paid' &&
      effectiveStatus === 'confirmed' &&
      effectiveScheduleStatus === 'pending_admin_assignment'
    );
  });
}

export function extractRescheduleRequests(
  enrollments: ClassEnrollment[],
): RescheduleRequestEntry[] {
  const entries: RescheduleRequestEntry[] = [];

  for (const enrollment of enrollments) {
    const request = enrollment.schedule?.rescheduleRequest;
    if (!request) {
      continue;
    }

    entries.push({
      enrollment,
      studentName: getStudentDisplayName(enrollment),
      studentEmail: getStudentEmail(enrollment),
      className: getClassDisplayName(enrollment),
      status: request.status,
      requestedAt: request.requestedAt,
      requestedAtMs: parseIsoMs(request.requestedAt),
      reason: request.reason,
    });
  }

  return entries.sort((a, b) => {
    const aPending = a.status === 'pending_admin_approval';
    const bPending = b.status === 'pending_admin_approval';
    if (aPending !== bPending) {
      return aPending ? -1 : 1;
    }
    return b.requestedAtMs - a.requestedAtMs;
  });
}
