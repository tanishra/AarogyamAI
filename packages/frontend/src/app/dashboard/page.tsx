'use client';

import Link from 'next/link';
import { ArrowRight, ClipboardList, FileCheck, Gauge, ScrollText, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AuthGuard } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { Navigation } from '@/components/Navigation';
import { AppShell, PageHeader } from '@/components/common';

function DashboardContent() {
  const { user, role } = useAuth();
  const { t } = useI18n();

  const adminCards: { title: string; description: string; href: string; tag: string; icon: LucideIcon }[] = [
    { title: t('admin.userManagement'), description: t('admin.cardUsersDesc'), href: '/admin/users', tag: t('admin.tagCore'), icon: Users },
    { title: t('admin.cardMetrics'), description: t('admin.cardMetricsDesc'), href: '/metrics', tag: t('admin.tagAnalytics'), icon: Gauge },
    { title: t('admin.cardAudit'), description: t('admin.cardAuditDesc'), href: '/audit', tag: t('admin.tagCompliance'), icon: ScrollText },
    { title: t('admin.cardConsent'), description: t('admin.cardConsentDesc'), href: '/admin/consent', tag: t('admin.tagDpo'), icon: FileCheck },
  ];

  const dpoCards: { title: string; description: string; href: string; tag: string; icon: LucideIcon }[] = [
    { title: t('admin.cardDpo'), description: t('admin.cardDpoDesc'), href: '/dpo', tag: t('admin.tagPrimary'), icon: ShieldCheck },
    { title: t('admin.cardAudit'), description: t('admin.cardAuditDescDpo'), href: '/audit', tag: t('admin.tagSecurity'), icon: ScrollText },
    { title: t('admin.cardConsent'), description: t('admin.cardConsentDescDpo'), href: '/admin/consent', tag: t('admin.tagLegal'), icon: ClipboardList },
  ];

  const cards = role === 'Administrator' ? adminCards : dpoCards;

  return (
    <>
      <Navigation />
      <AppShell>
        <PageHeader
          title={t('admin.welcome', { name: user?.name || t('admin.userFallback') })}
          subtitle={t('admin.welcomeDesc')}
          badge={role || t('common.role')}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {cards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                href={card.href}
                className="ui-surface ui-surface-hover ui-focus-ring group animate-fade-up p-5"
                style={{ animationDelay: `${Math.min(idx * 80, 260)}ms` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="ui-chip">{card.tag}</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-md bg-surface-muted text-soft transition-colors duration-fast group-hover:bg-brand-soft group-hover:text-brand-strong">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                </div>
                <h3 className="ui-heading mt-3 text-lg transition-colors duration-fast group-hover:text-brand-strong">{card.title}</h3>
                <p className="ui-subtle mt-1.5 text-sm">{card.description}</p>
                <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
                  {t('admin.openWorkspace')}
                  <ArrowRight className="h-4 w-4 transition-transform duration-fast group-hover:translate-x-0.5" aria-hidden />
                </p>
              </Link>
            );
          })}
        </div>

        <section className="ui-surface mt-6 p-5">
          <h2 className="ui-heading text-base">{t('admin.opSnapshot')}</h2>
          <p className="ui-subtle mt-1.5 text-sm">
            {t('admin.opSnapshotDesc')}
          </p>
        </section>
      </AppShell>
    </>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}
