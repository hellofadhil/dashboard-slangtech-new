'use client';

import { useEffect, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  getClassDisplayName,
  getEffectiveEnrollmentStatus,
  getStudentDisplayName,
} from '@/features/enrollments/utils';
import type { ClassEnrollment } from '@/lib/dashboard/types';
import { formatRupiah } from '@/lib/dashboard/utils';

interface EnrollmentArchiveDialogProps {
  targets: ClassEnrollment[];
  isPending: boolean;
  onConfirm: (reason: string) => void;
  onOpenChange: (open: boolean) => void;
}

export function EnrollmentArchiveDialog({
  targets,
  isPending,
  onConfirm,
  onOpenChange,
}: EnrollmentArchiveDialogProps) {
  const [reason, setReason] = useState('');
  const count = targets.length;
  const singleTarget = count === 1 ? targets[0] : null;

  useEffect(() => {
    if (count > 0) {
      setReason('');
    }
  }, [count]);

  return (
    <AlertDialog open={count > 0} onOpenChange={(open) => !isPending && onOpenChange(open)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {count === 1 ? 'Arsipkan Pendaftaran?' : `Arsipkan ${count} Pendaftaran?`}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p>
                {singleTarget ? (
                  <>
                    Pendaftaran <strong className="text-foreground">{getStudentDisplayName(singleTarget)}</strong> pada kelas{' '}
                    <strong className="text-foreground">{getClassDisplayName(singleTarget)}</strong> akan dipindahkan ke tab{' '}
                    <strong className="text-foreground">Arsip</strong>.
                  </>
                ) : (
                  <>
                    Sebanyak <strong className="text-foreground">{count} pendaftaran kelas</strong> akan dipindahkan ke tab{' '}
                    <strong className="text-foreground">Arsip</strong>.
                  </>
                )}
              </p>
              <p>
                Data arsip tidak dihitung di ringkasan dashboard, Jadwal Kelas, maupun Permintaan Jadwal. Data tetap tersimpan, bisa dipulihkan kapan saja, dan tidak disembunyikan dari sisi siswa/guru.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2 py-1">
          <Label htmlFor="enrollment-archive-reason">Alasan arsip (opsional)</Label>
          <Input
            id="enrollment-archive-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={300}
            disabled={isPending}
            placeholder="Mis. Uji coba skripsi / data dummy"
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Batal</AlertDialogCancel>
          <AlertDialogAction
            disabled={isPending}
            onClick={(event) => {
              event.preventDefault();
              onConfirm(reason);
            }}
          >
            {isPending ? 'Mengarsipkan...' : count === 1 ? 'Ya, Arsipkan' : `Arsipkan ${count} Data`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface EnrollmentDeleteDialogProps {
  targets: ClassEnrollment[];
  isPending: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
}

export function EnrollmentDeleteDialog({
  targets,
  isPending,
  onConfirm,
  onOpenChange,
}: EnrollmentDeleteDialogProps) {
  const count = targets.length;
  const singleTarget = count === 1 ? targets[0] : null;
  const paidOrConfirmedCount = targets.filter(
    (enrollment) =>
      enrollment.payment.status === 'paid' ||
      getEffectiveEnrollmentStatus(enrollment) === 'confirmed',
  ).length;

  return (
    <AlertDialog open={count > 0} onOpenChange={(open) => !isPending && onOpenChange(open)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {count === 1 ? 'Hapus Pendaftaran Permanen?' : `Hapus ${count} Pendaftaran Permanen?`}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p>
                {singleTarget ? (
                  <>
                    Data pendaftaran <strong className="text-foreground">{getStudentDisplayName(singleTarget)}</strong> pada kelas{' '}
                    <strong className="text-foreground">{getClassDisplayName(singleTarget)}</strong> (
                    {formatRupiah(singleTarget.payment.amount)}) akan dihapus permanen dari dashboard admin{' '}
                    <strong className="text-foreground">dan sisi siswa/guru</strong>.
                  </>
                ) : (
                  <>
                    Sebanyak <strong className="text-foreground">{count} pendaftaran kelas</strong> akan dihapus permanen dari dashboard admin{' '}
                    <strong className="text-foreground">dan sisi siswa/guru</strong>.
                  </>
                )}
              </p>

              {paidOrConfirmedCount > 0 ? (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-destructive">
                  <strong>Perhatian:</strong>{' '}
                  {count === 1
                    ? 'Pendaftaran ini berstatus lunas/aktif. Jika hanya ingin memisahkan data uji, pertimbangkan fitur Arsip.'
                    : `Terdapat ${paidOrConfirmedCount} pendaftaran berstatus lunas/aktif. Jika hanya ingin memisahkan data uji, pertimbangkan fitur Arsip.`}
                </div>
              ) : null}

              <p>
                File bukti transfer dan file materi sesi yang terhubung juga akan ikut dibersihkan. Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Batal</AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: 'destructive' })}
            disabled={isPending}
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            {isPending ? 'Menghapus...' : count === 1 ? 'Ya, Hapus Permanen' : `Hapus ${count} Data`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
