'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CircleAlert, Eye, EyeOff, UserPlus } from 'lucide-react';
import { AuthScene } from '@/components/common';
import { Button, Input, Select } from '@/components/ui';

export default function SignupPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'Patient',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Signup failed');

      localStorage.setItem('token', data.data.accessToken);
      localStorage.setItem('refreshToken', data.data.refreshToken);
      localStorage.setItem('user', JSON.stringify(data.data.user));

      if (formData.role === 'Patient') router.push('/patient/dashboard');
      else if (formData.role === 'Nurse') router.push('/nurse/dashboard');
      else if (formData.role === 'Doctor') router.push('/doctor/dashboard');
      else router.push('/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Signup failed');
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

  return (
    <AuthScene
      title="Create your account"
      subtitle="Set up role-based access to your clinical workspace."
      icon={<UserPlus aria-hidden className="h-5 w-5" />}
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

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Full Name"
          type="text"
          required
          autoComplete="name"
          value={formData.name}
          onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
          placeholder="John Doe"
        />

        <Input
          label="Email"
          type="email"
          required
          autoComplete="email"
          value={formData.email}
          onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
          placeholder="you@example.com"
        />

        <Select
          label="Role"
          value={formData.role}
          onChange={(e) => setFormData((prev) => ({ ...prev, role: e.target.value }))}
        >
          <option value="Patient">Patient</option>
          <option value="Nurse">Nurse</option>
          <option value="Doctor">Doctor</option>
        </Select>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            autoComplete="new-password"
            value={formData.password}
            onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
            placeholder="Min 8 chars"
            trailing={passwordToggle(showPassword, setShowPassword, 'password')}
          />
          <Input
            label="Confirm"
            type={showConfirmPassword ? 'text' : 'password'}
            required
            autoComplete="new-password"
            value={formData.confirmPassword}
            onChange={(e) => setFormData((prev) => ({ ...prev, confirmPassword: e.target.value }))}
            placeholder="Re-enter"
            trailing={passwordToggle(showConfirmPassword, setShowConfirmPassword, 'confirm password')}
          />
        </div>

        <Button type="submit" size="lg" className="w-full" loading={isLoading}>
          {isLoading ? 'Creating account...' : 'Create Account'}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-soft">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-brand hover:text-brand-strong">
          Sign in
        </Link>
      </p>
    </AuthScene>
  );
}
