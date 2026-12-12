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
jest.mock('../../Shared/Footer/Footer', () => ({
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

    test('shows doctor destinations without patient shopping entries for a doctor account', () => {
        mockAuthState.role = 'Doctor';
        renderDashboard();

        [
            'Doctor Overview',
            'My Appointments',
            'My Patients',
            'Availability',
        ].forEach((label) => {
            expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
        });
        expect(screen.queryByRole('button', { name: 'Medicines' })).not.toBeInTheDocument();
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
