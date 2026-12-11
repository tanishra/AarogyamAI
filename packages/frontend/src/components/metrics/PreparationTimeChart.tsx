import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { TooltipValueType } from 'recharts';
import { useI18n } from '@/lib/i18n';

// SVG chart internals can't resolve Tailwind classes — these literals mirror
// the token values in globals.css (--accent, --line, --text-faint).
const CHART_ACCENT = '#0D9488';
const CHART_GRID = '#E2E8F0';
const CHART_TICK = '#94A3B8';

interface PreparationTimeData {
  average: number;
  distribution: Array<{ range: string; count: number }>;
  trend: Array<{ date: string; value: number }>;
  byDoctor: Record<string, number>;
}

interface PreparationTimeChartProps {
  data?: PreparationTimeData;
  period: 'daily' | 'weekly' | 'monthly';
}

export default function PreparationTimeChart({ data, period }: PreparationTimeChartProps) {
  const { t } = useI18n();
  if (!data) {
    return (
      <div className="ui-surface p-5">
        <h3 aria-level={2} className="ui-heading mb-4 text-lg">{t('admin.prepTime')}</h3>
        <div className="text-faint">{t('admin.noData')}</div>
      </div>
    );
  }

  // Format doctor data for table
  const doctorData = Object.entries(data.byDoctor || {}).map(([doctor, time]) => ({
    doctor,
    time: Math.round(time / 60), // Convert to minutes
  }));

  // Format average time
  const avgMinutes = Math.round(data.average / 60);

  return (
    <div className="ui-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 aria-level={2} className="ui-heading text-lg">{t('admin.prepTime')}</h3>
        <div className="tnum text-3xl font-semibold text-ink">{t('admin.minutes', { count: avgMinutes })}</div>
      </div>

      {/* Distribution Histogram */}
      {data.distribution && data.distribution.length > 0 && (
        <div className="mb-6">
          <h4 className="mb-3 text-sm font-medium text-soft">{t('admin.timeDistribution')}</h4>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={data.distribution}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
              <XAxis
                dataKey="range"
                tick={{ fontSize: 12, fill: CHART_TICK }}
              />
              <YAxis tick={{ fontSize: 12, fill: CHART_TICK }} />
              <Tooltip
                formatter={(value: TooltipValueType | undefined) => [value, t('admin.consultations')]}
              />
              <Legend />
              <Bar
                dataKey="count"
                fill={CHART_ACCENT}
                name={t('admin.consultations')}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Trend Chart */}
      {data.trend && data.trend.length > 0 && (
        <div className="mb-6">
          <h4 className="mb-3 text-sm font-medium text-soft">{t('admin.trendOverTime')}</h4>
          <ResponsiveContainer width="100%" height={150}>
            <LineChart data={data.trend}>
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
                tickFormatter={(value) => `${Math.round(value / 60)}m`}
              />
              <Tooltip
                labelFormatter={(value) => new Date(String(value)).toLocaleDateString()}
                formatter={(value: TooltipValueType | undefined) => [`${Math.round(Number(value) / 60)} min`, t('admin.avgTime')]}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke={CHART_ACCENT}
                strokeWidth={2}
                name={t('admin.avgPrepTime')}
                dot={{ fill: CHART_ACCENT }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Doctor Segmentation */}
      {doctorData.length > 0 && (
        <div>
          <h4 className="mb-3 text-sm font-medium text-soft">{t('admin.byDoctor')}</h4>
          <div className="space-y-2">
            {doctorData.map(({ doctor, time }) => (
              <div key={doctor} className="flex items-center justify-between">
                <span className="text-sm text-soft">{doctor}</span>
                <span className="tnum text-sm font-medium text-ink">{t('admin.minutes', { count: time })}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
