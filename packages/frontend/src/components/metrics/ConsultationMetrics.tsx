import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { TooltipValueType } from 'recharts';
import { useI18n } from '@/lib/i18n';

// SVG chart internals can't resolve Tailwind classes — these literals mirror
// the token values in globals.css (--primary, --line, --text-faint).
const CHART_BRAND = '#0E61FE';
const CHART_GRID = '#E2E8F0';
const CHART_TICK = '#94A3B8';

interface ConsultationData {
  total: number;
  daily: Array<{ date: string; value: number }>;
  weekly: Array<{ date: string; value: number }>;
  monthly: Array<{ date: string; value: number }>;
  byDoctor: Record<string, number>;
}

interface ConsultationMetricsProps {
  data?: ConsultationData;
  period: 'daily' | 'weekly' | 'monthly';
}

export default function ConsultationMetrics({ data, period }: ConsultationMetricsProps) {
  const { t } = useI18n();
  if (!data) {
    return (
      <div className="ui-surface p-5">
        <h3 aria-level={2} className="ui-heading mb-4 text-lg">{t('admin.consultationMetrics')}</h3>
        <div className="text-faint">{t('admin.noData')}</div>
      </div>
    );
  }

  // Select data based on period
  const chartData = data[period] || [];

  // Format doctor data for table
  const doctorData = Object.entries(data.byDoctor || {}).map(([doctor, count]) => ({
    doctor,
    count,
  }));

  return (
    <div className="ui-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 aria-level={2} className="ui-heading text-lg">{t('admin.consultationMetrics')}</h3>
        <div className="tnum text-3xl font-semibold text-ink">{data.total}</div>
      </div>

      {/* Trend Chart */}
      <div className="mb-6">
        <h4 className="mb-3 text-sm font-medium text-soft">{t('admin.consultationTrend')}</h4>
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
            <YAxis tick={{ fontSize: 12, fill: CHART_TICK }} />
            <Tooltip
              labelFormatter={(value) => new Date(String(value)).toLocaleDateString()}
              formatter={(value: TooltipValueType | undefined) => [value, t('admin.consultations')]}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="value"
              stroke={CHART_BRAND}
              strokeWidth={2}
              name={t('admin.consultations')}
              dot={{ fill: CHART_BRAND }}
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
                    {t('admin.consultations')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {doctorData.map(({ doctor, count }) => (
                  <tr key={doctor}>
                    <td className="px-3 py-2 text-sm text-ink">{doctor}</td>
                    <td className="tnum px-3 py-2 text-right text-sm font-medium text-ink">
                      {count}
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
