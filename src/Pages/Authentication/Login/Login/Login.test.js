import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Login from './Login';
import useAuth from '../../../../Hooks/useAuth';

jest.mock('../../../../Hooks/useAuth');

/**
 * The login page only needs the backend error codes from the API layer, so
 * the module is replaced to keep the test independent of the HTTP client.
 */
jest.mock('../../../../services/api', () => ({
    __esModule: true,
    AUTH_ERROR_CODE: {
        TOKEN_EXPIRED: 'TOKEN_EXPIRED',
        TOKEN_INVALID: 'TOKEN_INVALID',
        TOKEN_REVOKED: 'TOKEN_REVOKED',
        ACCOUNT_LINK_CONFLICT: 'ACCOUNT_LINK_CONFLICT',
        ACCOUNT_EMAIL_UNVERIFIED: 'ACCOUNT_EMAIL_UNVERIFIED',
        SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
    },
}));

const authState = (overrides = {}) => ({
    user: {},
    token: null,
    isLoading: false,
    authError: '',
    authErrorCode: '',
    verificationMessage: '',
    resendVerificationEmail: jest.fn(),
    loginUser: jest.fn(),
    profileError: '',
    profileLoading: false,
    retryProfile: jest.fn(),
    ...overrides,
});

const renderLogin = () =>
    render(
        <MemoryRouter>
            <Login />
        </MemoryRouter>
    );

beforeEach(() => {
    jest.clearAllMocks();
    // Every test states the auth state it needs. The default keeps a test that
    // only checks the layout from rendering with an empty auth context.
    useAuth.mockReturnValue(authState());
});

describe('Login notifications', () => {
    test('does not show a success notice when the backend session is missing', () => {
        useAuth.mockReturnValue(
            authState({
                user: { email: 'jane@example.com' },
                token: null,
                authError: 'User not found',
            })
        );

        renderLogin();

        // The sign-in failed, so the success notice must not be shown.
        expect(screen.queryByText('Login successful!')).not.toBeInTheDocument();
        // The genuine error is still visible.
        expect(screen.getByText('User not found')).toBeInTheDocument();
    });

    test('shows the success notice only when the backend session exists', () => {
        useAuth.mockReturnValue(
            authState({
                user: { email: 'jane@example.com' },
                token: 'session-token',
            })
        );

        renderLogin();

        expect(screen.getByText('Login successful!')).toBeInTheDocument();
    });

    test('offers a retry when the profile could not be loaded', () => {
        const retryProfile = jest.fn();
        useAuth.mockReturnValue(
            authState({
                user: { email: 'jane@example.com' },
                token: 'session-token',
                profileError: 'Your MediMart profile could not be loaded. Please try again.',
                retryProfile,
            })
        );

        renderLogin();

        expect(
            screen.getByText('Your MediMart profile could not be loaded. Please try again.')
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    });

    test('offers to resend the verification email when the account email is unverified', () => {
        const resendVerificationEmail = jest.fn();
        useAuth.mockReturnValue(
            authState({
                user: { email: 'jane@example.com' },
                authError: 'You need to verify your email address before you can sign in to this account.',
                authErrorCode: 'ACCOUNT_EMAIL_UNVERIFIED',
                resendVerificationEmail,
            })
        );

        renderLogin();

        const button = screen.getByRole('button', { name: 'Resend verification email' });
        expect(button).toBeInTheDocument();
        button.click();
        expect(resendVerificationEmail).toHaveBeenCalled();
    });

    test('shows the outcome of a resend request', () => {
        useAuth.mockReturnValue(
            authState({
                user: { email: 'jane@example.com' },
                authError: 'You need to verify your email address before you can sign in to this account.',
                authErrorCode: 'ACCOUNT_EMAIL_UNVERIFIED',
                verificationMessage: 'A new verification email has been sent to jane@example.com.',
            })
        );

        renderLogin();

        expect(
            screen.getByText('A new verification email has been sent to jane@example.com.')
        ).toBeInTheDocument();
    });

    test('does not offer a resend for other failures', () => {
        useAuth.mockReturnValue(
            authState({
                user: { email: 'jane@example.com' },
                authError: 'This email address is already linked to a different MediMart account.',
                authErrorCode: 'ACCOUNT_LINK_CONFLICT',
            })
        );

        renderLogin();

        expect(screen.queryByRole('button', { name: 'Resend verification email' })).not.toBeInTheDocument();
    });
});

describe('Login password recovery', () => {
    test('offers a link to the forgot password page', () => {
        renderLogin();

        const link = screen.getByRole('link', { name: /forgot your password/i });
        expect(link).toBeInTheDocument();
        expect(link).toHaveAttribute('href', '/forgot-password');
    });

    test('keeps the sign in form untouched next to the recovery link', () => {
        renderLogin();

        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
        // The exact label is used, because the visibility toggle carries an
        // "Show password" accessible name as well.
        expect(screen.getByLabelText('Password')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    });
});
