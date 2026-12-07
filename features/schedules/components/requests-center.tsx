'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Search,
  XCircle,
} from 'lucide-react';
import { RescheduleRequestStatusBadge } from '@/features/enrollments/components/enrollment-badges';
import { RescheduleRequestPanel } from '@/features/enrollments/components/reschedule-request-panel';
import { extractRescheduleRequests } from '@/features/schedules/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ClassEnrollment } from '@/lib/dashboard/types';
import type { Teacher } from '@/features/teachers/types';
import { formatDashboardDate } from '@/lib/dashboard/utils';

type RequestFilterTab = 'pending_admin_approval' | 'all' | 'approved' | 'rejected';

interface RequestsCenterProps {
  enrollments: ClassEnrollment[];
  teachers: Teacher[];
}

export function RequestsCenter({ enrollments, teachers }: RequestsCenterProps) {
  const allRequests = useMemo(() => extractRescheduleRequests(enrollments), [enrollments]);
  const pendingCount = useMemo(
    () => allRequests.filter((item) => item.status === 'pending_admin_approval').length,
    [allRequests],
  );
  const approvedCount = useMemo(
    () => allRequests.filter((item) => item.status === 'approved').length,
    [allRequests],
  );
  const rejectedCount = useMemo(
    () => allRequests.filter((item) => item.status === 'rejected').length,
    [allRequests],
  );

  const [tab, setTab] = useState<RequestFilterTab>(
    pendingCount > 0 ? 'pending_admin_approval' : 'all',
  );
  const [search, setSearch] = useState('');

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();

    return allRequests.filter((entry) => {
      if (tab !== 'all' && entry.status !== tab) {
        return false;
      }

      if (query) {
        const haystack = [
          entry.studentName,
          entry.studentEmail,
          entry.className,
          entry.reason,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [allRequests, tab, search]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Menunggu Review</CardTitle>
            <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{pendingCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Permintaan perlu ditindaklanjuti</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Disetujui</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{approvedCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Jadwal berhasil diubah</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Ditolak</CardTitle>
            <XCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{rejectedCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Menggunakan jadwal sebelumnya</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as RequestFilterTab)}
        >
          <TabsList className="flex h-auto flex-wrap justify-start">
            <TabsTrigger value="pending_admin_approval">
              Menunggu Review ({pendingCount})
            </TabsTrigger>
            <TabsTrigger value="all">Semua ({allRequests.length})</TabsTrigger>
            <TabsTrigger value="approved">Disetujui ({approvedCount})</TabsTrigger>
            <TabsTrigger value="rejected">Ditolak ({rejectedCount})</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Cari permintaan perubahan jadwal"
            placeholder="Cari siswa, kelas, alasan..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {filteredRequests.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-muted-foreground">
            {tab === 'pending_admin_approval'
              ? 'Tidak ada permintaan perubahan jadwal yang menunggu review saat ini.'
              : 'Tidak ada data permintaan perubahan jadwal yang sesuai filter.'}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {filteredRequests.map((entry) => (
            <div key={entry.enrollment.id} className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-foreground">
                      {entry.studentName}
                    </h2>
                    <RescheduleRequestStatusBadge status={entry.status} />
                  </div>
                  <CardDescription className="mt-1">
                    {entry.className} | Diajukan {formatDashboardDate(entry.requestedAt)}
                  </CardDescription>
                </div>

                <Button asChild size="sm" variant="outline" className="w-fit shrink-0">
                  <Link href={`/dashboard/enrollments/${entry.enrollment.id}?tab=requests`}>
                    Detail Pendaftaran
                    <ArrowUpRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>

              <RescheduleRequestPanel enrollment={entry.enrollment} teachers={teachers} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
