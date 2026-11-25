import React from 'react';
import { render, screen } from '@testing-library/react';
import PrivateRoute from './PrivateRoute';

const mockNavigate = jest.fn();

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({ isLoading: false, user: {} }),
}));

jest.mock('react-router-dom', () => ({
    Navigate: ({ to, state }) => {
        mockNavigate(to, state);
        return null;
    },
    useLocation: () => ({ pathname: '/purchase', search: '', hash: '' }),
}));

beforeEach(() => {
    mockNavigate.mockClear();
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
        })
    );
    expect(screen.queryByText('Private content')).not.toBeInTheDocument();
});
