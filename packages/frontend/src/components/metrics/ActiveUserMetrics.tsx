import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useI18n } from '@/lib/i18n';

// SVG chart internals can't resolve Tailwind classes — these literals mirror
// the token palette in globals.css (primary/accent/warning/danger) plus a
// muted neutral for extra series.
const PIE_COLORS = ['#0E61FE', '#0D9488', '#D97706', '#DC2626', '#64748B'];

interface ActiveUserData {
  byRole: Record<string, number>;
  totalRegistered: Record<string, number>;
  growthTrend: Array<{ date: string; value: number }>;
  avgSessionDuration: Record<string, number>;
}

interface ActiveUserMetricsProps {
  data?: ActiveUserData;
}

export default function ActiveUserMetrics({ data }: ActiveUserMetricsProps) {
  const { t } = useI18n();
  if (!data) {
    return (
      <div className="ui-surface p-5">
        <h3 aria-level={2} className="ui-heading mb-4 text-lg">{t('admin.activeUserMetrics')}</h3>
        <div className="text-faint">{t('admin.noData')}</div>
      </div>
    );
  }

  // Prepare data for pie chart
  const pieData = Object.entries(data.byRole || {}).map(([role, count]) => ({
    name: role,
    value: count,
  }));

  const totalActive = pieData.reduce((sum, item) => sum + item.value, 0);

  // Prepare registered users data
  const registeredData = Object.entries(data.totalRegistered || {}).map(([role, count]) => ({
    role,
    count,
  }));

  // Prepare session duration data
  const sessionData = Object.entries(data.avgSessionDuration || {}).map(([role, duration]) => ({
    role,
    duration: Math.round(duration / 60), // Convert to minutes
  }));

  return (
    <div className="ui-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 aria-level={2} className="ui-heading text-lg">{t('admin.activeUsers')}</h3>
        <div className="tnum text-3xl font-semibold text-ink">{totalActive}</div>
      </div>

      {/* Pie Chart */}
      {pieData.length > 0 && (
        <div className="mb-6">
          <h4 className="mb-3 text-sm font-medium text-soft">{t('admin.activeByRole')}</h4>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }: { name?: string; percent?: number }) => `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Registered Users */}
      {registeredData.length > 0 && (
        <div className="mb-4">
          <h4 className="mb-3 text-sm font-medium text-soft">{t('admin.totalRegistered')}</h4>
          <div className="grid grid-cols-2 gap-3">
            {registeredData.map(({ role, count }) => (
              <div key={role} className="rounded-md bg-surface-sunken p-3">
                <div className="text-xs text-faint">{role}</div>
                <div className="tnum text-lg font-semibold text-ink">{count}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Average Session Duration */}
      {sessionData.length > 0 && (
        <div>
          <h4 className="mb-3 text-sm font-medium text-soft">{t('admin.avgSession')}</h4>
          <div className="space-y-2">
            {sessionData.map(({ role, duration }) => (
              <div key={role} className="flex items-center justify-between">
                <span className="text-sm text-soft">{role}</span>
                <span className="tnum text-sm font-medium text-ink">{t('admin.minutes', { count: duration })}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
