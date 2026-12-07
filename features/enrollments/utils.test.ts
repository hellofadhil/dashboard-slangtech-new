import { describe, expect, it } from 'vitest';
import {
  getEffectiveEnrollmentStatus,
  getEffectiveScheduleStatus,
  getScheduleStatusLabel,
  isPaymentNotContinued,
  matchesEnrollmentFilter,
} from './utils';
import type { ClassEnrollment } from '../../lib/dashboard/types';

function createEnrollment(overrides: Partial<ClassEnrollment> = {}): ClassEnrollment {
  return {
    id: 'enr-1',
    uid: 'user-1',
    classId: 'cls-1',
    classSlug: 'mandarin-basic',
    status: 'waiting_payment_confirmation',
    reason: 'Belajar Mandarin',
    studentSnapshot: {
      uid: 'user-1',
      fullName: 'Ayu Lestari',
      email: 'ayu@example.com',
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
      totalSessions: 4,
      sessionDurationMinutes: 60,
    },
    payment: {
      method: 'manual',
      status: 'waiting_confirmation',
      amount: 500000,
      currency: 'IDR',
      manual: {
        bankName: 'BSI',
        accountNumber: '7359003662',
        accountHolderName: 'PT SLANG TECH INDONESIA',
        proofUrl: 'https://cdn.example.com/proof.jpg',
        proofFileName: 'proof.jpg',
        proofContentType: 'image/jpeg',
        proofSize: 12000,
        uploadedAt: '2026-12-01T10:00:00.000Z',
        uploadResponse: '{}',
      },
      gateway: null,
    },
    schedule: {
      status: 'pending_admin_assignment',
      timezone: 'Asia/Jakarta',
      assignedAt: null,
      assignedBy: null,
      startDate: null,
      sessions: [],
      rescheduleRequest: null,
    },
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('enrollment unpaid and cancelled status rules', () => {
  it('marks manual enrollment without payment proof as cancelled instead of pending schedule', () => {
    const base = createEnrollment();
    const enrollment = createEnrollment({
      payment: {
        ...base.payment,
        method: 'manual',
        status: 'waiting_confirmation',
        manual: {
          ...(base.payment.method === 'manual' ? base.payment.manual : {} as never),
          proofUrl: '',
        },
        gateway: null,
      },
    });

    expect(isPaymentNotContinued(enrollment)).toBe(true);
    expect(getEffectiveEnrollmentStatus(enrollment)).toBe('cancelled');
    expect(getEffectiveScheduleStatus(enrollment)).toBe('cancelled');
    expect(getScheduleStatusLabel(getEffectiveScheduleStatus(enrollment))).toBe('Dibatalkan');
    expect(matchesEnrollmentFilter(enrollment, 'payment_review_manual')).toBe(false);
  });

  it('marks expired payment gateway enrollment as cancelled instead of pending schedule', () => {
    const enrollment = createEnrollment({
      payment: {
        method: 'payment_gateway',
        status: 'pending',
        amount: 500000,
        currency: 'IDR',
        manual: null,
        gateway: {
          provider: 'midtrans',
          transactionId: 'tx-1',
          paymentUrl: 'https://pay.example.com',
          expiresAt: '2026-12-01T10:00:00.000Z',
        },
      },
    });

    const afterExpiryMs = new Date('2026-12-02T10:00:00.000Z').getTime();
    expect(isPaymentNotContinued(enrollment, afterExpiryMs)).toBe(true);
    expect(getEffectiveEnrollmentStatus(enrollment, afterExpiryMs)).toBe('cancelled');
    expect(getEffectiveScheduleStatus(enrollment, afterExpiryMs)).toBe('cancelled');
  });

  it('marks cancelled enrollment schedule as cancelled even if stored schedule is pending_admin_assignment', () => {
    const enrollment = createEnrollment({
      status: 'cancelled',
    });

    expect(getEffectiveScheduleStatus(enrollment)).toBe('cancelled');
    expect(getScheduleStatusLabel(getEffectiveScheduleStatus(enrollment))).toBe('Dibatalkan');
  });

  it('keeps paid and confirmed enrollment without schedule as Belum Diatur', () => {
    const base = createEnrollment();
    const enrollment = createEnrollment({
      status: 'confirmed',
      payment: {
        ...base.payment,
        method: 'manual',
        status: 'paid',
        manual: base.payment.method === 'manual' ? base.payment.manual : ({} as never),
        gateway: null,
      },
    });

    expect(isPaymentNotContinued(enrollment)).toBe(false);
    expect(getEffectiveEnrollmentStatus(enrollment)).toBe('confirmed');
    expect(getEffectiveScheduleStatus(enrollment)).toBe('pending_admin_assignment');
    expect(getScheduleStatusLabel(getEffectiveScheduleStatus(enrollment))).toBe('Belum Diatur');
  });
});
