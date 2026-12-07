import { describe, expect, it } from 'vitest';
import {
  extractRescheduleRequests,
  flattenEnrollmentSessions,
  getPendingScheduleEnrollments,
  matchesSessionDateRange,
} from './utils';
import type { ClassEnrollment } from '../../lib/dashboard/types';

function createEnrollment(overrides: Partial<ClassEnrollment> = {}): ClassEnrollment {
  return {
    id: 'enr-1',
    uid: 'user-1',
    classId: 'cls-1',
    classSlug: 'mandarin-basic',
    status: 'confirmed',
    reason: 'Belajar Mandarin',
    studentSnapshot: {
      uid: 'user-1',
      fullName: 'Budi Santoso',
      email: 'budi@example.com',
    },
    classSnapshot: {
      id: 'cls-1',
      slug: 'mandarin-basic',
      name: { id: 'Mandarin Dasar', en: 'Basic Mandarin', zh: '' },
      displayName: 'Mandarin Dasar',
      type: 'private',
      level: 'Beginner',
      price: 500000,
      discountPrice: null,
      selectedPrice: 500000,
      totalSessions: 2,
      sessionDurationMinutes: 60,
    },
    payment: {
      method: 'manual',
      status: 'paid',
      amount: 500000,
      currency: 'IDR',
      reviewedAt: '2026-12-06T09:00:00.000Z',
      reviewedBy: 'admin-1',
      manual: {
        bankName: 'BSI',
        accountNumber: '7359003662',
        accountHolderName: 'PT SLANG TECH INDONESIA',
        proofUrl: 'https://pub-4100a91369d84c2e86aebe695fec110b.r2.dev/proof.jpg',
        proofFileName: 'proof.jpg',
        proofContentType: 'image/jpeg',
        proofSize: 12000,
        uploadedAt: '2026-12-06T08:00:00.000Z',
        uploadResponse: '{}',
      },
      gateway: null,
    },
    schedule: {
      status: 'assigned',
      timezone: 'Asia/Jakarta',
      assignedAt: '2026-12-06T10:00:00.000Z',
      assignedBy: 'admin-1',
      startDate: '2026-12-07T02:00:00.000Z',
      sessions: [
        {
          id: 'sess-1',
          sessionNumber: 1,
          title: 'Pengenalan Nada',
          startsAt: '2026-12-07T02:00:00.000Z',
          endsAt: '2026-12-07T03:00:00.000Z',
          timezone: 'Asia/Jakarta',
          teacherName: 'Laoshi Mei',
          locationType: 'online',
          locationLabel: 'Zoom',
          meetingUrl: 'https://zoom.us/j/123',
          status: 'scheduled',
          notes: '',
          materials: [
            {
              id: 'mat-1',
              title: 'Modul Nada 1',
              type: 'file',
              url: 'https://pub-4100a91369d84c2e86aebe695fec110b.r2.dev/session-materials/a.pdf',
              createdAt: '2026-12-07T01:00:00.000Z',
              createdByRole: 'teacher',
              createdByName: 'Laoshi Mei',
            },
          ],
        },
        {
          id: 'sess-2',
          sessionNumber: 2,
          title: 'Percakapan Dasar',
          startsAt: '2026-12-05T02:00:00.000Z',
          endsAt: '2026-12-05T03:00:00.000Z',
          timezone: 'Asia/Jakarta',
          teacherName: 'Laoshi Mei',
          locationType: 'online',
          locationLabel: 'Zoom',
          meetingUrl: 'https://zoom.us/j/123',
          status: 'completed',
          notes: '',
        },
      ],
      rescheduleRequest: {
        id: 'req-1',
        status: 'pending_admin_approval',
        requestedBy: 'user-1',
        requestedAt: '2026-12-07T01:30:00.000Z',
        targetSessionId: 'sess-1',
        reason: 'Ada urusan keluarga',
        preferredSlots: [{ startsAt: '2026-12-08T02:00:00.000Z', timezone: 'Asia/Jakarta' }],
      },
    },
    createdAt: '2026-12-06T07:00:00.000Z',
    updatedAt: '2026-12-07T01:30:00.000Z',
    ...overrides,
  };
}

describe('admin schedule and requests helpers', () => {
  it('flattens sessions, flags today in Jakarta timezone, and sorts active sessions first', () => {
    const nowMs = new Date('2026-12-07T01:00:00.000Z').getTime();
    const entries = flattenEnrollmentSessions([createEnrollment()], nowMs);

    expect(entries).toHaveLength(2);
    expect(entries[0].session.id).toBe('sess-1');
    expect(entries[0].isToday).toBe(true);
    expect(entries[0].isUpcoming).toBe(true);
    expect(entries[1].session.id).toBe('sess-2');
    expect(entries[1].isUpcoming).toBe(false);
  });

  it('finds paid confirmed enrollments awaiting schedule assignment', () => {
    const pendingEnrollment = createEnrollment({
      id: 'enr-pending',
      schedule: {
        status: 'pending_admin_assignment',
        timezone: 'Asia/Jakarta',
        assignedAt: null,
        assignedBy: null,
        startDate: null,
        sessions: [],
        rescheduleRequest: null,
      },
    });
    const assignedEnrollment = createEnrollment({ id: 'enr-assigned' });

    const pending = getPendingScheduleEnrollments([pendingEnrollment, assignedEnrollment]);
    expect(pending.map((item) => item.id)).toEqual(['enr-pending']);
  });

  it('extracts reschedule requests with pending items prioritized first', () => {
    const pendingReq = createEnrollment({ id: 'enr-pending-req' });
    const approvedReq = createEnrollment({
      id: 'enr-approved-req',
      schedule: {
        ...createEnrollment().schedule!,
        rescheduleRequest: {
          id: 'req-2',
          status: 'approved',
          requestedBy: 'user-2',
          requestedAt: '2026-12-07T05:00:00.000Z',
          targetSessionId: 'sess-1',
          reason: 'Ganti jam',
          preferredSlots: [],
        },
      },
    });

    const requests = extractRescheduleRequests([approvedReq, pendingReq]);
    expect(requests.map((item) => item.enrollment.id)).toEqual([
      'enr-pending-req',
      'enr-approved-req',
    ]);
  });

  it('filters sessions accurately by single date and inclusive date range', () => {
    expect(matchesSessionDateRange('2026-12-07')).toBe(true);
    expect(matchesSessionDateRange('2026-12-07', '2026-12-07')).toBe(true);
    expect(matchesSessionDateRange('2026-12-08', '2026-12-07')).toBe(false);
    expect(matchesSessionDateRange('2026-12-10', '2026-12-07', '2026-12-14')).toBe(true);
    expect(matchesSessionDateRange('2026-12-15', '2026-12-07', '2026-12-14')).toBe(false);
    expect(matchesSessionDateRange('2026-12-10', '2026-12-14', '2026-12-07')).toBe(true);
  });
});
