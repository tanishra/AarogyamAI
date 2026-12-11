'use client';

import { Navigation } from '@/components/Navigation';
import { AuthGuard } from '@/lib/auth';
import { cn } from '@/components/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  ChartColumn,
  FileCheck,
  ScrollText,
  Users,
  type LucideIcon,
} from 'lucide-react';

const NAV_ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/admin/users', label: 'User Management', icon: Users },
  { href: '/metrics', label: 'Metrics Dashboard', icon: ChartColumn },
  { href: '/audit', label: 'Audit Logs', icon: ScrollText },
  { href: '/admin/consent', label: 'Consent & Grievance', icon: FileCheck },
  { href: '/admin/health', label: 'System Health', icon: Activity },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <AuthGuard>
      <Navigation />
      <div className="min-h-screen bg-bg">
        <div className="flex">
          {/* Sidebar */}
          <aside className="min-h-screen w-64 shrink-0 border-r border-line bg-surface">
            <div className="p-5">
              <h2 className="ui-heading mb-4 px-2 text-sm font-semibold uppercase tracking-wide text-faint">
                Admin Panel
              </h2>
              <nav aria-label="Admin sections" className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const active = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'ui-focus-ring flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors duration-fast',
                        active
                          ? 'bg-brand-soft font-semibold text-brand-strong'
                          : 'font-medium text-soft hover:bg-surface-muted hover:text-ink'
                      )}
                    >
                      <Icon aria-hidden className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </aside>

          {/* Main Content */}
          <main className="min-w-0 flex-1">
            <div className="mx-auto w-full max-w-7xl px-6 py-7 sm:px-8">{children}</div>
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
