import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import NurseDashboardPage from './page';
import { useAuth } from '@/lib/auth';
import { I18nProvider } from '@/lib/i18n';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: React.ComponentProps<'a'>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/lib/auth', () => ({
  useAuth: vi.fn(),
  AuthGuard: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  RoleGuard: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const QUERY_DATA: Record<string, unknown> = {};
const QUEUE_UPDATED_AT = Date.parse('2024-01-01T00:10:00.000Z');

vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn(({ queryKey }: { queryKey: string[] }) => ({
    data: QUERY_DATA[queryKey[0]],
    dataUpdatedAt: QUEUE_UPDATED_AT,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  })),
  useMutation: vi.fn(() => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(async () => undefined),
    isPending: false,
    isSuccess: false,
    error: null,
  })),
  useQueryClient: vi.fn(() => ({ invalidateQueries: vi.fn() })),
}));

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const QUEUE_PATIENT = {
  queue_id: 'q1',
  patient_id: 'p1',
  session_id: 's1',
  patient_name: 'Asha Verma',
  patient_email: 'asha.verma@example.com',
  status: 'waiting',
  priority: 'urgent',
  chat_completed_at: '2024-01-01T00:05:00.000Z',
  emergency_detected: false,
};

const PATIENT_SUMMARY = {
  chiefComplaint: 'Chest pain since this morning',
  symptoms: ['chest pain', 'fatigue'],
  duration: '6 hours',
  severity: 'moderate',
  medicalHistory: ['hypertension'],
  currentMedications: [],
  allergies: ['penicillin'],
};

function renderPage() {
  return render(
    <I18nProvider>
      <NurseDashboardPage />
    </I18nProvider>,
  );
}

describe('NurseDashboardPage tabs accessibility wiring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.keys(QUERY_DATA).forEach((key) => delete QUERY_DATA[key]);
    QUERY_DATA['nurseQueue'] = { data: { patients: [QUEUE_PATIENT] } };
    (useAuth as unknown as Mock).mockReturnValue({
      user: { id: 'n1', name: 'Nina Rao', email: 'nina.rao@example.com', role: 'Nurse' },
      role: 'Nurse',
      isAuthenticated: true,
      token: 'tok',
      logout: vi.fn(),
      sessionExpiresAt: null,
    });
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = String(input);
      if (url.includes('/summary')) {
        return {
          ok: true,
          json: async () => ({ data: { summary: PATIENT_SUMMARY } }),
        } as Response;
      }
      if (url.includes('/vitals-history')) {
        return {
          ok: true,
          json: async () => ({ data: [] }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ data: {} }),
      } as Response;
    });
  });

  it('uses non-colliding prefixed tab/panel cross-references for outer and inner tabs', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Asha Verma/ }));
    expect(await screen.findByText('Chest pain since this morning')).toBeInTheDocument();

    const outerTab = screen.getByRole('tab', { name: 'Workflow' });
    const outerPanel = screen.getByRole('tabpanel', { name: 'Workflow' });
    expect(outerTab).toHaveAttribute('id', 'tab-outer-workflow');
    expect(outerTab).toHaveAttribute('aria-controls', 'panel-outer-workflow');
    expect(outerPanel).toHaveAttribute('id', 'panel-outer-workflow');
    expect(outerPanel).toHaveAttribute('aria-labelledby', 'tab-outer-workflow');

    const innerTab = screen.getByRole('tab', { name: 'Record vitals' });
    const innerPanel = screen.getByRole('tabpanel', { name: 'Record vitals' });
    expect(innerTab).toHaveAttribute('id', 'tab-inner-vitals');
    expect(innerTab).toHaveAttribute('aria-controls', 'panel-inner-vitals');
    expect(innerPanel).toHaveAttribute('id', 'panel-inner-vitals');
    expect(innerPanel).toHaveAttribute('aria-labelledby', 'tab-inner-vitals');
    expect(outerPanel).toContainElement(innerPanel);

    expect(document.getElementById('panel-outer-workflow')).toBe(outerPanel);
    expect(document.getElementById('panel-inner-vitals')).toBe(innerPanel);
    expect(outerTab.id).not.toBe(innerTab.id);
    expect(outerPanel.id).not.toBe(innerPanel.id);
  });

  it('toggles inner tabpanel visibility when the patient-workspace tab changes', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Asha Verma/ }));
    expect(await screen.findByText('Chest pain since this morning')).toBeInTheDocument();

    // Both inner panels are always mounted; the inactive one stays hidden.
    const vitalsPanel = document.getElementById('panel-inner-vitals');
    const historyPanelBefore = document.getElementById('panel-inner-history');
    expect(vitalsPanel).not.toBeNull();
    expect(historyPanelBefore).not.toBeNull();
    expect(vitalsPanel).not.toHaveAttribute('hidden');
    expect(historyPanelBefore).toHaveAttribute('hidden');

    fireEvent.click(screen.getByRole('tab', { name: 'Previous Vitals' }));

    const historyPanel = await screen.findByRole('tabpanel', { name: 'Previous Vitals' });
    expect(historyPanel).toHaveAttribute('id', 'panel-inner-history');
    expect(historyPanel).toHaveAttribute('aria-labelledby', 'tab-inner-history');
    expect(historyPanel).not.toHaveAttribute('hidden');
    expect(document.getElementById('panel-inner-vitals')).toHaveAttribute('hidden');
    expect(screen.getByRole('tab', { name: 'Previous Vitals' })).toHaveAttribute(
      'aria-controls',
      'panel-inner-history',
    );
    expect(await screen.findByText('No previous vitals recorded')).toBeInTheDocument();
  });
});
