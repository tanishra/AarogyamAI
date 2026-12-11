'use client';

import { Fragment, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ConsentAPI } from '@/lib/api/services/consent';
import { useI18n } from '@/lib/i18n';
import { Badge, Input, Select } from '@/components/ui';
import { SkeletonBlock } from '@/components/common';

import type { ConsentRecord } from '@/lib/api/types';

type StatusVariant = 'success' | 'danger' | 'neutral';

export default function ConsentRecordList() {
  const { t } = useI18n();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  // Fetch consent records
  const { data: records = [], isLoading, error } = useQuery({
    queryKey: ['consent-records', statusFilter, typeFilter],
    queryFn: () =>
      ConsentAPI.getConsentRecords(
        undefined,
        statusFilter !== 'all' ? (statusFilter as ConsentRecord['status']) : undefined
      ),
  });

  // Filter by search term and type
  const filteredRecords = records.filter((record) => {
    const matchesSearch =
      record.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.patientId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType =
      typeFilter === 'all' || record.consentType.toLowerCase() === typeFilter.toLowerCase();
    return matchesSearch && matchesType;
  });

  const getStatusVariant = (status: string): StatusVariant => {
    switch (status) {
      case 'active':
        return 'success';
      case 'withdrawn':
        return 'danger';
      case 'expired':
      default:
        return 'neutral';
    }
  };

  if (isLoading) {
    return <SkeletonBlock rows={5} />;
  }

  if (error) {
    return (
      <div role="alert" className="ui-surface border-danger/40 bg-danger-soft p-4">
        <h3 className="font-semibold text-danger">{t('consent.loadError')}</h3>
        <p className="mt-2 text-danger">
          {error instanceof Error ? error.message : t('consent.loadFailed')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="ui-surface p-5">
        <h3 className="ui-heading mb-4 text-lg">{t('consent.searchRecords')}</h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Search */}
          <Input
            label={t('consent.searchPatient')}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t('consent.searchPlaceholder')}
          />

          {/* Status Filter */}
          <Select
            label={t('common.status')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">{t('common.allStatuses')}</option>
            <option value="active">{t('common.active')}</option>
            <option value="withdrawn">{t('consent.withdrawn')}</option>
            <option value="expired">{t('consent.expired')}</option>
          </Select>

          {/* Type Filter */}
          <Select
            label={t('admin.consentType')}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">{t('common.allTypes')}</option>
            <option value="treatment">{t('consent.typeTreatment')}</option>
            <option value="research">{t('consent.typeResearch')}</option>
            <option value="data_sharing">{t('consent.typeDataSharing')}</option>
            <option value="marketing">{t('consent.typeMarketing')}</option>
          </Select>
        </div>
      </div>

      {/* Records Table */}
      <div className="ui-surface overflow-hidden">
        <div className="border-b border-line p-5">
          <h3 className="ui-heading text-lg">{t('admin.consentRecords')}</h3>
          <p className="ui-subtle tnum mt-1 text-sm">
            {t('consent.recordsFound', { count: filteredRecords.length, plural: filteredRecords.length !== 1 ? 's' : '' })}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-line">
            <thead className="bg-surface-muted">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('queue.patient')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('admin.consentType')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('consent.grantedDate')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('consent.expiration')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.status')}
                </th>
                <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-faint">
                    {t('consent.noRecords')}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record) => (
                  <Fragment key={record.id}>
                    <tr className="transition-colors duration-fast hover:bg-surface-muted/60">
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="text-sm font-medium text-ink">
                          {record.patientName}
                        </div>
                        <div className="font-mono text-xs text-faint">{record.patientId}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-ink">
                        {record.consentType}
                      </td>
                      <td className="tnum whitespace-nowrap px-4 py-3 text-sm text-ink">
                        {new Date(record.grantedAt).toLocaleDateString()}
                      </td>
                      <td className="tnum whitespace-nowrap px-4 py-3 text-sm text-ink">
                        {record.expiresAt
                          ? new Date(record.expiresAt).toLocaleDateString()
                          : t('consent.noExpiration')}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={getStatusVariant(record.status)} dot>
                          {record.status}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm">
                        <button
                          onClick={() =>
                            setExpandedRow(expandedRow === record.id ? null : record.id)
                          }
                          aria-expanded={expandedRow === record.id}
                          aria-controls={`consent-details-${record.id}`}
                          className="ui-focus-ring rounded-md font-medium text-brand transition-colors duration-fast hover:text-brand-strong"
                        >
                          {expandedRow === record.id ? t('common.hideDetails') : t('admin.viewDetails')}
                        </button>
                      </td>
                    </tr>

                    {/* Expanded Row */}
                    {expandedRow === record.id && (
                      <tr id={`consent-details-${record.id}`}>
                        <td colSpan={6} className="bg-surface-sunken px-4 py-4">
                          <div className="space-y-4">
                            {/* Data Categories */}
                            <div>
                              <h4 className="ui-heading mb-2 text-sm">
                                {t('admin.dataCategories')}
                              </h4>
                              <div className="flex flex-wrap gap-2">
                                {record.scope.dataCategories.map((category, idx) => (
                                  <span
                                    key={idx}
                                    className="ui-chip border-transparent bg-info-soft text-brand-strong"
                                  >
                                    {category}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {/* Processing Purposes */}
                            <div>
                              <h4 className="ui-heading mb-2 text-sm">
                                {t('consent.processingPurposes')}
                              </h4>
                              <div className="flex flex-wrap gap-2">
                                {record.scope.processingPurposes.map((purpose, idx) => (
                                  <span
                                    key={idx}
                                    className="ui-chip border-transparent bg-success-soft text-success"
                                  >
                                    {purpose}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {/* Withdrawal Info */}
                            {record.withdrawnAt && (
                              <div className="rounded-lg border border-danger/40 bg-danger-soft p-3">
                                <p className="text-sm text-danger">
                                  <span className="font-semibold">{t('consent.withdrawnOn')}</span>{' '}
                                  <span className="tnum">{new Date(record.withdrawnAt).toLocaleString()}</span>
                                </p>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
