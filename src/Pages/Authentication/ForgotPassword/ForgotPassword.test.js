import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ForgotPassword from './ForgotPassword';
import useAuth from '../../../Hooks/useAuth';

jest.mock('../../../Hooks/useAuth');

/**
 * The generic wording that is shown for an accepted reset request.
 *
 * Firebase answers `auth/user-not-found` for an address that has no account,
 * so the very same message is used for both outcomes.
 */
const GENERIC_MESSAGE =
    'If an account exists for that email address, a password reset link will be sent.';

const authState = (overrides = {}) => ({
    resetPassword: jest.fn(async () => true),
    resetMessage: '',
    resetError: '',
    resetSending: false,
    ...overrides,
});

const renderForgotPassword = () =>
    render(
        <MemoryRouter>
            <ForgotPassword />
        </MemoryRouter>
    );

beforeEach(() => {
    jest.clearAllMocks();
    useAuth.mockReturnValue(authState());
});

describe('ForgotPassword rendering', () => {
    test('renders the email field, the submit button and the way back to sign in', () => {
        renderForgotPassword();

        expect(screen.getByRole('heading', { name: /forgot password/i })).toBeInTheDocument();
        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /send reset link/i })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /back to sign in/i })).toHaveAttribute('href', '/login');
    });

    test('shows no outcome before a request has been made', () => {
        renderForgotPassword();

        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});

describe('ForgotPassword validation', () => {
    test('reports a missing email address', async () => {
        const resetPassword = jest.fn();
        useAuth.mockReturnValue(authState({ resetPassword }));

        renderForgotPassword();
        fireEvent.click(screen.getByRole('button', { name: /send reset link/i }));

        expect(await screen.findByText('Email is required')).toBeInTheDocument();
        expect(resetPassword).not.toHaveBeenCalled();
    });

    test('rejects an invalid email address', async () => {
        const resetPassword = jest.fn();
        useAuth.mockReturnValue(authState({ resetPassword }));

        renderForgotPassword();
        fireEvent.change(screen.getByLabelText(/email address/i), {
            target: { value: 'not-an-email' },
        });
        fireEvent.click(screen.getByRole('button', { name: /send reset link/i }));

        expect(await screen.findByText('Please enter a valid email address')).toBeInTheDocument();
        expect(resetPassword).not.toHaveBeenCalled();
    });
});

describe('ForgotPassword submission', () => {
    test('sends the reset request with the email address that was typed', async () => {
        const resetPassword = jest.fn(async () => true);
        useAuth.mockReturnValue(authState({ resetPassword }));

        renderForgotPassword();
        fireEvent.change(screen.getByLabelText(/email address/i), {
            target: { value: 'jane@example.com' },
        });
        fireEvent.click(screen.getByRole('button', { name: /send reset link/i }));

        await waitFor(() => expect(resetPassword).toHaveBeenCalledTimes(1));
        expect(resetPassword).toHaveBeenCalledWith('jane@example.com');
    });

    test('shows the generic success message after the request was accepted', () => {
        useAuth.mockReturnValue(authState({ resetMessage: GENERIC_MESSAGE }));

        renderForgotPassword();

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(/if an account exists for that email address/i);
        // The message never states whether the account exists.
        expect(alert).not.toHaveTextContent(/not found/i);
        expect(alert).not.toHaveTextContent(/does not exist/i);
        expect(alert).not.toHaveTextContent(/no account/i);
    });

    test('shows the error message reported by the reset request', () => {
        useAuth.mockReturnValue(
            authState({
                resetError: 'Password reset is temporarily unavailable. Please try again shortly.',
            })
        );

        renderForgotPassword();

        expect(screen.getByRole('alert')).toHaveTextContent(/temporarily unavailable/i);
    });

    test('shows a loading indicator and blocks a duplicate submission while sending', () => {
        const resetPassword = jest.fn(() => new Promise(() => {}));
        useAuth.mockReturnValue(authState({ resetPassword, resetSending: true }));

        renderForgotPassword();

        const button = screen.getByRole('button', { name: /sending reset link/i });
        expect(button).toBeDisabled();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();

        // A second click while the request is in flight must not fire again.
        fireEvent.click(button);
        expect(resetPassword).not.toHaveBeenCalled();
    });

    test('stays on the page after a successful request instead of redirecting', () => {
        useAuth.mockReturnValue(authState({ resetMessage: GENERIC_MESSAGE }));

        renderForgotPassword();

        // The form is still on the page, so the user can read the outcome.
        expect(screen.getByRole('button', { name: /send reset link/i })).toBeInTheDocument();
        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    });
});

describe('ForgotPassword navigation', () => {
    test('navigates back to the sign in page', async () => {
        render(
            <MemoryRouter initialEntries={['/forgot-password']}>
                <Routes>
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/login" element={<h1>Sign in page</h1>} />
                </Routes>
            </MemoryRouter>
        );

        fireEvent.click(screen.getByRole('link', { name: /back to sign in/i }));

        expect(await screen.findByRole('heading', { name: /sign in page/i })).toBeInTheDocument();
    });
});
