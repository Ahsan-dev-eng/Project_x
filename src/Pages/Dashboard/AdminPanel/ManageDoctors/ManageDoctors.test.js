import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ManageDoctors from './ManageDoctors';
import AdminRoute from '../../../Shared/AdminRoute/AdminRoute';
import { getAdminDoctorApplications } from '../../../../services/doctorApplicationsService';

const mockNavigate = jest.fn();

// The router is mocked so the AdminRoute can be exercised on its own, the
// same way the shared PrivateRoute is tested.
jest.mock('react-router-dom', () => ({
    __esModule: true,
    Navigate: ({ to, state }) => {
        mockNavigate(to, state);
        return null;
    },
    useLocation: () => ({
        pathname: '/dashboard/managedoctors',
        search: '',
        hash: '',
        state: undefined,
    }),
    useNavigate: () => mockNavigate,
}));

const mockUseAuth = jest.fn();

jest.mock('../../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: (...args) => mockUseAuth(...args),
}));

jest.mock('../../../../services/doctorApplicationsService', () => ({
    __esModule: true,
    getAdminDoctorApplications: jest.fn(),
    describeDoctorApplicationError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    DOCTOR_APPLICATION_STATUSES: [
        'pending',
        'under-review',
        'requires-changes',
        'approved',
        'rejected',
        'suspended',
    ],
    applicationStatusLabel: (status) =>
        ({
            pending: 'Pending review',
            'under-review': 'Under review',
            'requires-changes': 'Changes requested',
            approved: 'Approved',
            rejected: 'Rejected',
            suspended: 'Suspended',
        }[status] || 'Unknown status'),
    applicationStatusTone: (status) =>
        ({
            pending: 'warning',
            'under-review': 'info',
            'requires-changes': 'warning',
            approved: 'success',
            rejected: 'error',
            suspended: 'error',
        }[status] || 'default'),
}));

const application = (overrides = {}) => ({
    _id: 'doctor-1',
    name: 'Dr Jane Doe',
    specializations: 'Cardiology',
    userId: 'user-1',
    accountEmail: 'jane@example.com',
    accountRole: 'User',
    verificationStatus: 'pending',
    verifiedAt: null,
    isSelfRegistration: true,
    applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
    verificationNote: '',
    licenseNumber: 'BMDC-1234',
    credentialCount: 2,
    ...overrides,
});

const applications = [
    application(),
    application({
        _id: 'doctor-2',
        name: 'Dr Alan Turing',
        specializations: 'Neurology',
        accountEmail: 'alan@example.com',
        verificationStatus: 'approved',
        isSelfRegistration: false,
        applicationSubmittedAt: null,
        licenseNumber: 'BMDC-5678',
        credentialCount: 0,
    }),
    application({
        _id: 'doctor-3',
        name: 'Dr Grace Hopper',
        specializations: 'Paediatrics',
        accountEmail: 'grace@example.com',
        verificationStatus: 'requires-changes',
        licenseNumber: null,
        credentialCount: 1,
    }),
];

const renderPage = () => render(<ManageDoctors />);

const table = () => screen.getByRole('table', { name: /doctor applications table/i });
const rows = () => within(table()).getAllByRole('row').slice(1);

beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockClear();
    // CRA enables `resetMocks`, so the implementation is restored per test.
    mockUseAuth.mockReturnValue({
        admin: true,
        user: { email: 'admin@example.com' },
        isLoading: false,
    });
});

