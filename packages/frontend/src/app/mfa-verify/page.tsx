'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CircleAlert, ShieldCheck } from 'lucide-react';
import { AuthScene } from '@/components/common';
import { Button, Input } from '@/components/ui';

export default function MFAVerificationPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      // Placeholder until full MFA backend flow is enabled.
      await new Promise((resolve) => setTimeout(resolve, 450));
      setError('MFA verification flow is not fully enabled yet. Contact administrator.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthScene
      title="Multi-factor verification"
      subtitle="Enter the 6-digit code from your authenticator app to continue."
      icon={<ShieldCheck aria-hidden className="h-5 w-5" />}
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

      <form className="space-y-4" onSubmit={handleSubmit}>
        <Input
          label="Verification code"
          type="text"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
          className="tnum text-center text-lg font-semibold tracking-[0.45em]"
          placeholder="000000"
          maxLength={6}
          pattern="[0-9]{6}"
        />

        <Button type="submit" size="lg" className="w-full" loading={isLoading} disabled={code.length !== 6}>
          {isLoading ? 'Verifying...' : 'Verify'}
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="w-full"
          onClick={() => router.push('/login')}
        >
          Back to Login
        </Button>
      </form>
    </AuthScene>
  );
}
