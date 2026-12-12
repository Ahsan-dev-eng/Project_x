import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import DashboardLayout from './DashboardLayout';
import { patientNavigationItems } from './dashboardNavigation';

const mockLogout = jest.fn();
const mockAuthState = {
    user: { email: 'jane@example.com', displayName: 'Jane Doe' },
    profile: { email: 'jane@example.com', name: 'Jane Doe' },
    role: 'User',
    admin: false,
    logout: (...args) => mockLogout(...args),
};

jest.mock('../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => mockAuthState,
}));

jest.mock('../../services/notification', () => ({
    __esModule: true,
    default: { fire: jest.fn(), close: jest.fn() },
}));

const LocationProbe = () => {
    const location = useLocation();
    return <span data-testid="location">{location.pathname}</span>;
};

const renderLayout = () =>
    render(
        <MemoryRouter initialEntries={['/dashboard']}>
            <DashboardLayout
                menuItems={patientNavigationItems.map((item) => ({
                    ...item,
                    active: item.text === 'My Orders',
                }))}
                title="Dashboard"
            >
                <div>Dashboard content</div>
            </DashboardLayout>
            <LocationProbe />
        </MemoryRouter>
    );

beforeEach(() => {
    mockLogout.mockReset();
    mockLogout.mockResolvedValue({ success: true });
});

describe('DashboardLayout navigation shell', () => {
    test('starts with the desktop sidebar expanded', () => {
        renderLayout();

        expect(screen.getByRole('button', { name: 'collapse sidebar' })).toHaveAttribute(
            'aria-expanded',
            'true'
        );
        const desktopSidebar = within(screen.getByTestId('dashboard-desktop-sidebar'));
        expect(desktopSidebar.getByText('Medicines')).toBeVisible();
    });

    test('collapses to an accessible icon navigation and expands again', () => {
        renderLayout();

        fireEvent.click(screen.getByRole('button', { name: 'collapse sidebar' }));

        expect(screen.getByRole('button', { name: 'expand sidebar' })).toHaveAttribute(
            'aria-expanded',
            'false'
        );
        const desktopSidebar = within(screen.getByTestId('dashboard-desktop-sidebar'));
        expect(desktopSidebar.queryByText('Medicines')).not.toBeInTheDocument();
        expect(desktopSidebar.getByRole('button', { name: 'Medicines' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'expand sidebar' }));
        expect(screen.getByRole('button', { name: 'collapse sidebar' })).toHaveAttribute(
            'aria-expanded',
            'true'
        );
    });

    test('opens and closes the mobile slide-out navigation', () => {
        renderLayout();

        const menuButton = screen.getByRole('button', { name: 'open navigation menu' });
        expect(menuButton).toHaveAttribute('aria-expanded', 'false');

        fireEvent.click(menuButton);
        expect(menuButton).toHaveAttribute('aria-expanded', 'true');

        const mobileNavigation = screen.getByTestId('dashboard-mobile-sidebar');
        expect(mobileNavigation).toBeInTheDocument();
        expect(within(mobileNavigation).getByRole('button', { name: 'Medicines' })).toBeInTheDocument();

        fireEvent.keyDown(
            within(mobileNavigation).getByRole('button', { name: 'Medicines' }),
            { key: 'Escape' }
        );
        expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    });

    test('updates the responsive layout state when the sidebar collapses', () => {
        renderLayout();
        const shell = screen.getByTestId('dashboard-layout-shell');

        expect(shell).toHaveAttribute('data-sidebar-state', 'expanded');
        fireEvent.click(screen.getByRole('button', { name: 'collapse sidebar' }));
        expect(shell).toHaveAttribute('data-sidebar-state', 'collapsed');
    });

    test('marks the active navigation destination', () => {
        renderLayout();

        const desktopSidebar = within(screen.getByTestId('dashboard-desktop-sidebar'));
        expect(desktopSidebar.getByRole('button', { name: 'My Orders' })).toHaveAttribute(
            'aria-current',
            'page'
        );
        expect(desktopSidebar.getByRole('button', { name: 'Overview' })).not.toHaveAttribute(
            'aria-current',
            'page'
        );
    });
});

describe('DashboardLayout header', () => {
    test('uses the existing medicine search and catalogue destinations', () => {
        renderLayout();

        const search = screen.getByRole('search', { name: 'Medicine search', hidden: true });
        fireEvent.change(within(search).getByRole('textbox', { name: 'Search medicines', hidden: true }), {
            target: { value: '  paracetamol 500  ' },
        });
        fireEvent.submit(search);
        expect(screen.getByTestId('location')).toHaveTextContent('/search/paracetamol%20500');

        fireEvent.click(screen.getByRole('button', { name: 'Open medicine search' }));
        expect(screen.getByTestId('location')).toHaveTextContent('/explore');
    });

    test('describes notification behavior without presenting unread items', async () => {
        renderLayout();

        fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
        expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeInTheDocument();
        expect(screen.getByText(/Notification history is not available/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Close notifications' }));
        await waitFor(() => {
            expect(screen.queryByRole('dialog', { name: 'Notifications' })).not.toBeInTheDocument();
        });
    });

    test('shows account details and uses the established logout flow', async () => {
        renderLayout();

        fireEvent.click(screen.getByRole('button', { name: 'Open account menu' }));
        expect(screen.getByText('Jane Doe')).toBeInTheDocument();
        expect(screen.getByText('jane@example.com')).toBeInTheDocument();
        expect(screen.getByText('User')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));
        await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/login'));
    });
});
