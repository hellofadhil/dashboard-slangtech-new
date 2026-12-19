import { DataLoadAlert } from '@/components/dashboard/data-load-alert';
import { getClassEnrollments } from '@/features/enrollments/data';
import { ScheduleCenter } from '@/features/schedules/components/schedule-center';
import { emptyEnrollments, safelyLoad } from '@/lib/dashboard/safe-data';

export default async function SchedulesPage() {
  const enrollmentsResult = await safelyLoad(
    () => getClassEnrollments({ includeArchived: false }),
    emptyEnrollments,
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Jadwal Kelas</h1>
        <p className="text-muted-foreground">
          Pantau seluruh sesi kelas aktif, kelola materi, dan ubah status sesi langsung tanpa membuka pendaftaran satu per satu.
        </p>
      </div>
      <DataLoadAlert message={enrollmentsResult.error} />
      <ScheduleCenter enrollments={enrollmentsResult.data} />
    </div>
  );
}
