import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import Dashboard from './Dashboard';
import swal from '../../../services/notification';

const mockLogout = jest.fn();
const mockAuthState = {
    user: { email: 'jane@example.com' },
    admin: false,
    role: 'User',
    doctorVerificationStatus: null,
    doctorVerificationLoading: false,
    doctorVerificationError: '',
    refreshDoctorVerification: jest.fn(),
    profileLoaded: true,
    profileError: '',
    profileLoading: false,
    retryProfile: jest.fn(),
    isLoading: false,
    logout: (...args) => mockLogout(...args),
};

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => mockAuthState,
}));

jest.mock('../../../services/notification', () => ({
    __esModule: true,
    default: { fire: jest.fn(), close: jest.fn() },
}));

/**
 * The dashboard sections are stubbed here, because THIS test file is about
 * the SHELL: the sidebar and the logout entry point.
 *
 * Every section has its own test file, and the route test mounts the real
 * application, so the real pages are covered elsewhere. Stubbing them keeps
 * this test free of requests and free of asynchronous state updates.
 */
jest.mock('../DashboardHome/DashboardHome', () => ({
    __esModule: true,
    default: () => <div>Dashboard overview</div>,
}));
jest.mock('../../../components/dashboard/OrderSummary', () => ({
    __esModule: true,
    default: () => <div data-testid="dashboard-order-summary">Order summary</div>,
}));
jest.mock('../../../components/dashboard/AppointmentSummary', () => ({
    __esModule: true,
    default: () => <div data-testid="dashboard-appointment-summary">Appointment summary</div>,
}));
jest.mock('../../../components/dashboard/HealthRecordsSummary', () => ({
    __esModule: true,
    default: () => <div data-testid="dashboard-health-records-summary">Health records summary</div>,
}));
jest.mock('../MyOrders/MyOrders', () => ({
    __esModule: true,
    default: () => <div>My orders</div>,
}));
jest.mock('../MakePayment/MakePayment', () => ({
    __esModule: true,
    default: () => <div>Make payment</div>,
}));
jest.mock('../Review/Review', () => ({
    __esModule: true,
    default: () => <div>Review</div>,
}));
jest.mock('../MyAppointment/MyAppointment', () => ({
    __esModule: true,
    default: () => <div>My appointments</div>,
}));
jest.mock('../AdminPanel/ManageOrders/ManageOrders', () => ({
    __esModule: true,
    default: () => <div>Manage orders</div>,
}));
jest.mock('../AdminPanel/MakeAdmin/MakeAdmin', () => ({
    __esModule: true,
    default: () => <div>Make admin</div>,
}));
jest.mock('../AdminPanel/AddProducts/AddProducts', () => ({
    __esModule: true,
    default: () => <div>Add products</div>,
}));
jest.mock('../AdminPanel/ManageProducts/ManageProducts', () => ({
    __esModule: true,
    default: () => <div>Manage products</div>,
}));
jest.mock('../AdminPanel/ManageAppointments/ManageAppointments', () => ({
    __esModule: true,
    default: () => <div>Manage appointments</div>,
}));
jest.mock('../AdminPanel/ManageDoctors/ManageDoctors', () => ({
    __esModule: true,
    default: () => <div>Manage doctors</div>,
}));
jest.mock('../AdminPanel/ManageDoctors/ManageDoctorDetails', () => ({
    __esModule: true,
    default: () => <div>Manage doctor details</div>,
}));
jest.mock('../../Shared/Footer/MarketplaceFooter', () => ({
    __esModule: true,
    default: () => <div>Footer</div>,
}));

/** Reports the current location so a navigation can be asserted. */
const LocationProbe = () => {
    const location = useLocation();
    return <span data-testid="location">{location.pathname}</span>;
};

const renderDashboard = (initialPath = '/dashboard') =>
    render(
        <MemoryRouter initialEntries={[initialPath]}>
            <Routes>
                <Route path="/dashboard/*" element={<Dashboard />} />
                {/* The catch-all keeps an unmatched route from warning. */}
                <Route path="*" element={null} />
            </Routes>
            <LocationProbe />
        </MemoryRouter>
    );

const currentPath = () => screen.getByTestId('location').textContent;

beforeEach(() => {
    mockAuthState.admin = false;
    mockAuthState.role = 'User';
    mockAuthState.doctorVerificationStatus = null;
    mockAuthState.doctorVerificationLoading = false;
    mockAuthState.doctorVerificationError = '';
    mockAuthState.refreshDoctorVerification.mockClear();
    mockAuthState.profileLoaded = true;
    mockAuthState.profileError = '';
    mockAuthState.profileLoading = false;
    mockAuthState.retryProfile.mockClear();
    mockLogout.mockClear();
    swal.fire.mockClear();
});