describe('ManageDoctors rendering', () => {
    test('shows a loading state and then renders the applications', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();

        expect(
            await screen.findByRole('table', { name: /doctor applications table/i })
        ).toBeInTheDocument();
        expect(getAdminDoctorApplications).toHaveBeenCalledTimes(1);
    });

    test('renders the summary information of every application', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();

        await screen.findByRole('table', { name: /doctor applications table/i });

        const [janeRow, alanRow] = rows();

        expect(within(janeRow).getByText('Dr Jane Doe')).toBeInTheDocument();
        expect(within(janeRow).getByText('jane@example.com')).toBeInTheDocument();
        expect(within(janeRow).getByText('Cardiology')).toBeInTheDocument();
        expect(within(janeRow).getByText('BMDC-1234')).toBeInTheDocument();
        expect(within(janeRow).getByText('3 Dec 2026')).toBeInTheDocument();

        expect(within(alanRow).getByText('Dr Alan Turing')).toBeInTheDocument();
        expect(within(alanRow).getByText('alan@example.com')).toBeInTheDocument();
        expect(within(alanRow).getByText('Neurology')).toBeInTheDocument();
        expect(within(alanRow).getByText('BMDC-5678')).toBeInTheDocument();
        // A catalogue profile without an application date shows a dash.
        expect(within(alanRow).getByText('—')).toBeInTheDocument();
    });

    test('shows the credential document count of every application', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();

        await screen.findByRole('table', { name: /doctor applications table/i });

        const [, alanRow, graceRow] = rows();
        expect(within(alanRow).getByText('0')).toBeInTheDocument();
        expect(within(graceRow).getByText('1')).toBeInTheDocument();
    });

    test('marks a self-registered application and leaves a catalogue profile unmarked', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();

        await screen.findByRole('table', { name: /doctor applications table/i });

        expect(screen.getAllByText('Self-registered')).toHaveLength(2);
    });

    test('shows the total and the visible result count', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();

        await screen.findByRole('table', { name: /doctor applications table/i });

        expect(screen.getByText(/showing 3 of 3 doctors/i)).toBeInTheDocument();
        expect(screen.getByText(/manage doctors \(3\)/i)).toBeInTheDocument();
    });

    test('does not expose the internal user id', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();

        await screen.findByRole('table', { name: /doctor applications table/i });

        expect(screen.queryByText('user-1')).not.toBeInTheDocument();
    });
});

describe('ManageDoctors status labels', () => {
    test.each([
        ['pending', 'Pending review'],
        ['under-review', 'Under review'],
        ['requires-changes', 'Changes requested'],
        ['approved', 'Approved'],
        ['rejected', 'Rejected'],
        ['suspended', 'Suspended'],
    ])('renders the %s status label', async (verificationStatus, label) => {
        getAdminDoctorApplications.mockResolvedValue([
            application({ verificationStatus }),
        ]);

        renderPage();

        expect(await screen.findByText(label)).toBeInTheDocument();
    });
});

describe('ManageDoctors filtering and search', () => {
    test('filters the applications by status', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        fireEvent.mouseDown(screen.getByLabelText(/status/i));
        fireEvent.click(await screen.findByRole('option', { name: 'Approved' }));

        await waitFor(() => expect(rows()).toHaveLength(1));
        expect(screen.getByText('Dr Alan Turing')).toBeInTheDocument();
        expect(screen.queryByText('Dr Jane Doe')).not.toBeInTheDocument();
        expect(screen.getByText(/showing 1 of 3 doctors/i)).toBeInTheDocument();
    });

    test('offers every supported status in the filter', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        fireEvent.mouseDown(screen.getByLabelText(/status/i));

        expect(await screen.findByRole('option', { name: 'All' })).toBeInTheDocument();
        [
            'Pending review',
            'Under review',
            'Changes requested',
            'Approved',
            'Rejected',
            'Suspended',
        ].forEach((label) => {
            expect(screen.getByRole('option', { name: label })).toBeInTheDocument();
        });
    });

    test('searches by applicant name', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        fireEvent.change(screen.getByLabelText(/search doctors/i), {
            target: { value: 'grace' },
        });

        await waitFor(() => expect(rows()).toHaveLength(1));
        expect(screen.getByText('Dr Grace Hopper')).toBeInTheDocument();
    });

    test('searches by account email', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        fireEvent.change(screen.getByLabelText(/search doctors/i), {
            target: { value: 'alan@example.com' },
        });

        await waitFor(() => expect(rows()).toHaveLength(1));
        expect(screen.getByText('Dr Alan Turing')).toBeInTheDocument();
    });

    test('searches by licence number', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        fireEvent.change(screen.getByLabelText(/search doctors/i), {
            target: { value: 'BMDC-5678' },
        });

        await waitFor(() => expect(rows()).toHaveLength(1));
        expect(screen.getByText('Dr Alan Turing')).toBeInTheDocument();
    });

    test('searches by specialization', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        fireEvent.change(screen.getByLabelText(/search doctors/i), {
            target: { value: 'paediatrics' },
        });

        await waitFor(() => expect(rows()).toHaveLength(1));
        expect(screen.getByText('Dr Grace Hopper')).toBeInTheDocument();
    });

    test('shows a message when no application matches the filters', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        fireEvent.change(screen.getByLabelText(/search doctors/i), {
            target: { value: 'nobody-matches-this' },
        });

        expect(
            await screen.findByText(/no doctor applications match your filters/i)
        ).toBeInTheDocument();
    });

    test('clears the search with the clear button', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        fireEvent.change(screen.getByLabelText(/search doctors/i), {
            target: { value: 'grace' },
        });
        await waitFor(() => expect(rows()).toHaveLength(1));

        fireEvent.click(screen.getByRole('button', { name: /clear search/i }));

        await waitFor(() => expect(rows()).toHaveLength(3));
    });
});

