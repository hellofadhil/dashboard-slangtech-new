'use client';

import { type ChangeEvent, type FormEvent, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  ExternalLink,
  FileText,
  FolderOpen,
  HardDrive,
  Link2,
  PlayCircle,
  Plus,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  addEnrollmentSessionMaterialAction,
  deleteEnrollmentSessionMaterialAction,
} from '@/features/enrollments/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type {
  EnrollmentScheduleSession,
  SessionMaterial,
  SessionMaterialType,
} from '@/lib/dashboard/types';

interface SessionMaterialsDialogProps {
  enrollmentId: string;
  session: EnrollmentScheduleSession;
}

const MAX_MATERIAL_SIZE = 15 * 1024 * 1024;

function detectLinkType(rawUrl: string): Exclude<SessionMaterialType, 'file'> {
  const lower = rawUrl.trim().toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    return 'youtube';
  }
  if (lower.includes('drive.google.com') || lower.includes('docs.google.com')) {
    return 'drive';
  }
  return 'link';
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getMaterialTypeLabel(type: SessionMaterialType): string {
  switch (type) {
    case 'file':
      return 'File';
    case 'youtube':
      return 'YouTube';
    case 'drive':
      return 'Google Drive';
    default:
      return 'Tautan';
  }
}

function MaterialTypeIcon({ type }: { type: SessionMaterialType }) {
  switch (type) {
    case 'file':
      return <FileText className="h-4 w-4 text-primary" aria-hidden="true" />;
    case 'youtube':
      return <PlayCircle className="h-4 w-4 text-red-600" aria-hidden="true" />;
    case 'drive':
      return <HardDrive className="h-4 w-4 text-blue-600" aria-hidden="true" />;
    default:
      return <Link2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />;
  }
}

