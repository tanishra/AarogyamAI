'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TriangleAlert } from 'lucide-react';
import { AuditLogAPI } from '@/lib/api/services/auditLog';
import { useI18n } from '@/lib/i18n';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { TooltipValueType } from 'recharts';
import { Badge, Button, Input } from '@/components/ui';
import { SkeletonBlock } from '@/components/common';

// SVG chart internals can't resolve Tailwind classes — these literals mirror
// the token values in globals.css (--primary, --line, --text-faint).
const CHART_BRAND = '#0E61FE';
const CHART_GRID = '#E2E8F0';
const CHART_TICK = '#94A3B8';

interface AccessPattern {
  userId: string;
  userName: string;
  userRole: string;
  accessCount: number;
  lastAccess: string;
  purpose: string;
  isAnomaly: boolean;
}

interface TimelinePoint {
  date: string;
  count: number;
}

interface AccessPatternsResponse {
  patterns?: AccessPattern[];
  timeline?: TimelinePoint[];
}

export default function AccessPatternViewer() {
  const { t } = useI18n();
  const [patientId, setPatientId] = useState('');
  const [searchPatientId, setSearchPatientId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Fetch access patterns
  const { data, isLoading, error } = useQuery({
    queryKey: ['access-patterns', searchPatientId, startDate, endDate],
    queryFn: () =>
      AuditLogAPI.getAccessPatterns(searchPatientId, startDate || undefined, endDate || undefined),
    enabled: !!searchPatientId,
  });

  const handleSearch = () => {
    setSearchPatientId(patientId);
  };

  const responseData = data as AccessPattern[] | AccessPatternsResponse | undefined;
  const patterns: AccessPattern[] = Array.isArray(responseData)
    ? responseData
    : (responseData?.patterns || []);
  const timeline: TimelinePoint[] = Array.isArray(responseData)
    ? []
    : (responseData?.timeline || []);

  return (
    <div className="space-y-6">
      {/* Search Form */}
      <div className="ui-surface p-5">
        <h3 aria-level={2} className="ui-heading mb-4 text-lg">
          {t('audit.patternsTitle')}
        </h3>

        <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Input
            label={t('audit.patientIdLabel')}
            type="text"
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            placeholder={t('audit.enterPatientId')}
          />
          <Input
            label={t('admin.startDate')}
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label={t('admin.endDate')}
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>

        <Button onClick={handleSearch} disabled={!patientId}>
          {t('audit.searchPatterns')}
        </Button>
      </div>

      {/* Results */}
      {searchPatientId && (
        <>
          {isLoading ? (
            <SkeletonBlock rows={5} />
          ) : error ? (
            <div role="alert" className="ui-surface border-danger/40 bg-danger-soft p-4">
              <h3 aria-level={2} className="font-semibold text-danger">{t('audit.patternsLoadError')}</h3>
              <p className="mt-2 text-danger">
                {error instanceof Error ? error.message : t('audit.patternsLoadFailed')}
              </p>
            </div>
          ) : (
            <>
              {/* Timeline Chart */}
              {timeline.length > 0 && (
                <div className="ui-surface p-5">
                  <h4 aria-level={3} className="ui-heading mb-4 text-lg">
                    {t('audit.timelineTitle')}
                  </h4>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={timeline}>
                      <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 12, fill: CHART_TICK }}
                        tickFormatter={(value) => new Date(value).toLocaleDateString()}
                      />
                      <YAxis tick={{ fontSize: 12, fill: CHART_TICK }} />
                      <Tooltip
                        labelFormatter={(value) => new Date(String(value)).toLocaleString()}
                        formatter={(value: TooltipValueType | undefined) => [value, t('audit.accesses')]}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="count"
                        stroke={CHART_BRAND}
                        strokeWidth={2}
                        name={t('audit.accessCount')}
                        dot={{ fill: CHART_BRAND }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Access Pattern Table */}
              <div className="ui-surface overflow-hidden">
                <div className="border-b border-line p-5">
                  <h4 aria-level={3} className="ui-heading text-lg">
                    {t('audit.usersWhoAccessed')}
                  </h4>
                  <p className="ui-subtle tnum mt-1 text-sm">
                    {t('audit.usersFound', { count: patterns.length, plural: patterns.length !== 1 ? 's' : '' })}
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-line">
                    <thead className="bg-surface-muted">
                      <tr>
                        <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                          {t('admin.user')}
                        </th>
                        <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                          {t('audit.accessCount')}
                        </th>
                        <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                          {t('audit.lastAccess')}
                        </th>
                        <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                          {t('audit.purpose')}
                        </th>
                        <th scope="col" className="px-4 py-3 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                          {t('common.status')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {patterns.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-12 text-center text-sm text-faint">
                            {t('audit.noPatterns')}
                          </td>
                        </tr>
                      ) : (
                        patterns.map((pattern) => (
                          <tr
                            key={pattern.userId}
                            className={pattern.isAnomaly ? 'bg-danger-soft/50' : ''}
                          >
                            <td className="whitespace-nowrap px-4 py-3">
                              <div className="text-sm font-medium text-ink">
                                {pattern.userName}
                              </div>
                              <div className="text-xs text-faint">{pattern.userRole}</div>
                            </td>
                            <td className="tnum whitespace-nowrap px-4 py-3 text-sm font-semibold text-ink">
                              {pattern.accessCount}
                            </td>
                            <td className="tnum whitespace-nowrap px-4 py-3 text-sm text-ink">
                              {new Date(pattern.lastAccess).toLocaleString()}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm text-ink">
                              {pattern.purpose}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              {pattern.isAnomaly ? (
                                <Badge variant="danger" dot>
                                  <TriangleAlert aria-hidden className="h-3 w-3" />
                                  {t('audit.anomaly')}
                                </Badge>
                              ) : (
                                <Badge variant="success" dot>{t('history.normal')}</Badge>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
