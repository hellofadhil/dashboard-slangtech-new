'use server';

import { getCurrentAdminUser } from '@/lib/auth/server';
import {
  AddSessionMaterialSchema,
  ApproveManualPaymentSchema,
  ApproveRescheduleRequestSchema,
  ArchiveEnrollmentsSchema,
  AssignEnrollmentScheduleSchema,
  DeleteEnrollmentsSchema,
  DeleteSessionMaterialSchema,
  RejectManualPaymentSchema,
  RejectRescheduleRequestSchema,
  RestoreEnrollmentsSchema,
  UpdateEnrollmentSessionStatusSchema,
} from '@/features/enrollments/schemas';
import {
  addEnrollmentSessionMaterial,
  approveEnrollmentRescheduleRequest,
  approveManualEnrollmentPayment,
  archiveClassEnrollments,
  assignEnrollmentSchedule,
  deleteClassEnrollments,
  deleteEnrollmentSessionMaterial,
  rejectEnrollmentRescheduleRequest,
  rejectManualEnrollmentPayment,
  restoreClassEnrollments,
  updateEnrollmentSessionStatus,
} from '@/features/enrollments/data';
import { deleteFileFromR2 } from '@/lib/r2/server';
import { sendPaymentConfirmationEmail } from '@/features/enrollments/payment-confirmation-email';
import { sendPaymentConfirmationWhatsApp } from '@/features/enrollments/payment-confirmation-whatsapp';
import type { ClassEnrollment } from '@/features/enrollments/types';
import type { ActionResult } from '@/features/shared/types';
import {
  getActionErrorMessage,
  revalidateDashboard,
  revalidateEnrollmentPaths,
  validationError,
} from '@/features/shared/action-utils';

export async function approveManualPaymentAction(input: unknown): Promise<ActionResult<ClassEnrollment>> {
  try {
    const currentAdmin = await getCurrentAdminUser();
    if (!currentAdmin) {
      return validationError<ClassEnrollment>('Sesi admin tidak valid');
    }

    const parsed = ApproveManualPaymentSchema.safeParse(input);
    if (!parsed.success) {
      return validationError<ClassEnrollment>('Data pembayaran belum valid', parsed.error.flatten().fieldErrors);
    }

    const enrollment = await approveManualEnrollmentPayment(parsed.data.enrollmentId, currentAdmin.uid);
    let emailWarning: string | null = null;

    try {
      await sendPaymentConfirmationEmail(enrollment);
    } catch (error) {
      emailWarning = getActionErrorMessage(error, 'Email konfirmasi belum berhasil dikirim');
    }

    let waWarning: string | null = null;
    try {
      await sendPaymentConfirmationWhatsApp(enrollment);
    } catch (error) {
      waWarning = getActionErrorMessage(error, 'WhatsApp konfirmasi belum berhasil dikirim');
    }

    revalidateEnrollmentPaths(enrollment.id);
    let message = 'Pembayaran berhasil disetujui. Notifikasi email dan WhatsApp telah dikirim ke siswa.';
    if (emailWarning && waWarning) {
      message = `Pembayaran berhasil disetujui, namun email (${emailWarning}) dan WhatsApp (${waWarning}) gagal dikirim.`;
    } else if (waWarning) {
      message = `Pembayaran berhasil disetujui. Email konfirmasi berhasil dikirim, namun notifikasi WhatsApp gagal: ${waWarning}`;
    } else if (emailWarning) {
      message = `Pembayaran berhasil disetujui. WhatsApp konfirmasi berhasil dikirim, namun email gagal: ${emailWarning}`;
    }

    return {
      success: true,
      message,
      data: enrollment,
    };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, 'Gagal menyetujui pembayaran'),
    };
  }
}

export async function rejectManualPaymentAction(input: unknown): Promise<ActionResult<ClassEnrollment>> {
  try {
    const currentAdmin = await getCurrentAdminUser();
    if (!currentAdmin) {
      return validationError<ClassEnrollment>('Sesi admin tidak valid');
    }

    const parsed = RejectManualPaymentSchema.safeParse(input);
    if (!parsed.success) {
      return validationError<ClassEnrollment>('Data penolakan pembayaran belum valid', parsed.error.flatten().fieldErrors);
    }

    const enrollment = await rejectManualEnrollmentPayment({
      ...parsed.data,
      adminUid: currentAdmin.uid,
    });
    revalidateEnrollmentPaths(enrollment.id);
    return { success: true, message: 'Pembayaran berhasil ditolak', data: enrollment };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, 'Gagal menolak pembayaran'),
    };
  }
}

