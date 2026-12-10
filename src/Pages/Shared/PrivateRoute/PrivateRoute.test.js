import React from 'react';
import { render, screen } from '@testing-library/react';
import PrivateRoute from './PrivateRoute';

const mockNavigate = jest.fn();
const mockUseAuth = jest.fn();

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => mockUseAuth(),
}));

jest.mock('react-router-dom', () => ({
    Navigate: ({ to, state, replace }) => {
        mockNavigate(to, state, replace);
        return null;
    },
    useLocation: () => ({ pathname: '/purchase', search: '', hash: '' }),
}));

beforeEach(() => {
    mockNavigate.mockClear();
    mockUseAuth.mockReturnValue({ isLoading: false, user: {} });
});

test('redirects an unauthenticated user and preserves the requested location', () => {
    render(
        <PrivateRoute>
            <div>Private content</div>
        </PrivateRoute>
    );

    expect(mockNavigate).toHaveBeenCalledWith(
        '/login',
        expect.objectContaining({
            from: expect.objectContaining({ pathname: '/purchase' }),
        }),
        // The history entry is replaced, so the Back button cannot return to
        // the protected page.
        true
    );
    expect(screen.queryByText('Private content')).not.toBeInTheDocument();
});

test('does not render the protected content once the account signed out', () => {
    mockUseAuth.mockReturnValue({ isLoading: false, user: {} });

    render(
        <PrivateRoute>
            <div>Private content</div>
        </PrivateRoute>
    );

    expect(screen.queryByText('Private content')).not.toBeInTheDocument();
    expect(mockNavigate).toHaveBeenCalledWith('/login', expect.anything(), true);
});

test('renders the protected content for a signed-in account', () => {
    mockUseAuth.mockReturnValue({
        isLoading: false,
        user: { email: 'jane@example.com' },
    });

    render(
        <PrivateRoute>
            <div>Private content</div>
        </PrivateRoute>
    );

    expect(screen.getByText('Private content')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
});
