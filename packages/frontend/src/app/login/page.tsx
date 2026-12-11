'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CircleAlert, Eye, EyeOff, LogIn } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AuthScene } from '@/components/common';
import { Button, Input, Select } from '@/components/ui';

type AuthTab = 'signin' | 'signup';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [activeTab, setActiveTab] = useState<AuthTab>('signin');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
    role: 'Patient',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  const routeByRole = (role: string) => {
    if (role === 'Patient') return '/patient/dashboard';
    if (role === 'Nurse') return '/nurse/dashboard';
    if (role === 'Doctor') return '/doctor/dashboard';
    return '/dashboard';
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await login({ email: formData.email, password: formData.password });
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr) as { role: string };
        router.push(routeByRole(user.role));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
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

      router.push(routeByRole(formData.role));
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
      title="Welcome back"
      subtitle="Sign in to your clinical workspace, or create an account."
      icon={<LogIn aria-hidden className="h-5 w-5" />}
    >
      <div className="mb-6 inline-flex rounded-lg border border-line bg-surface-muted p-1">
        <button
          type="button"
          onClick={() => setActiveTab('signin')}
          aria-pressed={activeTab === 'signin'}
          className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors duration-fast ${
            activeTab === 'signin' ? 'bg-surface text-ink shadow-xs' : 'text-soft hover:text-ink'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('signup')}
          aria-pressed={activeTab === 'signup'}
          className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors duration-fast ${
            activeTab === 'signup' ? 'bg-surface text-ink shadow-xs' : 'text-soft hover:text-ink'
          }`}
        >
          Sign Up
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : null}

      {activeTab === 'signin' ? (
        <form onSubmit={handleSignIn} className="space-y-4">
          <Input
            label="Email"
            type="email"
            required
            autoComplete="email"
            value={formData.email}
            onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
            placeholder="you@example.com"
          />
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={formData.password}
            onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
            placeholder="Enter password"
            trailing={passwordToggle(showPassword, setShowPassword, 'password')}
          />

          <Button type="submit" size="lg" className="w-full" loading={isLoading}>
            {isLoading ? 'Signing in...' : 'Sign In'}
          </Button>

          <div className="flex items-center justify-between text-sm">
            <Link href="/reset-password" className="font-medium text-brand hover:text-brand-strong">
              Forgot password?
            </Link>
            <Link href="/mfa-verify" className="font-medium text-soft hover:text-ink">
              MFA verify
            </Link>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSignUp} className="space-y-4">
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

          <Input
            label="Password"
            type={showSignupPassword ? 'text' : 'password'}
            required
            minLength={8}
            autoComplete="new-password"
            value={formData.password}
            onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
            placeholder="Minimum 8 characters"
            hint="Minimum 8 characters"
            trailing={passwordToggle(showSignupPassword, setShowSignupPassword, 'password')}
          />

          <Button type="submit" size="lg" className="w-full" loading={isLoading}>
            {isLoading ? 'Creating account...' : 'Create Account'}
          </Button>
        </form>
      )}
    </AuthScene>
  );
}