export async function assignEnrollmentScheduleAction(input: unknown): Promise<ActionResult<ClassEnrollment>> {
  try {
    const currentAdmin = await getCurrentAdminUser();
    if (!currentAdmin) {
      return validationError<ClassEnrollment>('Sesi admin tidak valid');
    }

    const parsed = AssignEnrollmentScheduleSchema.safeParse(input);
    if (!parsed.success) {
      return validationError<ClassEnrollment>('Data jadwal belum valid', parsed.error.flatten().fieldErrors);
    }

    const enrollment = await assignEnrollmentSchedule({
      ...parsed.data,
      adminUid: currentAdmin.uid,
    });
    revalidateEnrollmentPaths(enrollment.id);
    return { success: true, message: 'Jadwal berhasil diassign', data: enrollment };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, 'Gagal mengassign jadwal'),
    };
  }
}

export async function updateEnrollmentSessionStatusAction(input: unknown): Promise<ActionResult<ClassEnrollment>> {
  try {
    const currentAdmin = await getCurrentAdminUser();
    if (!currentAdmin) {
      return validationError<ClassEnrollment>('Sesi admin tidak valid');
    }

    const parsed = UpdateEnrollmentSessionStatusSchema.safeParse(input);
    if (!parsed.success) {
      return validationError<ClassEnrollment>('Data status sesi belum valid', parsed.error.flatten().fieldErrors);
    }

    const enrollment = await updateEnrollmentSessionStatus(parsed.data);
    revalidateEnrollmentPaths(enrollment.id);
    return { success: true, message: 'Status sesi berhasil diperbarui', data: enrollment };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, 'Gagal memperbarui status sesi'),
    };
  }
}

export async function approveRescheduleRequestAction(input: unknown): Promise<ActionResult<ClassEnrollment>> {
  try {
    const currentAdmin = await getCurrentAdminUser();
    if (!currentAdmin) {
      return validationError<ClassEnrollment>('Sesi admin tidak valid');
    }

    const parsed = ApproveRescheduleRequestSchema.safeParse(input);
    if (!parsed.success) {
      return validationError<ClassEnrollment>('Data approval reschedule belum valid', parsed.error.flatten().fieldErrors);
    }

    const enrollment = await approveEnrollmentRescheduleRequest({
      ...parsed.data,
      adminUid: currentAdmin.uid,
    });
    revalidateEnrollmentPaths(enrollment.id);
    return { success: true, message: 'Request reschedule berhasil disetujui', data: enrollment };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, 'Gagal menyetujui request reschedule'),
    };
  }
}

export async function rejectRescheduleRequestAction(input: unknown): Promise<ActionResult<ClassEnrollment>> {
  try {
    const currentAdmin = await getCurrentAdminUser();
    if (!currentAdmin) {
      return validationError<ClassEnrollment>('Sesi admin tidak valid');
    }

    const parsed = RejectRescheduleRequestSchema.safeParse(input);
    if (!parsed.success) {
      return validationError<ClassEnrollment>('Data penolakan reschedule belum valid', parsed.error.flatten().fieldErrors);
    }

    const enrollment = await rejectEnrollmentRescheduleRequest({
      ...parsed.data,
      adminUid: currentAdmin.uid,
    });
    revalidateEnrollmentPaths(enrollment.id);
    return { success: true, message: 'Request reschedule berhasil ditolak', data: enrollment };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, 'Gagal menolak request reschedule'),
    };
  }
}

export async function addEnrollmentSessionMaterialAction(
  input: unknown,
): Promise<ActionResult<ClassEnrollment>> {
  try {
    const currentAdmin = await getCurrentAdminUser();
    if (!currentAdmin) {
      return validationError<ClassEnrollment>('Sesi admin tidak valid');
    }

    const parsed = AddSessionMaterialSchema.safeParse(input);
    if (!parsed.success) {
      return validationError<ClassEnrollment>('Data materi sesi belum valid', parsed.error.flatten().fieldErrors);
    }

    const enrollment = await addEnrollmentSessionMaterial({
      ...parsed.data,
      adminUid: currentAdmin.uid,
      adminEmail: currentAdmin.email,
    });
    revalidateEnrollmentPaths(enrollment.id);
    return { success: true, message: 'Materi sesi berhasil ditambahkan', data: enrollment };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, 'Gagal menambahkan materi sesi'),
    };
  }
}

