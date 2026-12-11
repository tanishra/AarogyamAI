'use client';

import { useMemo, useState } from 'react';
import { Clock, HeartPulse, LogOut, MessageSquare, ShieldCheck } from 'lucide-react';
import { AuthGuard, useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { PatientChat } from '@/components/patient/PatientChat';
import { MedicalHistory } from '@/components/patient/MedicalHistory';
import { PatientProfile } from '@/components/patient/PatientProfile';
import { AppShell, PanelTabs, PageHeader, panelId, panelTabId } from '@/components/common';
import { Button } from '@/components/ui';

type TabId = 'chat' | 'history' | 'profile';

const WORKSPACE_CARDS = [
  {
    icon: ShieldCheck,
    title: 'Security',
    body: 'End-to-end encrypted session with role-based access controls.',
  },
  {
    icon: MessageSquare,
    title: 'Assistant',
    body: 'AI nurse captures symptoms and prepares structured context for care team.',
  },
  {
    icon: Clock,
    title: 'Session Goal',
    body: 'Complete intake in 5-10 minutes for faster clinical review.',
  },
] as const;

function PatientDashboardContent() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<TabId>('chat');

  const tabs = useMemo(
    () => [
      { id: 'chat' as TabId, label: 'AI Nurse Intake' },
      { id: 'history' as TabId, label: 'Consultation History' },
      { id: 'profile' as TabId, label: t('nav.profile') },
    ],
    [t]
  );

  return (
    <AppShell tone="patient">
      <PageHeader
        title="AarogyamAI Patient Portal"
        subtitle="Secure pre-consultation intake and symptom capture"
        badge="Patient"
        actions={
          <div className="flex items-center gap-3">
            <div className="hidden rounded-md border border-line bg-surface px-3 py-2 text-right sm:block">
              <p className="text-2xs text-faint">Signed in as</p>
              <p className="text-sm font-semibold text-ink">{user?.name || 'Patient'}</p>
            </div>
            <Button variant="secondary" icon={LogOut} onClick={logout}>
              {t('nav.logout')}
            </Button>
          </div>
        }
      />

      <section className="ui-surface mb-6 flex items-start gap-4 p-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
          <HeartPulse className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <h2 className="ui-heading text-lg">Your pre-consultation workspace</h2>
          <p className="ui-subtle mt-1 max-w-2xl text-sm">
            Complete intake, keep your medical profile current, and help the care team review your case faster.
          </p>
        </div>
      </section>

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {WORKSPACE_CARDS.map(({ icon: Icon, title, body }) => (
          <div key={title} className="ui-surface p-4">
            <div className="flex items-center gap-2">
              <Icon className="h-4 w-4 text-brand" aria-hidden />
              <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-faint">{title}</p>
            </div>
            <p className="ui-subtle mt-2 text-sm">{body}</p>
          </div>
        ))}
      </div>

      <PanelTabs tabs={tabs} value={activeTab} onChange={setActiveTab} />

      <div
        role="tabpanel"
        id={panelId('chat')}
        aria-labelledby={panelTabId('chat')}
        hidden={activeTab !== 'chat'}
      >
        <PatientChat />
      </div>
      <div
        role="tabpanel"
        id={panelId('history')}
        aria-labelledby={panelTabId('history')}
        hidden={activeTab !== 'history'}
      >
        <MedicalHistory />
      </div>
      <div
        role="tabpanel"
        id={panelId('profile')}
        aria-labelledby={panelTabId('profile')}
        hidden={activeTab !== 'profile'}
      >
        <PatientProfile />
      </div>
    </AppShell>
  );
}

export default function PatientDashboardPage() {
  return (
    <AuthGuard>
      <PatientDashboardContent />
    </AuthGuard>
  );
}
