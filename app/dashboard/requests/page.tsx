import { DataLoadAlert } from '@/components/dashboard/data-load-alert';
import { getClassEnrollments } from '@/features/enrollments/data';
import { RequestsCenter } from '@/features/schedules/components/requests-center';
import { getTeachers } from '@/features/teachers/data';
import { emptyEnrollments, emptyTeachers, safelyLoad } from '@/lib/dashboard/safe-data';

export default async function RequestsPage() {
  const [enrollmentsResult, teachersResult] = await Promise.all([
    safelyLoad(() => getClassEnrollments({ includeArchived: false }), emptyEnrollments),
    safelyLoad(getTeachers, emptyTeachers),
  ]);

  const loadError = enrollmentsResult.error || teachersResult.error;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Permintaan Jadwal</h1>
        <p className="text-muted-foreground">
          Tinjau, setujui, atau tolak permintaan perubahan jadwal dari seluruh siswa dalam satu tempat.
        </p>
      </div>
      <DataLoadAlert message={loadError} />
      <RequestsCenter
        enrollments={enrollmentsResult.data}
        teachers={teachersResult.data}
      />
    </div>
  );
}