export async function deleteEnrollmentSessionMaterialAction(
  input: unknown,
): Promise<ActionResult<ClassEnrollment>> {
  try {
    const currentAdmin = await getCurrentAdminUser();
    if (!currentAdmin) {
      return validationError<ClassEnrollment>('Sesi admin tidak valid');
    }

    const parsed = DeleteSessionMaterialSchema.safeParse(input);
    if (!parsed.success) {
      return validationError<ClassEnrollment>('Data penghapusan materi belum valid', parsed.error.flatten().fieldErrors);
    }

    const { enrollment, removedMaterial } = await deleteEnrollmentSessionMaterial(parsed.data);

    if (removedMaterial?.type === 'file' && removedMaterial.url) {
      await deleteFileFromR2(removedMaterial.url).catch(() => null);
    }

    revalidateEnrollmentPaths(enrollment.id);
    return { success: true, message: 'Materi sesi berhasil dihapus', data: enrollment };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, 'Gagal menghapus materi sesi'),
    };
  }
}

export async function archiveEnrollmentsAction(
  input: unknown,
): Promise<ActionResult<{ archivedIds: string[] }>> {
  try {
    const currentAdmin = await getCurrentAdminUser();
    if (!currentAdmin) {
      return validationError<{ archivedIds: string[] }>('Sesi admin tidak valid');
    }

    const parsed = ArchiveEnrollmentsSchema.safeParse(input);
    if (!parsed.success) {
      return validationError<{ archivedIds: string[] }>(
        'Data arsip belum valid',
        parsed.error.flatten().fieldErrors,
      );
    }

    const result = await archiveClassEnrollments({
      enrollmentIds: parsed.data.enrollmentIds,
      adminUid: currentAdmin.uid,
      adminEmail: currentAdmin.email,
      reason: parsed.data.reason,
    });

    revalidateDashboard();
    const count = result.archivedIds.length;
    return {
      success: true,
      message: count === 1
        ? 'Pendaftaran berhasil diarsipkan'
        : `${count} pendaftaran berhasil diarsipkan`,
      data: result,
    };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, 'Gagal mengarsipkan pendaftaran'),
    };
  }
}

export async function restoreEnrollmentsAction(
  input: unknown,
): Promise<ActionResult<{ restoredIds: string[] }>> {
  try {
    const currentAdmin = await getCurrentAdminUser();
    if (!currentAdmin) {
      return validationError<{ restoredIds: string[] }>('Sesi admin tidak valid');
    }

    const parsed = RestoreEnrollmentsSchema.safeParse(input);
    if (!parsed.success) {
      return validationError<{ restoredIds: string[] }>(
        'Data pemulihan arsip belum valid',
        parsed.error.flatten().fieldErrors,
      );
    }

    const result = await restoreClassEnrollments({
      enrollmentIds: parsed.data.enrollmentIds,
    });

    revalidateDashboard();
    const count = result.restoredIds.length;
    return {
      success: true,
      message: count === 1
        ? 'Pendaftaran berhasil dipulihkan dari arsip'
        : `${count} pendaftaran berhasil dipulihkan dari arsip`,
      data: result,
    };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, 'Gagal memulihkan pendaftaran dari arsip'),
    };
  }
}

export async function deleteEnrollmentsAction(
  input: unknown,
): Promise<ActionResult<{ deletedIds: string[] }>> {
  try {
    const currentAdmin = await getCurrentAdminUser();
    if (!currentAdmin) {
      return validationError<{ deletedIds: string[] }>('Sesi admin tidak valid');
    }

    const parsed = DeleteEnrollmentsSchema.safeParse(input);
    if (!parsed.success) {
      return validationError<{ deletedIds: string[] }>(
        'Data penghapusan belum valid',
        parsed.error.flatten().fieldErrors,
      );
    }

    const { deletedIds, r2Urls } = await deleteClassEnrollments({
      enrollmentIds: parsed.data.enrollmentIds,
    });

    if (r2Urls.length > 0) {
      await Promise.allSettled(r2Urls.map((url) => deleteFileFromR2(url)));
    }

    revalidateDashboard();
    const count = deletedIds.length;
    return {
      success: true,
      message: count === 1
        ? 'Pendaftaran berhasil dihapus permanen'
        : `${count} pendaftaran berhasil dihapus permanen`,
      data: { deletedIds },
    };
  } catch (error) {
    return {
      success: false,
      message: getActionErrorMessage(error, 'Gagal menghapus pendaftaran'),
    };
  }
}
