import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { TooltipValueType } from 'recharts';
import { TriangleAlert } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

// SVG chart internals can't resolve Tailwind classes — these literals mirror
// the token values in globals.css.
const CHART_WARNING = '#D97706';
const CHART_GRID = '#E2E8F0';
const CHART_TICK = '#94A3B8';

interface QuestionnaireCompletionData {
  rate: number;
  avgCompletionTime: number;
  abandonmentBySection: Record<string, number>;
  warningThreshold: boolean;
}

interface QuestionnaireCompletionChartProps {
  data?: QuestionnaireCompletionData;
}

export default function QuestionnaireCompletionChart({ data }: QuestionnaireCompletionChartProps) {
  const { t } = useI18n();
  if (!data) {
    return (
      <div className="ui-surface p-5">
        <h3 aria-level={2} className="ui-heading mb-4 text-lg">{t('admin.questionnaireCompletion')}</h3>
        <div className="text-faint">{t('admin.noData')}</div>
      </div>
    );
  }

  // Prepare abandonment data for chart
  const abandonmentData = Object.entries(data.abandonmentBySection || {}).map(([section, rate]) => ({
    section,
    rate,
  }));

  // Format average completion time
  const avgMinutes = Math.round(data.avgCompletionTime / 60);

  // Determine color based on threshold
  const rateColor = data.warningThreshold ? 'text-danger' : 'text-success';

  return (
    <div className="ui-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 aria-level={2} className="ui-heading text-lg">{t('admin.questionnaireCompletion')}</h3>
        <div className={`tnum text-3xl font-semibold ${rateColor}`}>
          {data.rate.toFixed(1)}%
        </div>
      </div>

      {/* Warning Indicator */}
      {data.warningThreshold && (
        <div role="alert" className="mb-4 rounded-lg border border-danger/40 bg-danger-soft p-3">
          <div className="flex items-center gap-2">
            <TriangleAlert aria-hidden className="h-5 w-5 shrink-0 text-danger" />
            <span className="text-sm font-medium text-danger">
              {t('admin.completionWarn')}
            </span>
          </div>
        </div>
      )}

      {/* Completion Progress Bar */}
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-medium text-soft">{t('admin.completionRate')}</span>
          <span className="tnum text-sm font-medium text-ink">{data.rate.toFixed(1)}%</span>
        </div>
        <div className="h-4 w-full rounded-full bg-line">
          <div
            className={`h-4 rounded-full transition-all ${
              data.warningThreshold ? 'bg-danger' : 'bg-success'
            }`}
            style={{ width: `${data.rate}%` }}
          />
        </div>
      </div>

      {/* Average Completion Time */}
      <div className="mb-6 rounded-lg bg-surface-sunken p-4">
        <div className="text-sm text-soft">{t('admin.avgCompletionTime')}</div>
        <div className="tnum mt-1 text-2xl font-semibold text-ink">{t('admin.minutesLong', { count: avgMinutes })}</div>
      </div>

      {/* Abandonment by Section */}
      {abandonmentData.length > 0 && (
        <div>
          <h4 className="mb-3 text-sm font-medium text-soft">{t('admin.abandonBySection')}</h4>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={abandonmentData}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
              <XAxis
                dataKey="section"
                tick={{ fontSize: 12, fill: CHART_TICK }}
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis
                tick={{ fontSize: 12, fill: CHART_TICK }}
                tickFormatter={(value) => `${value}%`}
              />
              <Tooltip
                formatter={(value: TooltipValueType | undefined) => [`${Number(value).toFixed(1)}%`, t('admin.abandonmentRate')]}
              />
              <Legend />
              <Bar
                dataKey="rate"
                fill={CHART_WARNING}
                name={t('admin.abandonmentRate')}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
