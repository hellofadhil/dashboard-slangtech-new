import { NextRequest, NextResponse } from 'next/server';
import { getCurrentAdminUser } from '@/lib/auth/server';
import { uploadMaterialFileToR2 } from '@/lib/r2/server';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const adminUser = await getCurrentAdminUser();
    if (!adminUser) {
      return NextResponse.json({ error: 'Sesi admin tidak valid' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'File materi wajib dipilih' }, { status: 400 });
    }

    const result = await uploadMaterialFileToR2(file);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Gagal mengunggah file materi' },
      { status: 500 },
    );
  }
}