describe('Dashboard navigation', () => {
    test('shows the approved patient destinations without admin entries', () => {
        renderDashboard();

        [
            'Overview',
            'Medicines',
            'Cart',
            'My Orders',
            'My Appointments',
            'Health Records',
        ].forEach((label) => {
            expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
        });
        expect(screen.queryByRole('button', { name: 'Manage Orders' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Make Admin' })).not.toBeInTheDocument();
    });

    test('sends an approved Doctor account to the Doctor Dashboard', async () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationStatus = 'approved';
        renderDashboard();

        // An approved doctor belongs in the doctor area, so the patient
        // dashboard is never rendered for it.
        await waitFor(() => expect(currentPath()).toBe('/doctor/dashboard'));
        expect(screen.queryByRole('button', { name: 'Medicines' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Cart' })).not.toBeInTheDocument();
    });

    test('refuses an unapproved Doctor instead of showing the patient dashboard', () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationStatus = 'pending';
        renderDashboard();

        expect(screen.getByText(/your doctor application is not approved yet/i)).toBeInTheDocument();
        expect(screen.getByText(/current status: pending/i)).toBeInTheDocument();
        // The patient dashboard is NEVER shown to a doctor account.
        expect(screen.queryByRole('button', { name: 'Overview' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Cart' })).not.toBeInTheDocument();
        expect(currentPath()).toBe('/dashboard');
    });

    test('refuses an unknown role instead of falling back to the patient dashboard', () => {
        mockAuthState.role = 'Pharmacist';
        renderDashboard();

        expect(screen.getByText(/not available for your account/i)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Overview' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Cart' })).not.toBeInTheDocument();
    });

    test('shows the approved admin destinations without patient shopping entries', () => {
        mockAuthState.admin = true;
        mockAuthState.role = 'Admin';
        renderDashboard('/dashboard/manageorders');

        [
            'Admin Overview',
            'Manage Orders',
            'Manage Products',
            'Add Products',
            'Inventory',
        ].forEach((label) => {
            expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
        });
        expect(screen.queryByRole('button', { name: 'Medicines' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Cart' })).not.toBeInTheDocument();
    });
});

describe('Dashboard landing page', () => {
    test('gives the patient the summary of the orders, appointments and records', () => {
        renderDashboard();

        expect(screen.getByTestId('dashboard-order-summary')).toBeInTheDocument();
        expect(screen.getByTestId('dashboard-appointment-summary')).toBeInTheDocument();
        expect(screen.getByTestId('dashboard-health-records-summary')).toBeInTheDocument();
        // The admin overview page is not part of the patient dashboard.
        expect(screen.queryByText('Dashboard overview')).not.toBeInTheDocument();
    });

    test('keeps the existing admin overview for an administrator', () => {
        mockAuthState.admin = true;
        mockAuthState.role = 'Admin';
        renderDashboard();

        expect(screen.getByText('Dashboard overview')).toBeInTheDocument();
        expect(screen.queryByTestId('dashboard-order-summary')).not.toBeInTheDocument();
        expect(screen.queryByTestId('dashboard-appointment-summary')).not.toBeInTheDocument();
        expect(screen.queryByTestId('dashboard-health-records-summary')).not.toBeInTheDocument();
    });
});

describe('Dashboard role resolution', () => {
    test('shows a retryable error when the profile request failed', () => {
        mockAuthState.profileError = 'Your profile could not be loaded. Please try again.';
        renderDashboard();

        expect(screen.getByText(/your account could not be verified/i)).toBeInTheDocument();
        expect(screen.getByText(/your profile could not be loaded/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        // The patient dashboard is never rendered with an unknown role.
        expect(screen.queryByRole('button', { name: 'Cart' })).not.toBeInTheDocument();
    });

    test('shows a finite unavailable state when the profile never resolved', () => {
        // The lookup finished without an error but never produced a profile.
        mockAuthState.profileLoaded = false;
        mockAuthState.profileLoading = false;
        renderDashboard();

        expect(screen.getByText(/your profile is unavailable/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        // The state is FINITE: no spinner is left on the screen for ever.
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Cart' })).not.toBeInTheDocument();
    });

    test('shows a retryable error when the doctor verification request failed', () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationError = 'We could not confirm your doctor verification status.';
        renderDashboard();

        expect(screen.getByText(/doctor verification could not be confirmed/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        // A failed request is NOT treated as an unapproved application.
        expect(screen.queryByText(/not approved yet/i)).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Cart' })).not.toBeInTheDocument();
    });

    test('shows an unavailable state for an unrecognised doctor verification status', () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationStatus = 'archived';
        renderDashboard();

        expect(screen.getByText(/doctor verification status is unavailable/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        // An unknown status is NOT reported as a confirmed no-application.
        expect(screen.queryByText(/no doctor application was found/i)).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Cart' })).not.toBeInTheDocument();
    });
});

describe('Dashboard logout', () => {
    test('signs the user out and returns to the login page', async () => {
        mockLogout.mockResolvedValue({ success: true });

        renderDashboard();

        fireEvent.click(screen.getByRole('button', { name: 'Logout' }));

        await waitFor(() => expect(currentPath()).toBe('/login'));
        expect(mockLogout).toHaveBeenCalledTimes(1);
        expect(swal.fire).not.toHaveBeenCalled();
    });

    test('a failed sign-out stays on the dashboard and is reported', async () => {
        mockLogout.mockResolvedValue({
            success: false,
            error: 'Logout failed. Please try again.',
        });

        renderDashboard();

        fireEvent.click(screen.getByRole('button', { name: 'Logout' }));

        await waitFor(() => expect(swal.fire).toHaveBeenCalled());

        expect(currentPath()).toBe('/dashboard');
        expect(swal.fire).toHaveBeenCalledWith(
            expect.objectContaining({
                icon: 'error',
                title: 'Logout failed',
                text: 'Logout failed. Please try again.',
            })
        );
    });
});