export function SessionMaterialsDialog({ enrollmentId, session }: SessionMaterialsDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'link' | 'file'>('link');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [linkType, setLinkType] = useState<Exclude<SessionMaterialType, 'file'>>('link');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const materials: SessionMaterial[] = session.materials ?? [];

  const resetForm = () => {
    setTitle('');
    setUrl('');
    setLinkType('link');
    setDescription('');
    setSelectedFile(null);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0] ?? null;
    if (nextFile && nextFile.size > MAX_MATERIAL_SIZE) {
      toast.error('Ukuran file materi maksimal 15 MB.');
      event.target.value = '';
      setSelectedFile(null);
      return;
    }

    setSelectedFile(nextFile);
    if (nextFile && !title.trim()) {
      setTitle(nextFile.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleAddMaterial = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!title.trim()) {
      toast.error('Judul materi wajib diisi.');
      return;
    }

    if (mode === 'link') {
      if (!url.trim()) {
        toast.error('Link materi wajib diisi.');
        return;
      }

      startTransition(async () => {
        const result = await addEnrollmentSessionMaterialAction({
          enrollmentId,
          sessionId: session.id,
          title: title.trim(),
          type: linkType,
          url: url.trim(),
          description: description.trim(),
        });

        if (!result.success) {
          toast.error(result.message);
          return;
        }

        toast.success(result.message);
        resetForm();
        router.refresh();
      });
      return;
    }

    if (!selectedFile) {
      toast.error('Pilih file materi yang ingin diunggah.');
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const uploadResponse = await fetch('/api/materials/upload', {
        method: 'POST',
        body: formData,
      });
      const uploadData = (await uploadResponse.json().catch(() => null)) as {
        url?: string;
        fileName?: string;
        contentType?: string;
        size?: number;
        error?: string;
      } | null;

      if (!uploadResponse.ok || !uploadData?.url) {
        throw new Error(uploadData?.error || 'Gagal mengunggah file materi.');
      }

      const result = await addEnrollmentSessionMaterialAction({
        enrollmentId,
        sessionId: session.id,
        title: title.trim(),
        type: 'file',
        url: uploadData.url,
        description: description.trim(),
        fileName: uploadData.fileName || selectedFile.name,
        fileSize: uploadData.size ?? selectedFile.size,
        contentType: uploadData.contentType || selectedFile.type,
      });

      if (!result.success) {
        throw new Error(result.message);
      }

      toast.success(result.message);
      resetForm();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal menambahkan materi file.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = (materialId: string) => {
    setDeletingId(materialId);
    startTransition(async () => {
      const result = await deleteEnrollmentSessionMaterialAction({
        enrollmentId,
        sessionId: session.id,
        materialId,
      });

      setDeletingId(null);
      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  };

  const isBusy = isPending || isUploading;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="gap-1.5">
          <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{materials.length > 0 ? `${materials.length} Materi` : 'Tambah Materi'}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            Materi {session.title || `Sesi ${session.sessionNumber}`}
          </DialogTitle>
          <DialogDescription>
            Tambahkan file, link YouTube, Google Drive, atau tautan pendukung lainnya khusus untuk sesi ini.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-semibold text-foreground">
              Daftar Materi ({materials.length})
            </p>
            {materials.length === 0 ? (
              <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                Belum ada materi untuk sesi ini. Tambahkan melalui form di bawah.
              </div>
            ) : (
              <div className="space-y-2.5">
                {materials.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
                        <MaterialTypeIcon type={item.type} />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-foreground">{item.title}</p>
                          <Badge variant="outline" className="text-xs">
                            {getMaterialTypeLabel(item.type)}
                          </Badge>
                          {item.fileSize ? (
                            <span className="text-xs text-muted-foreground">
                              {formatFileSize(item.fileSize)}
                            </span>
                          ) : null}
                        </div>
                        {item.description ? (
                          <p className="text-xs text-muted-foreground">{item.description}</p>
                        ) : null}
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline"
                        >
                          <span className="max-w-[320px] truncate">{item.fileName || item.url}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(item.id)}
                      disabled={isBusy}
                      aria-label={`Hapus materi ${item.title}`}
                      className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span className="ml-1.5 sm:sr-only">
                        {deletingId === item.id ? 'Menghapus...' : 'Hapus'}
                      </span>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleAddMaterial} className="space-y-4 rounded-lg border bg-muted/20 p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-foreground">Tambah Materi Baru</p>
              <Tabs value={mode} onValueChange={(value) => setMode(value as 'link' | 'file')}>
                <TabsList>
                  <TabsTrigger value="link">Link / URL</TabsTrigger>
                  <TabsTrigger value="file">Upload File</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {mode === 'link' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor={`mat-url-${session.id}`}>URL Materi</Label>
                  <Input
                    id={`mat-url-${session.id}`}
                    type="url"
                    value={url}
                    onChange={(event) => {
                      const nextUrl = event.target.value;
                      setUrl(nextUrl);
                      setLinkType(detectLinkType(nextUrl));
                    }}
                    placeholder="https://youtube.com/... atau https://drive.google.com/..."
                    disabled={isBusy}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`mat-type-${session.id}`}>Jenis Tautan</Label>
                  <Select
                    value={linkType}
                    onValueChange={(value) => setLinkType(value as Exclude<SessionMaterialType, 'file'>)}
                    disabled={isBusy}
                  >
                    <SelectTrigger id={`mat-type-${session.id}`} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="youtube">YouTube</SelectItem>
                      <SelectItem value="drive">Google Drive</SelectItem>
                      <SelectItem value="link">Tautan Lainnya</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`mat-title-${session.id}`}>Judul Materi</Label>
                  <Input
                    id={`mat-title-${session.id}`}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Contoh: Modul Pinyin Dasar"
                    disabled={isBusy}
                    required
                  />
                </div>
              </div>
            ) : (
              <div className="grid gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`mat-file-${session.id}`}>Pilih File (Maks. 15 MB)</Label>
                  <Input
                    id={`mat-file-${session.id}`}
                    type="file"
                    onChange={handleFileChange}
                    disabled={isBusy}
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Mendukung PDF, Word, PowerPoint, Excel, gambar, audio, dan ZIP.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`mat-file-title-${session.id}`}>Judul Materi</Label>
                  <Input
                    id={`mat-file-title-${session.id}`}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Contoh: Slide Pertemuan 1"
                    disabled={isBusy}
                    required
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor={`mat-desc-${session.id}`}>Catatan / Deskripsi (Opsional)</Label>
              <Textarea
                id={`mat-desc-${session.id}`}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Arahan singkat untuk siswa mengenai materi ini"
                rows={2}
                disabled={isBusy}
              />
            </div>

            <Button type="submit" disabled={isBusy} className="gap-2">
              {mode === 'file' ? (
                <UploadCloud className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isUploading ? 'Mengunggah File...' : isPending ? 'Menyimpan...' : 'Simpan Materi'}</span>
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
