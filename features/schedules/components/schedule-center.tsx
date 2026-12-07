'use client';

import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { DateRange } from 'react-day-picker';
import {
  AlertCircle,
  ArrowUpRight,
  Calendar as CalendarIcon,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  RotateCcw,
  Search,
  Video,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { updateEnrollmentSessionStatusAction } from '@/features/enrollments/actions';
import { SessionStatusBadge } from '@/features/enrollments/components/enrollment-badges';
import { SessionMaterialsDialog } from '@/features/enrollments/components/session-materials-dialog';
import { getClassDisplayName, getStudentDisplayName } from '@/features/enrollments/utils';
import {
  dateKeyToLocalDate,
  dateToDateKey,
  flattenEnrollmentSessions,
  getPendingScheduleEnrollments,
  matchesSessionDateRange,
} from '@/features/schedules/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ClassEnrollment, ScheduleSessionStatus } from '@/lib/dashboard/types';
import { formatDashboardDate } from '@/lib/dashboard/utils';
import { cn } from '@/lib/utils';

type ScheduleFilterTab = 'all' | 'today' | 'upcoming' | 'completed' | 'cancelled';

const PAGE_SIZE = 12;

interface ScheduleCenterProps {
  enrollments: ClassEnrollment[];
}

function formatShortIndonesianDate(dateKey: string): string {
  const date = dateKeyToLocalDate(dateKey);
  if (!date) {
    return dateKey;
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function addDays(base: Date, days: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function ScheduleCenter({ enrollments }: ScheduleCenterProps) {
  const router = useRouter();
  const [tab, setTab] = useState<ScheduleFilterTab>('all');
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [fromDateKey, setFromDateKey] = useState<string>('');
  const [toDateKey, setToDateKey] = useState<string>('');
  const [datePopoverOpen, setDatePopoverOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isPending, startTransition] = useTransition();

  const allEntries = useMemo(() => flattenEnrollmentSessions(enrollments), [enrollments]);
  const pendingAssignEnrollments = useMemo(
    () => getPendingScheduleEnrollments(enrollments),
    [enrollments],
  );

  const teacherOptions = useMemo(() => {
    const names = new Set<string>();
    for (const entry of allEntries) {
      if (entry.session.teacherName?.trim()) {
        names.add(entry.session.teacherName.trim());
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'id'));
  }, [allEntries]);

  const sessionCalendarDates = useMemo(() => {
    const uniqueKeys = new Set<string>();
    for (const entry of allEntries) {
      if (entry.dateKey && entry.session.status !== 'cancelled') {
        uniqueKeys.add(entry.dateKey);
      }
    }
    return Array.from(uniqueKeys)
      .map((key) => dateKeyToLocalDate(key))
      .filter((date): date is Date => Boolean(date));
  }, [allEntries]);

  const selectedRange: DateRange | undefined = useMemo(() => {
    const from = fromDateKey ? dateKeyToLocalDate(fromDateKey) : undefined;
    const to = toDateKey ? dateKeyToLocalDate(toDateKey) : undefined;
    if (!from && !to) {
      return undefined;
    }
    return { from, to };
  }, [fromDateKey, toDateKey]);

  const dateFilterLabel = useMemo(() => {
    if (!fromDateKey && !toDateKey) {
      return 'Pilih Tanggal / Rentang';
    }
    if (fromDateKey && (!toDateKey || fromDateKey === toDateKey)) {
      return formatShortIndonesianDate(fromDateKey);
    }
    if (!fromDateKey && toDateKey) {
      return `s/d ${formatShortIndonesianDate(toDateKey)}`;
    }
    const [start, end] = fromDateKey <= toDateKey ? [fromDateKey, toDateKey] : [toDateKey, fromDateKey];
    return `${formatShortIndonesianDate(start)} - ${formatShortIndonesianDate(end)}`;
  }, [fromDateKey, toDateKey]);

  const hasDateFilter = Boolean(fromDateKey || toDateKey);
  const hasAnyActiveFilter = Boolean(
    hasDateFilter || teacherFilter !== 'all' || search.trim() || tab !== 'all',
  );

  const stats = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = now + 7 * 24 * 60 * 60 * 1000;
    let todayCount = 0;
    let upcomingWeekCount = 0;
    let completedCount = 0;

    for (const entry of allEntries) {
      if (entry.isToday && entry.session.status !== 'cancelled') {
        todayCount += 1;
      }
      if (entry.isUpcoming && entry.startMs <= sevenDaysMs) {
        upcomingWeekCount += 1;
      }
      if (entry.session.status === 'completed') {
        completedCount += 1;
      }
    }

    return {
      todayCount,
      upcomingWeekCount,
      pendingAssignCount: pendingAssignEnrollments.length,
      completedCount,
    };
  }, [allEntries, pendingAssignEnrollments.length]);

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase();

    return allEntries.filter((entry) => {
      if (tab === 'today' && !entry.isToday) {
        return false;
      }
      if (tab === 'upcoming' && !entry.isUpcoming) {
        return false;
      }
      if (tab === 'completed' && entry.session.status !== 'completed') {
        return false;
      }
      if (tab === 'cancelled' && entry.session.status !== 'cancelled') {
        return false;
      }

      if (hasDateFilter && !matchesSessionDateRange(entry.dateKey, fromDateKey, toDateKey)) {
        return false;
      }

      if (teacherFilter !== 'all' && entry.session.teacherName?.trim() !== teacherFilter) {
        return false;
      }

      if (query) {
        const haystack = [
          entry.studentName,
          entry.studentEmail,
          entry.className,
          entry.session.title,
          entry.session.teacherName,
          `sesi ${entry.session.sessionNumber}`,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [allEntries, tab, hasDateFilter, fromDateKey, toDateKey, teacherFilter, search]);

  const totalPages = Math.max(Math.ceil(filteredEntries.length / PAGE_SIZE), 1);
  const currentPage = Math.min(page, totalPages);
  const visibleEntries = filteredEntries.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const applyDateRange = (fromKey: string, toKey: string) => {
    setFromDateKey(fromKey);
    setToDateKey(toKey);
    if (tab === 'today' && (fromKey || toKey)) {
      setTab('all');
    }
    setPage(1);
  };

  const handleCalendarSelect = (range: DateRange | undefined) => {
    if (!range?.from) {
      applyDateRange('', '');
      return;
    }

    const nextFrom = dateToDateKey(range.from);
    const nextTo = range.to ? dateToDateKey(range.to) : '';
    applyDateRange(nextFrom, nextTo);
  };

  const applyPreset = (preset: 'today' | 'tomorrow' | 'next7' | 'thisMonth' | 'clear') => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (preset === 'clear') {
      applyDateRange('', '');
      setDatePopoverOpen(false);
      return;
    }

    if (preset === 'today') {
      const key = dateToDateKey(today);
      applyDateRange(key, key);
      setDatePopoverOpen(false);
      return;
    }

    if (preset === 'tomorrow') {
      const tomorrow = addDays(today, 1);
      const key = dateToDateKey(tomorrow);
      applyDateRange(key, key);
      setDatePopoverOpen(false);
      return;
    }

    if (preset === 'next7') {
      applyDateRange(dateToDateKey(today), dateToDateKey(addDays(today, 6)));
      setDatePopoverOpen(false);
      return;
    }

    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    applyDateRange(dateToDateKey(startOfMonth), dateToDateKey(endOfMonth));
    setDatePopoverOpen(false);
  };

  const resetAllFilters = () => {
    setTab('all');
    setTeacherFilter('all');
    setFromDateKey('');
    setToDateKey('');
    setSearch('');
    setPage(1);
  };

  const handleStatusChange = (
    enrollmentId: string,
    sessionId: string,
    status: ScheduleSessionStatus,
  ) => {
    if (status === 'rescheduled') {
      return;
    }

    startTransition(async () => {
      const result = await updateEnrollmentSessionStatusAction({
        enrollmentId,
        sessionId,
        status,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Sesi Hari Ini</CardTitle>
            <CalendarClock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{stats.todayCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Sesi terjadwal hari ini (WIB)</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">7 Hari ke Depan</CardTitle>
            <CalendarCheck2 className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{stats.upcomingWeekCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Sesi mendatang aktif</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Perlu Atur Jadwal</CardTitle>
            <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{stats.pendingAssignCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Kelas lunas belum ada jadwal</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Sesi Selesai</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{stats.completedCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Total sesi yang sudah selesai</p>
          </CardContent>
        </Card>
      </div>

      {pendingAssignEnrollments.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900/60 dark:bg-amber-950/20">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Menunggu Pengaturan Jadwal</CardTitle>
                <CardDescription>
                  Siswa berikut sudah lunas dan siap dibuatkan jadwal sesi belajarnya.
                </CardDescription>
              </div>
              <Badge variant="outline" className="border-amber-300 bg-amber-100/70 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
                {pendingAssignEnrollments.length} Kelas
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {pendingAssignEnrollments.slice(0, 6).map((enrollment) => (
                <div
                  key={enrollment.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{getStudentDisplayName(enrollment)}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {getClassDisplayName(enrollment)} ({enrollment.classSnapshot.totalSessions} sesi)
                    </p>
                  </div>
                  <Button asChild size="sm" variant="outline" className="shrink-0">
                    <Link href={`/dashboard/enrollments/${enrollment.id}`}>
                      Atur Jadwal
                      <ArrowUpRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <Tabs
              value={tab}
              onValueChange={(value) => {
                setTab(value as ScheduleFilterTab);
                if (value === 'today') {
                  setFromDateKey('');
                  setToDateKey('');
                }
                setPage(1);
              }}
            >
              <TabsList className="flex h-auto flex-wrap justify-start">
                <TabsTrigger value="all">Semua ({allEntries.length})</TabsTrigger>
                <TabsTrigger value="today">Hari Ini ({stats.todayCount})</TabsTrigger>
                <TabsTrigger value="upcoming">Mendatang</TabsTrigger>
                <TabsTrigger value="completed">Selesai</TabsTrigger>
                <TabsTrigger value="cancelled">Dibatalkan</TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <Popover open={datePopoverOpen} onOpenChange={setDatePopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(
                      'h-9 justify-start gap-2 text-left font-normal',
                      hasDateFilter
                        ? 'border-emerald-500/60 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/70 dark:border-emerald-500/50 dark:bg-emerald-950/50 dark:text-emerald-200'
                        : 'text-muted-foreground',
                    )}
                  >
                    <CalendarIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="max-w-[210px] truncate text-xs font-medium sm:text-sm">
                      {dateFilterLabel}
                    </span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <div className="flex flex-col sm:flex-row">
                    <div className="flex flex-wrap gap-1.5 border-b border-border p-3 sm:w-40 sm:flex-col sm:border-b-0 sm:border-r">
                      <p className="hidden px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sm:block">
                        Pilih Cepat
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="justify-start text-xs"
                        onClick={() => applyPreset('today')}
                      >
                        Hari Ini
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="justify-start text-xs"
                        onClick={() => applyPreset('tomorrow')}
                      >
                        Besok
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="justify-start text-xs"
                        onClick={() => applyPreset('next7')}
                      >
                        7 Hari ke Depan
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="justify-start text-xs"
                        onClick={() => applyPreset('thisMonth')}
                      >
                        Bulan Ini
                      </Button>
                      {hasDateFilter && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="justify-start text-xs text-destructive hover:text-destructive"
                          onClick={() => applyPreset('clear')}
                        >
                          <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                          Reset Tanggal
                        </Button>
                      )}
                    </div>

                    <div className="flex flex-col">
                      <Calendar
                        mode="range"
                        numberOfMonths={2}
                        selected={selectedRange}
                        onSelect={handleCalendarSelect}
                        modifiers={{ hasSession: sessionCalendarDates }}
                        modifiersClassNames={{
                          hasSession:
                            'relative after:absolute after:bottom-1 after:left-1/2 after:h-1 after:w-1 after:-translate-x-1/2 after:rounded-full after:bg-emerald-600 dark:after:bg-emerald-400',
                        }}
                      />

                      <div className="grid grid-cols-2 gap-3 border-t border-border bg-muted/30 p-3">
                        <div className="space-y-1">
                          <Label htmlFor="schedule-date-from" className="text-[11px] text-muted-foreground">
                            Dari Tanggal
                          </Label>
                          <Input
                            id="schedule-date-from"
                            type="date"
                            value={fromDateKey}
                            onChange={(event) => applyDateRange(event.target.value, toDateKey)}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="schedule-date-to" className="text-[11px] text-muted-foreground">
                            Sampai Tanggal
                          </Label>
                          <Input
                            id="schedule-date-to"
                            type="date"
                            value={toDateKey}
                            onChange={(event) => applyDateRange(fromDateKey, event.target.value)}
                            className="h-8 text-xs"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                          Ada sesi terjadwal
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          className="h-7 px-3 text-xs"
                          onClick={() => setDatePopoverOpen(false)}
                        >
                          Terapkan
                        </Button>
                      </div>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              <Select
                value={teacherFilter}
                onValueChange={(value) => {
                  setTeacherFilter(value);
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-9 w-full sm:w-44" aria-label="Filter berdasarkan guru">
                  <SelectValue placeholder="Semua Guru" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Guru</SelectItem>
                  {teacherOptions.map((teacherName) => (
                    <SelectItem key={teacherName} value={teacherName}>
                      {teacherName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  type="search"
                  aria-label="Cari jadwal kelas, siswa, atau guru"
                  placeholder="Cari siswa, kelas, guru..."
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  className="h-9 pl-9"
                />
              </div>
            </div>
          </div>

          {hasAnyActiveFilter && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
              <span className="text-xs font-medium text-muted-foreground">Filter aktif:</span>
              {hasDateFilter && (
                <Badge
                  variant="secondary"
                  className="gap-1.5 border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
                >
                  Tanggal: {dateFilterLabel}
                  <button
                    type="button"
                    onClick={() => applyDateRange('', '')}
                    className="rounded-full p-0.5 hover:bg-emerald-200/60 dark:hover:bg-emerald-900"
                    aria-label="Hapus filter tanggal"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </Badge>
              )}
              {teacherFilter !== 'all' && (
                <Badge variant="secondary" className="gap-1.5">
                  Guru: {teacherFilter}
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherFilter('all');
                      setPage(1);
                    }}
                    className="rounded-full p-0.5 hover:bg-muted"
                    aria-label="Hapus filter guru"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </Badge>
              )}
              {search.trim() && (
                <Badge variant="secondary" className="gap-1.5">
                  Cari: {search.trim()}
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setPage(1);
                    }}
                    className="rounded-full p-0.5 hover:bg-muted"
                    aria-label="Hapus pencarian"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </Badge>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetAllFilters}
                className="ml-auto h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Semua
              </Button>
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {isPending && (
            <div className="rounded-lg border bg-muted/40 px-4 py-2.5 text-sm text-muted-foreground">
              Memperbarui status sesi...
            </div>
          )}

          {visibleEntries.length === 0 ? (
            <div className="space-y-3 rounded-lg border border-dashed p-10 text-center">
              <p className="text-sm text-muted-foreground">
                Tidak ada sesi jadwal yang cocok dengan filter saat ini.
              </p>
              {hasAnyActiveFilter && (
                <Button type="button" variant="outline" size="sm" onClick={resetAllFilters}>
                  Tampilkan Semua Jadwal
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table className="min-w-[1160px] table-fixed">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[195px]">Waktu Sesi</TableHead>
                    <TableHead className="w-[190px]">Kelas & Sesi</TableHead>
                    <TableHead className="w-[165px]">Siswa</TableHead>
                    <TableHead className="w-[140px]">Guru</TableHead>
                    <TableHead className="w-[130px]">Lokasi / Link</TableHead>
                    <TableHead className="w-[145px]">Materi</TableHead>
                    <TableHead className="w-[125px]">Status</TableHead>
                    <TableHead className="w-[165px]">Ubah Status</TableHead>
                    <TableHead className="w-[90px] text-right">Detail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleEntries.map((entry) => (
                    <TableRow key={`${entry.enrollmentId}-${entry.session.id}`}>
                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="text-sm font-medium">{formatDashboardDate(entry.session.startsAt)}</p>
                          <p className="text-xs text-muted-foreground">
                            s/d {formatDashboardDate(entry.session.endsAt)}
                          </p>
                          {entry.isToday && (
                            <Badge variant="outline" className="mt-1 border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Hari Ini
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="truncate font-medium" title={entry.className}>
                          {entry.className}
                        </p>
                        <p className="truncate text-xs text-muted-foreground" title={entry.session.title}>
                          Sesi #{entry.session.sessionNumber}: {entry.session.title}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="truncate font-medium" title={entry.studentName}>
                          {entry.studentName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground" title={entry.studentEmail}>
                          {entry.studentEmail}
                        </p>
                      </TableCell>
                      <TableCell className="truncate" title={entry.session.teacherName}>
                        {entry.session.teacherName || '-'}
                      </TableCell>
                      <TableCell>
                        <p className="text-xs capitalize text-muted-foreground">
                          {entry.session.locationLabel || entry.session.locationType}
                        </p>
                        {entry.session.meetingUrl ? (
                          <a
                            href={entry.session.meetingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                          >
                            <Video className="h-3 w-3" aria-hidden="true" />
                            Link Kelas
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <SessionMaterialsDialog
                          enrollmentId={entry.enrollmentId}
                          session={entry.session}
                        />
                      </TableCell>
                      <TableCell>
                        <SessionStatusBadge status={entry.session.status} />
                      </TableCell>
                      <TableCell>
                        <Select
                          value={entry.session.status}
                          onValueChange={(value) =>
                            handleStatusChange(
                              entry.enrollmentId,
                              entry.session.id,
                              value as ScheduleSessionStatus,
                            )
                          }
                          disabled={isPending || entry.enrollmentStatus === 'cancelled'}
                        >
                          <SelectTrigger className="w-full" aria-label={`Ubah status sesi ${entry.session.sessionNumber}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="scheduled">Terjadwal</SelectItem>
                            <SelectItem value="completed">Selesai</SelectItem>
                            <SelectItem value="cancelled">Dibatalkan</SelectItem>
                            <SelectItem value="rescheduled" disabled>
                              Dijadwal Ulang
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild size="sm" variant="ghost">
                          <Link href={`/dashboard/enrollments/${entry.enrollmentId}`}>
                            Buka
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {filteredEntries.length > PAGE_SIZE && (
            <div className="flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <p>
                Menampilkan {(currentPage - 1) * PAGE_SIZE + 1}-
                {Math.min(currentPage * PAGE_SIZE, filteredEntries.length)} dari{' '}
                {filteredEntries.length} sesi.
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPage(Math.max(currentPage - 1, 1))}
                  disabled={currentPage <= 1 || isPending}
                >
                  Sebelumnya
                </Button>
                <span className="min-w-20 text-center tabular-nums">
                  Hal {currentPage} / {totalPages}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPage(Math.min(currentPage + 1, totalPages))}
                  disabled={currentPage >= totalPages || isPending}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
