import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Navigations from './Navigations';
import swal from '../../../services/notification';

const mockNavigate = jest.fn();
const mockLogout = jest.fn();

jest.mock('react-router-dom', () => ({
    __esModule: true,
    // The router is mocked so the navigation can be asserted on its own.
    NavLink: ({ children, to }) => <a href={to}>{children}</a>,
    useNavigate: () => mockNavigate,
}));

const mockAuthState = {
    user: { email: 'jane@example.com' },
    role: 'User',
    doctorVerificationStatus: null,
    logout: (...args) => mockLogout(...args),
};

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => mockAuthState,
}));

jest.mock('../../../Context/CartProvider', () => ({
    __esModule: true,
    useCart: () => ({ count: 0 }),
}));

jest.mock('../../../services/notification', () => ({
    __esModule: true,
    default: { fire: jest.fn(), close: jest.fn() },
}));

const renderNavigations = () => render(<Navigations />);

beforeEach(() => {
    mockNavigate.mockClear();
    mockLogout.mockClear();
    swal.fire.mockClear();
    mockAuthState.user = { email: 'jane@example.com' };
    mockAuthState.role = 'User';
    mockAuthState.doctorVerificationStatus = null;
});

describe('Navigations logout', () => {
    test('signs the user out and returns to the login page', async () => {
        mockLogout.mockResolvedValue({ success: true });

        renderNavigations();

        fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

        await waitFor(() =>
            expect(mockNavigate).toHaveBeenCalledWith('/login', { replace: true })
        );
        expect(mockLogout).toHaveBeenCalledTimes(1);
        expect(swal.fire).not.toHaveBeenCalled();
    });

    test('the mobile drawer signs the user out in exactly the same way', async () => {
        mockLogout.mockResolvedValue({ success: true });

        renderNavigations();

        // The drawer is opened from the header.
        fireEvent.click(screen.getByLabelText('open navigation menu'));

        // The desktop button and the drawer entry share the label, but the
        // drawer entry is the one the typography renders as a paragraph.
        const drawerEntry = await screen.findByText('Log out', { selector: 'p' });
        expect(drawerEntry).toBeInTheDocument();

        fireEvent.click(drawerEntry);

        await waitFor(() =>
            expect(mockNavigate).toHaveBeenCalledWith('/login', { replace: true })
        );
        expect(mockLogout).toHaveBeenCalledTimes(1);
    });

    test('a failed sign-out never redirects as though it had worked', async () => {
        mockLogout.mockResolvedValue({
            success: false,
            error: 'Logout failed: network-request-failed',
        });

        renderNavigations();

        fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

        await waitFor(() => expect(swal.fire).toHaveBeenCalled());

        expect(mockNavigate).not.toHaveBeenCalled();
        expect(swal.fire).toHaveBeenCalledWith(
            expect.objectContaining({
                icon: 'error',
                title: 'Logout failed',
                text: 'Logout failed: network-request-failed',
            })
        );
    });

    test('a rejected sign-out is reported instead of being swallowed', async () => {
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
        mockLogout.mockRejectedValue(new Error('unexpected failure'));

        renderNavigations();

        fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

        await waitFor(() => expect(swal.fire).toHaveBeenCalled());

        expect(mockNavigate).not.toHaveBeenCalled();
        expect(consoleError).toHaveBeenCalled();

        consoleError.mockRestore();
    });
});

describe('Navigations doctor dashboard link gating', () => {
    test('shows the Doctor Dashboard link for an approved doctor', () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationStatus = 'approved';

        renderNavigations();

        expect(screen.queryAllByText('Doctor Dashboard').length).toBeGreaterThan(0);
    });

    test('an approved doctor never sees the generic Dashboard link', () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationStatus = 'approved';

        renderNavigations();

        // The Doctor Dashboard already opens the dashboard area, so the
        // generic entry would only duplicate it.
        expect(screen.queryAllByText('Dashboard')).toHaveLength(0);
    });

    test.each(['pending', 'under-review', 'requires-changes', 'rejected', 'suspended', null])(
        'hides the Doctor Dashboard link when the verification status is %s',
        (verificationStatus) => {
            mockAuthState.role = 'Doctor';
            mockAuthState.doctorVerificationStatus = verificationStatus;

            renderNavigations();

            expect(screen.queryAllByText('Doctor Dashboard')).toHaveLength(0);
        }
    );

    test.each(['pending', 'under-review', 'requires-changes', 'rejected', 'suspended', null])(
        'keeps the generic Dashboard link when the verification status is %s',
        (verificationStatus) => {
            mockAuthState.role = 'Doctor';
            mockAuthState.doctorVerificationStatus = verificationStatus;

            renderNavigations();

            // An unapproved doctor still reaches the application status
            // through the ordinary dashboard, so that link is preserved.
            expect(screen.queryAllByText('Dashboard').length).toBeGreaterThan(0);
        }
    );

    test('hides the Doctor Dashboard link for an ordinary User', () => {
        mockAuthState.role = 'User';

        renderNavigations();

        expect(screen.queryAllByText('Doctor Dashboard')).toHaveLength(0);
    });

    test('keeps the generic Dashboard link for an ordinary User', () => {
        mockAuthState.role = 'User';

        renderNavigations();

        expect(screen.queryAllByText('Dashboard').length).toBeGreaterThan(0);
    });
});
