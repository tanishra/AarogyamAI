'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, Input, Select } from '@/components/ui';

export interface AuditLogFilters {
  userId?: string;
  actionType?: string;
  startDate?: string;
  endDate?: string;
  resource?: string;
}

interface AuditLogSearchProps {
  onSearch?: (filters: AuditLogFilters) => void;
}

export default function AuditLogSearch({ onSearch }: AuditLogSearchProps) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<AuditLogFilters>({});
  const [activeFilters, setActiveFilters] = useState<AuditLogFilters>({});

  const handleFilterChange = (key: keyof AuditLogFilters, value: string) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value || undefined,
    }));
  };

  const handleSearch = () => {
    setActiveFilters(filters);
    if (onSearch) {
      onSearch(filters);
    }
    // Invalidate query to trigger refetch with new filters
    queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
  };

  const handleClearFilters = () => {
    setFilters({});
    setActiveFilters({});
    if (onSearch) {
      onSearch({});
    }
    queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
  };

  const activeFilterCount = Object.values(activeFilters).filter(Boolean).length;

  return (
    <div className="ui-surface p-5">
      <h3 aria-level={2} className="ui-heading mb-4 text-lg">{t('admin.searchAuditLogs')}</h3>

      {/* Filter Form */}
      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Input
          label={t('admin.userId')}
          type="text"
          value={filters.userId || ''}
          onChange={(e) => handleFilterChange('userId', e.target.value)}
          placeholder={t('admin.enterUserId')}
        />

        <Select
          label={t('admin.actionType')}
          value={filters.actionType || ''}
          onChange={(e) => handleFilterChange('actionType', e.target.value)}
        >
          <option value="">{t('admin.allActions')}</option>
          <option value="login">{t('admin.actionLogin')}</option>
          <option value="logout">{t('admin.actionLogout')}</option>
          <option value="registration_approved">{t('admin.actionRegApproved')}</option>
          <option value="registration_rejected">{t('admin.actionRegRejected')}</option>
          <option value="role_change">{t('admin.actionRoleChange')}</option>
          <option value="account_deactivation">{t('admin.actionDeactivation')}</option>
          <option value="account_activation">{t('admin.actionActivation')}</option>
          <option value="password_reset">{t('admin.actionPasswordReset')}</option>
          <option value="mfa_enabled">{t('admin.actionMfaEnabled')}</option>
          <option value="mfa_disabled">{t('admin.actionMfaDisabled')}</option>
          <option value="consent_withdrawal">{t('admin.actionConsentWithdrawal')}</option>
          <option value="grievance_update">{t('admin.actionGrievanceUpdate')}</option>
          <option value="data_access_fulfilled">{t('admin.actionDataAccess')}</option>
        </Select>

        <Input
          label={t('admin.resource')}
          type="text"
          value={filters.resource || ''}
          onChange={(e) => handleFilterChange('resource', e.target.value)}
          placeholder={t('admin.enterResourceId')}
        />

        <Input
          label={t('admin.startDate')}
          type="date"
          value={filters.startDate || ''}
          onChange={(e) => handleFilterChange('startDate', e.target.value)}
        />

        <Input
          label={t('admin.endDate')}
          type="date"
          value={filters.endDate || ''}
          onChange={(e) => handleFilterChange('endDate', e.target.value)}
        />
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-3">
        <Button onClick={handleSearch}>{t('common.search')}</Button>
        <Button variant="secondary" onClick={handleClearFilters}>{t('admin.clearFilters')}</Button>
        {activeFilterCount > 0 && (
          <span className="tnum text-sm text-faint">
            {t('admin.filtersActive', { count: activeFilterCount })}
          </span>
        )}
      </div>

      {/* Active Filter Chips */}
      {activeFilterCount > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {Object.entries(activeFilters).map(([key, value]) => {
            if (!value) return null;
            return (
              <span
                key={key}
                className="ui-chip border-transparent bg-brand-soft text-brand-strong"
              >
                <span className="font-medium capitalize">{key.replace(/([A-Z])/g, ' $1')}:</span>
                <span>{value}</span>
                <button
                  type="button"
                  aria-label={`${t('common.delete')} ${key}`}
                  onClick={() => {
                    const newFilters = { ...activeFilters };
                    delete newFilters[key as keyof AuditLogFilters];
                    setActiveFilters(newFilters);
                    setFilters(newFilters);
                    if (onSearch) {
                      onSearch(newFilters);
                    }
                    queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
                  }}
                  className="ui-focus-ring -mr-0.5 rounded-full p-0.5 text-brand transition-colors duration-fast hover:text-brand-strong"
                >
                  <X aria-hidden className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
