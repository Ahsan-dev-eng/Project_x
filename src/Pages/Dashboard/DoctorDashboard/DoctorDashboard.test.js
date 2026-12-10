import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import DoctorDashboard from './DoctorDashboard';
import swal from '../../../services/notification';

const mockLogout = jest.fn();

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({
        user: { email: 'jane@example.com', displayName: 'Dr Jane Doe' },
        role: 'Doctor',
        logout: (...args) => mockLogout(...args),
    }),
}));

jest.mock('../../../services/notification', () => ({
    __esModule: true,
    default: { fire: jest.fn(), close: jest.fn() },
}));

/**
 * The four sections of the Doctor Dashboard are stubbed here, because THIS
 * test file is about the SHELL: the sidebar and the nested routes.
 *
 * Every section has its own test file, and the route test mounts the real
 * application, so the real pages are covered elsewhere. Stubbing them keeps
 * this test free of requests and free of asynchronous state updates.
 */
jest.mock('./DoctorDashboardHome', () => ({
    __esModule: true,
    default: () => <div>Doctor dashboard overview</div>,
}));
jest.mock('./DoctorProfile', () => ({
    __esModule: true,
    default: () => <div>Doctor professional profile</div>,
}));
jest.mock('./DoctorAvailability', () => ({
    __esModule: true,
    default: () => <div>Doctor availability</div>,
}));
jest.mock('./DoctorAppointments', () => ({
    __esModule: true,
    default: () => <div>Doctor appointments</div>,
}));
jest.mock('./DoctorAppointmentDetails', () => ({
    __esModule: true,
    default: () => <div>Doctor appointment details</div>,
}));
jest.mock('./DoctorPatients', () => ({
    __esModule: true,
    default: () => <div>Doctor patients</div>,
}));
jest.mock('./DoctorPatientRecords', () => ({
    __esModule: true,
    default: () => <div>Doctor patient records</div>,
}));

/** Reports the current location so a navigation can be asserted. */
const LocationProbe = () => {
    const location = useLocation();
    return <span data-testid="location">{location.pathname}</span>;
};

const renderDashboard = (initialPath = '/doctor/dashboard') =>
    render(
        <MemoryRouter initialEntries={[initialPath]}>
            <Routes>
                <Route path="/doctor/dashboard/*" element={<DoctorDashboard />} />
                {/* The catch-all keeps the "Go Back" destination from warning
                    about an unmatched route. */}
                <Route path="*" element={null} />
            </Routes>
            <LocationProbe />
        </MemoryRouter>
    );

const currentPath = () => screen.getByTestId('location').textContent;

beforeEach(() => {
    mockLogout.mockClear();
    swal.fire.mockClear();
    // A sign-out reports its outcome, so the shell can react to it.
    mockLogout.mockResolvedValue({ success: true });
});

