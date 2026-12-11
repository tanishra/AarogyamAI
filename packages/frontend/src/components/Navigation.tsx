'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n, type Locale } from '@/lib/i18n';

export function Navigation() {
  const { user, role, logout } = useAuth();
  const { t, locale, setLocale } = useI18n();
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const localeSelect = (
    <select
      value={locale}
      onChange={(e) => setLocale(e.target.value as Locale)}
      aria-label={t('nav.language')}
      className="ui-focus-ring rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium text-soft"
    >
      <option value="en">EN</option>
      <option value="hi">हिंदी</option>
    </select>
  );

  const adminMenuItems = [
    { href: '/dashboard', label: t('nav.overview') },
    { href: '/admin/users', label: t('nav.users') },
    { href: '/metrics', label: t('nav.metrics') },
    { href: '/audit', label: t('nav.audit') },
    { href: '/admin/consent', label: t('nav.consent') },
  ];

  const dpoMenuItems = [
    { href: '/dashboard', label: t('nav.overview') },
    { href: '/dpo', label: t('nav.dpo') },
    { href: '/audit', label: t('nav.audit') },
    { href: '/admin/consent', label: t('nav.consent') },
  ];

  const menuItems = role === 'Administrator' ? adminMenuItems : dpoMenuItems;

  return (
    <nav className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-brand text-sm font-bold text-white">
            CZ
          </div>
          <div>
            <p className="text-sm font-bold text-ink">AarogyamAI Control</p>
            <p className="text-2xs font-semibold uppercase tracking-wide text-faint">{role || 'Access'}</p>
          </div>
          <div className="hidden items-center gap-1 md:flex">
            {menuItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`ui-focus-ring rounded-md px-3 py-2 text-sm font-medium transition-colors duration-fast ${
                    active
                      ? 'bg-brand-soft text-brand-strong'
                      : 'text-soft hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {localeSelect}
          <div className="text-right">
            <p className="text-sm font-semibold text-ink">{user?.name || 'User'}</p>
            <p className="text-xs text-faint">{role}</p>
          </div>
          <button
            onClick={() => void logout()}
            className="ui-focus-ring rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium text-soft transition-colors duration-fast hover:bg-surface-muted hover:text-ink"
          >
            {t('nav.logout')}
          </button>
        </div>

        <button
          onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          className="ui-focus-ring inline-flex rounded-md p-2 text-soft hover:bg-surface-muted md:hidden"
        >
          <span className="sr-only">{t('nav.toggleMenu')}</span>
          {isMobileMenuOpen ? (
            <X aria-hidden className="h-6 w-6" />
          ) : (
            <Menu aria-hidden className="h-6 w-6" />
          )}
        </button>
      </div>

      {isMobileMenuOpen ? (
        <div className="border-t border-line bg-surface p-3 md:hidden">
          <div className="space-y-1">
            {menuItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? 'page' : undefined}
                className={`block rounded-md px-3 py-2 text-sm font-medium ${
                  pathname === item.href ? 'bg-brand-soft text-brand-strong' : 'text-soft hover:bg-surface-muted'
                }`}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="mt-3">{localeSelect}</div>
          <button
            onClick={() => void logout()}
            className="ui-focus-ring mt-3 w-full rounded-md border border-line px-3 py-2 text-left text-sm font-medium text-soft hover:bg-surface-muted"
          >
            {t('nav.logout')}
          </button>
        </div>
      ) : null}
    </nav>
  );
}
