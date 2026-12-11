import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { TooltipValueType } from 'recharts';
import { TriangleAlert } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

// SVG chart internals can't resolve Tailwind classes — these literals mirror
// the token values in globals.css.
const CHART_SUCCESS = '#16A34A';
const CHART_DANGER = '#DC2626';
const CHART_GRID = '#E2E8F0';
const CHART_TICK = '#94A3B8';

interface AIAcceptanceData {
  overallRate: number;
  daily: Array<{ date: string; value: number }>;
  weekly: Array<{ date: string; value: number }>;
  monthly: Array<{ date: string; value: number }>;
  byDoctor: Record<string, number>;
  warningThreshold: boolean;
}

interface AIAcceptanceChartProps {
  data?: AIAcceptanceData;
  period: 'daily' | 'weekly' | 'monthly';
}

export default function AIAcceptanceChart({ data, period }: AIAcceptanceChartProps) {
  const { t } = useI18n();
  if (!data) {
    return (
      <div className="ui-surface p-5">
        <h3 aria-level={2} className="ui-heading mb-4 text-lg">{t('admin.aiAcceptanceRate')}</h3>
        <div className="text-faint">{t('admin.noData')}</div>
      </div>
    );
  }

  // Select data based on period
  const chartData = data[period] || [];

  // Format doctor data for table
  const doctorData = Object.entries(data.byDoctor || {}).map(([doctor, rate]) => ({
    doctor,
    rate,
  }));

  // Determine color based on threshold
  const rateColor = data.warningThreshold ? 'text-danger' : 'text-success';
  const chartColor = data.warningThreshold ? CHART_DANGER : CHART_SUCCESS;

  return (
    <div className="ui-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 aria-level={2} className="ui-heading text-lg">{t('admin.aiAcceptanceRate')}</h3>
        <div className={`tnum text-3xl font-semibold ${rateColor}`}>
          {data.overallRate.toFixed(1)}%
        </div>
      </div>

      {/* Warning Indicator */}
      {data.warningThreshold && (
        <div role="alert" className="mb-4 rounded-lg border border-danger/40 bg-danger-soft p-3">
          <div className="flex items-center gap-2">
            <TriangleAlert aria-hidden className="h-5 w-5 shrink-0 text-danger" />
            <span className="text-sm font-medium text-danger">
              {t('admin.aiAcceptWarn')}
            </span>
          </div>
        </div>
      )}

      {/* Trend Chart */}
      <div className="mb-6">
        <h4 className="mb-3 text-sm font-medium text-soft">{t('admin.acceptanceTrend')}</h4>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 12, fill: CHART_TICK }}
              tickFormatter={(value) => {
                const date = new Date(value);
                return period === 'monthly'
                  ? date.toLocaleDateString('en-US', { month: 'short' })
                  : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
              }}
            />
            <YAxis
              tick={{ fontSize: 12, fill: CHART_TICK }}
              domain={[0, 100]}
              tickFormatter={(value) => `${value}%`}
            />
            <Tooltip
              labelFormatter={(value) => new Date(String(value)).toLocaleDateString()}
              formatter={(value: TooltipValueType | undefined) => [`${Number(value).toFixed(1)}%`, t('admin.acceptanceRate')]}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="value"
              stroke={chartColor}
              strokeWidth={2}
              name={t('admin.acceptanceRate')}
              dot={{ fill: chartColor }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Doctor Segmentation */}
      {doctorData.length > 0 && (
        <div>
          <h4 className="mb-3 text-sm font-medium text-soft">{t('admin.byDoctor')}</h4>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line">
              <thead>
                <tr>
                  <th scope="col" className="px-3 py-2 text-left text-2xs font-semibold uppercase tracking-wide text-faint">
                    {t('common.doctor')}
                  </th>
                  <th scope="col" className="px-3 py-2 text-right text-2xs font-semibold uppercase tracking-wide text-faint">
                    {t('admin.acceptanceRate')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {doctorData.map(({ doctor, rate }) => (
                  <tr key={doctor}>
                    <td className="px-3 py-2 text-sm text-ink">{doctor}</td>
                    <td className={`tnum px-3 py-2 text-right text-sm font-medium ${
                      rate < 40 ? 'text-danger' : 'text-success'
                    }`}>
                      {rate.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
