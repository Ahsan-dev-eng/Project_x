import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MobileBottomNav from './MobileBottomNav';

const mockAuthState = {
    user: { email: 'jane@example.com' },
    role: 'User',
    doctorVerificationStatus: null,
};

jest.mock('../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => mockAuthState,
}));

jest.mock('../../Context/CartProvider', () => ({
    __esModule: true,
    useCart: () => ({ count: 0 }),
}));

const renderBottomNav = () =>
    render(
        <MemoryRouter initialEntries={['/home']}>
            <MobileBottomNav />
        </MemoryRouter>
    );

beforeEach(() => {
    mockAuthState.user = { email: 'jane@example.com' };
    mockAuthState.role = 'User';
    mockAuthState.doctorVerificationStatus = null;
});

describe('MobileBottomNav dashboard entries', () => {
    test('keeps the generic Dashboard tab for an ordinary User', () => {
        renderBottomNav();

        const nav = screen.getByRole('navigation', { name: 'Primary' });
        expect(within(nav).getByText('Dashboard')).toBeInTheDocument();
    });

    test('shows the Doctor tab for an approved doctor', () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationStatus = 'approved';

        renderBottomNav();

        const nav = screen.getByRole('navigation', { name: 'Primary' });
        expect(within(nav).getByText('Doctor')).toBeInTheDocument();
    });

    test('an approved doctor never sees the generic Dashboard tab', () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationStatus = 'approved';

        renderBottomNav();

        // The Doctor tab already opens the Doctor Dashboard, so the generic
        // tab would only duplicate it.
        const nav = screen.getByRole('navigation', { name: 'Primary' });
        expect(within(nav).queryByText('Dashboard')).not.toBeInTheDocument();
    });

    test.each(['pending', 'under-review', 'requires-changes', 'rejected', 'suspended', null])(
        'keeps the generic Dashboard tab when the verification status is %s',
        (verificationStatus) => {
            mockAuthState.role = 'Doctor';
            mockAuthState.doctorVerificationStatus = verificationStatus;

            renderBottomNav();

            // An unapproved doctor still reaches the application status
            // through the ordinary dashboard, so that tab is preserved.
            const nav = screen.getByRole('navigation', { name: 'Primary' });
            expect(within(nav).getByText('Dashboard')).toBeInTheDocument();
        }
    );
});