describe('DoctorDashboard shell', () => {
    test('renders the doctor sidebar', () => {
        renderDashboard();

        expect(screen.getByRole('button', { name: 'Dashboard' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'My Profile' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Availability' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'My Appointments' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'My Patients' })).toBeInTheDocument();
    });

    test('shows the Doctor Dashboard as the dashboard title', () => {
        renderDashboard();

        expect(
            screen.getByRole('heading', { name: 'Doctor Dashboard', level: 6 })
        ).toBeInTheDocument();
    });

    test('never offers the Admin-only navigation entries to a doctor', () => {
        renderDashboard();

        ['Manage All Orders', 'Make Admin', 'Add Product', 'Manage Appointments', 'Manage Products', 'Manage Doctors'].forEach(
            (label) => {
                expect(screen.queryByRole('button', { name: label })).not.toBeInTheDocument();
            }
        );
    });

    test('never offers the User-only navigation entries to a doctor', () => {
        renderDashboard();

        ['My Orders', 'Make Payment', 'Review', 'My Health Records'].forEach((label) => {
            expect(screen.queryByRole('button', { name: label })).not.toBeInTheDocument();
        });
    });

    test('marks the active navigation entry', () => {
        renderDashboard('/doctor/dashboard/profile');

        expect(screen.getByRole('button', { name: 'My Profile' })).toHaveAttribute(
            'aria-current',
            'page'
        );
        expect(screen.getByRole('button', { name: 'Dashboard' })).not.toHaveAttribute(
            'aria-current',
            'page'
        );
    });

    test('marks the dashboard entry as active on the landing page', () => {
        renderDashboard('/doctor/dashboard');

        expect(screen.getByRole('button', { name: 'Dashboard' })).toHaveAttribute(
            'aria-current',
            'page'
        );
    });
});


describe('DoctorDashboard navigation', () => {
    test('navigates to the profile section', () => {
        renderDashboard();

        fireEvent.click(screen.getByRole('button', { name: 'My Profile' }));

        expect(currentPath()).toBe('/doctor/dashboard/profile');
    });

    test('navigates to the appointments section', () => {
        renderDashboard();

        fireEvent.click(screen.getByRole('button', { name: 'My Appointments' }));

        expect(currentPath()).toBe('/doctor/dashboard/appointments');
    });

    test('navigates to the availability section', () => {
        renderDashboard();

        fireEvent.click(screen.getByRole('button', { name: 'Availability' }));

        expect(currentPath()).toBe('/doctor/dashboard/availability');
    });

    test('navigates to the patients section', () => {
        renderDashboard();

        fireEvent.click(screen.getByRole('button', { name: 'My Patients' }));

        expect(currentPath()).toBe('/doctor/dashboard/patients');
    });

    test('returns to the dashboard landing page', () => {
        renderDashboard('/doctor/dashboard/profile');

        fireEvent.click(screen.getByRole('button', { name: 'Dashboard' }));

        expect(currentPath()).toBe('/doctor/dashboard');
    });

    test('goes back to the site', () => {
        renderDashboard();

        fireEvent.click(screen.getByRole('button', { name: 'Go Back' }));

        expect(currentPath()).toBe('/');
    });

    test('logs the doctor out and returns to the login page', async () => {
        renderDashboard();

        fireEvent.click(screen.getByRole('button', { name: 'Log Out' }));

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

        fireEvent.click(screen.getByRole('button', { name: 'Log Out' }));

        await waitFor(() => expect(swal.fire).toHaveBeenCalled());

        expect(currentPath()).toBe('/doctor/dashboard');
        expect(swal.fire).toHaveBeenCalledWith(
            expect.objectContaining({
                icon: 'error',
                title: 'Logout failed',
                text: 'Logout failed. Please try again.',
            })
        );
    });
});

describe('DoctorDashboard nested routes', () => {
    test('renders the overview on the landing page', () => {
        renderDashboard('/doctor/dashboard');

        expect(screen.getByText('Doctor dashboard overview')).toBeInTheDocument();
    });

    test('renders the profile section', () => {
        renderDashboard('/doctor/dashboard/profile');

        expect(screen.getByText('Doctor professional profile')).toBeInTheDocument();
    });

    test('renders the appointments section', () => {
        renderDashboard('/doctor/dashboard/appointments');

        expect(screen.getByText('Doctor appointments')).toBeInTheDocument();
    });

    test('renders the availability section', () => {
        renderDashboard('/doctor/dashboard/availability');

        expect(screen.getByText('Doctor availability')).toBeInTheDocument();
    });

    test('renders the patients section', () => {
        renderDashboard('/doctor/dashboard/patients');

        expect(screen.getByText('Doctor patients')).toBeInTheDocument();
    });

    test('renders the appointment details section', () => {
        renderDashboard('/doctor/dashboard/appointments/appointment-1');

        expect(screen.getByText('Doctor appointment details')).toBeInTheDocument();
    });

    test('renders the patient records section', () => {
        renderDashboard('/doctor/dashboard/patients/patient-1/records');

        expect(screen.getByText('Doctor patient records')).toBeInTheDocument();
    });
});
