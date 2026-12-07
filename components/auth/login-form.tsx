'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  setPersistence,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { LockKeyhole } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { normalizeAuthEmail } from '@/lib/auth/email';
import { getSafeInternalPath } from '@/lib/auth/redirect';
import { auth } from '@/lib/firebase/auth';

const SAVED_ADMIN_LOGIN_KEY = 'slangtech_admin_saved_login';

function getReadableLoginError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: unknown }).code)
    : '';

  if (code.includes('auth/invalid-credential') || code.includes('auth/wrong-password')) {
    return 'Email atau password salah.';
  }

  if (code.includes('auth/user-not-found')) {
    return 'Akun tidak ditemukan.';
  }

  if (code.includes('auth/too-many-requests')) {
    return 'Terlalu banyak percobaan login. Coba lagi nanti.';
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Gagal login. Periksa email dan password.';
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    try {
      const savedLogin = window.localStorage.getItem(SAVED_ADMIN_LOGIN_KEY);
      if (savedLogin) {
        setEmail(savedLogin);
        setRememberMe(true);
      }
    } catch {
      // Ignore storage errors when blocked by browser privacy settings
    }
  }, []);

  const resolvedPreviewEmail =
    email.trim() && !email.includes('@') ? normalizeAuthEmail(email) : '';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const loginEmail = normalizeAuthEmail(email);

      try {
        if (rememberMe) {
          window.localStorage.setItem(SAVED_ADMIN_LOGIN_KEY, email.trim());
        } else {
          window.localStorage.removeItem(SAVED_ADMIN_LOGIN_KEY);
        }
      } catch {
        // Ignore storage errors
      }

      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence,
      );

      const credential = await signInWithEmailAndPassword(auth, loginEmail, password);
      const idToken = await credential.user.getIdToken();
      const refreshToken = credential.user.refreshToken;
      const body = rememberMe && refreshToken
        ? { idToken, refreshToken, rememberMe }
        : { idToken, rememberMe };
      const response = await fetch('/api/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(data?.message || 'Gagal membuat sesi login');
      }

      toast.success('Login berhasil');
      router.replace(getSafeInternalPath(searchParams.get('next'), '/dashboard'));
      router.refresh();
    } catch (error) {
      toast.error(getReadableLoginError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-md border bg-muted">
          <LockKeyhole className="h-5 w-5" />
        </div>
        <CardTitle>Login Admin</CardTitle>
        <CardDescription>
          Halaman ini khusus untuk Administrator. Guru dan siswa silakan masuk melalui website client.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email atau Username</Label>
            <Input
              id="email"
              type="text"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              placeholder="nama@email.com atau username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isSubmitting}
              required
            />
            {resolvedPreviewEmail ? (
              <p className="text-xs font-medium text-primary">
                Masuk sebagai {resolvedPreviewEmail}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Input tanpa @ otomatis memakai domain @slangtech.asia.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 select-none text-xs text-muted-foreground hover:text-foreground">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              disabled={isSubmitting}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <span>Ingat saya di perangkat ini</span>
          </label>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Masuk...' : 'Masuk'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