describe('ManageDoctors states', () => {
    test('shows an empty state when there are no applications', async () => {
        getAdminDoctorApplications.mockResolvedValue([]);

        renderPage();

        expect(await screen.findByText(/no doctor applications found/i)).toBeInTheDocument();
        expect(screen.queryByRole('table', { name: /doctor applications table/i })).not.toBeInTheDocument();
    });

    test('shows an error state when the request fails', async () => {
        getAdminDoctorApplications.mockRejectedValue({
            response: { status: 500, data: { error: 'Error listing doctor accounts' } },
        });

        renderPage();

        expect(await screen.findByText('Error listing doctor accounts')).toBeInTheDocument();
    });

    test('reloads the applications when the refresh button is used', async () => {
        getAdminDoctorApplications
            .mockResolvedValueOnce(applications)
            .mockResolvedValueOnce([application({ name: 'Dr New Arrival' })]);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        fireEvent.click(screen.getByRole('button', { name: /^refresh$/i }));

        expect(await screen.findByText('Dr New Arrival')).toBeInTheDocument();
        expect(getAdminDoctorApplications).toHaveBeenCalledTimes(2);
    });
});

describe('ManageDoctors read-only scope', () => {
    test('exposes no review or credential-download actions', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        expect(screen.queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /reject/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /request changes/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /suspend/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /download/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /view/i })).not.toBeInTheDocument();
    });
});

describe('ManageDoctors details navigation', () => {
    test('offers a Details action for every application', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        const detailsButtons = screen.getAllByRole('button', { name: /view details for/i });
        expect(detailsButtons).toHaveLength(3);
        expect(detailsButtons[0]).toHaveAccessibleName('View details for Dr Jane Doe');
    });

    test('navigates to the detail route of the chosen application', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        renderPage();
        await screen.findByRole('table', { name: /doctor applications table/i });

        fireEvent.click(screen.getByRole('button', { name: 'View details for Dr Alan Turing' }));

        expect(mockNavigate).toHaveBeenCalledWith(
            '/dashboard/managedoctors/doctor-2',
            expect.objectContaining({ state: expect.any(Object) })
        );
    });
});

describe('ManageDoctors access control', () => {
    test('does not request the applications for a non-admin account', async () => {
        mockUseAuth.mockReturnValue({
            admin: false,
            user: { email: 'user@example.com' },
            isLoading: false,
        });

        renderPage();

        await waitFor(() => expect(getAdminDoctorApplications).not.toHaveBeenCalled());
        expect(
            screen.queryByRole('table', { name: /doctor applications table/i })
        ).not.toBeInTheDocument();
    });
});

describe('ManageDoctors admin route protection', () => {
    test('is guarded by the shared AdminRoute, which rejects a non-admin', async () => {
        mockUseAuth.mockReturnValue({
            admin: false,
            user: { email: 'user@example.com' },
            isLoading: false,
        });

        render(
            <AdminRoute>
                <ManageDoctors />
            </AdminRoute>
        );

        // The AdminRoute redirects a non-admin away, so the page never renders.
        expect(mockNavigate).toHaveBeenCalledWith('/', expect.anything());
        expect(getAdminDoctorApplications).not.toHaveBeenCalled();
        expect(
            screen.queryByRole('table', { name: /doctor applications table/i })
        ).not.toBeInTheDocument();
    });

    test('renders the page for an admin account through the shared AdminRoute', async () => {
        getAdminDoctorApplications.mockResolvedValue(applications);

        render(
            <AdminRoute>
                <ManageDoctors />
            </AdminRoute>
        );

        expect(
            await screen.findByRole('table', { name: /doctor applications table/i })
        ).toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
    });
});
