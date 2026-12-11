'use client';

import Link from 'next/link';
import { ArrowLeft, LogOut } from 'lucide-react';
import { RoleGuard, useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { AppShell, PageHeader } from '@/components/common';
import { Button } from '@/components/ui';
import { PatientChat } from '@/components/patient/PatientChat';

function PatientChatContent() {
  const { logout } = useAuth();
  const { t } = useI18n();

  return (
    <AppShell tone="patient">
      <PageHeader
        title="AI Nurse Intake"
        subtitle="Conversational pre-consultation workflow with adaptive symptom capture"
        badge="Live Session"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/patient/dashboard">
              <Button variant="secondary" icon={ArrowLeft}>{t('nav.dashboard')}</Button>
            </Link>
            <Button variant="secondary" icon={LogOut} onClick={logout}>
              {t('nav.logout')}
            </Button>
          </div>
        }
      />
      <PatientChat />
    </AppShell>
  );
}

export default function PatientChatPage() {
  return (
    <RoleGuard allowedRoles={['Patient']}>
      <PatientChatContent />
    </RoleGuard>
  );
}
