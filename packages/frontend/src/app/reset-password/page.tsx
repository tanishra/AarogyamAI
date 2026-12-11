'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { CircleAlert, CircleCheck, Eye, EyeOff, KeyRound } from 'lucide-react';
import { AuthScene } from '@/components/common';
import { Button, Input } from '@/components/ui';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (!token) {
      setError('Invalid reset token');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/password-reset/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Password reset failed');
      }

      setSuccess(true);
      setTimeout(() => {
        router.push('/login');
      }, 2500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const passwordToggle = (show: boolean, setShow: (v: boolean) => void, label: string) => (
    <button
      type="button"
      onClick={() => setShow(!show)}
      aria-label={show ? `Hide ${label}` : `Show ${label}`}
      aria-pressed={show}
      className="ui-focus-ring flex h-7 w-7 items-center justify-center rounded-md text-faint transition-colors duration-fast hover:text-soft"
    >
      {show ? <EyeOff aria-hidden className="h-4 w-4" /> : <Eye aria-hidden className="h-4 w-4" />}
    </button>
  );

  if (success) {
    return (
      <AuthScene
        title="Password updated"
        subtitle="Your credentials were changed successfully."
        icon={<CircleCheck aria-hidden className="h-5 w-5" />}
      >
        <div className="flex items-center gap-2.5 rounded-md border border-success/30 bg-success-soft px-4 py-3 text-sm text-success">
          <CircleCheck aria-hidden className="h-4 w-4 shrink-0" />
          Redirecting to login...
        </div>
      </AuthScene>
    );
  }

  return (
    <AuthScene
      title="Reset password"
      subtitle="Choose a new password for your account."
      icon={<KeyRound aria-hidden className="h-5 w-5" />}
    >
      {error ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : null}

      {!token && !error ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          Invalid reset link
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="New Password"
          type={showNewPassword ? 'text' : 'password'}
          required
          minLength={8}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Minimum 8 characters"
          hint="Minimum 8 characters"
          trailing={passwordToggle(showNewPassword, setShowNewPassword, 'new password')}
        />

        <Input
          label="Confirm Password"
          type={showConfirmPassword ? 'text' : 'password'}
          required
          minLength={8}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter password"
          trailing={passwordToggle(showConfirmPassword, setShowConfirmPassword, 'confirm password')}
        />

        <Button type="submit" size="lg" className="w-full" loading={isLoading}>
          {isLoading ? 'Resetting password...' : 'Reset Password'}
        </Button>

        <div className="text-center text-sm">
          <Link href="/login" className="font-semibold text-brand hover:text-brand-strong">
            Back to Login
          </Link>
        </div>
      </form>
    </AuthScene>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-bg px-4">
          <div className="ui-surface w-full max-w-md p-8 text-center">
            <p className="text-sm text-soft">Loading reset link...</p>
          </div>
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
