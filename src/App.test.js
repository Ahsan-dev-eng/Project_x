import React from 'react';
import { render, screen } from '@testing-library/react';
import Legal from './Pages/Legal/Legal';
import App from './App';

jest.mock('./Hooks/useFirebase', () => ({
    __esModule: true,
    default: () => ({
        user: {},
        token: null,
        admin: false,
        isLoading: false,
        authError: '',
        authErrorCode: '',
        verificationMessage: '',
        resendVerificationEmail: jest.fn(),
        resetMessage: '',
        resetError: '',
        resetSending: false,
        resetPassword: jest.fn(),
        profile: null,
        role: '',
        profileLoaded: true,
        profileError: '',
        profileLoading: false,
        refreshProfile: jest.fn(),
        retryProfile: jest.fn(),
        registerUser: jest.fn(),
        loginUser: jest.fn(),
        logout: jest.fn(),
    }),
}));

test('renders the terms and conditions page', () => {
    render(<Legal type="terms" />);

    expect(screen.getByRole('heading', { name: 'Terms & Conditions' })).toBeInTheDocument();
});

/**
 * Smoke test for the full provider tree.
 *
 * This mounts the real <App /> so that provider-ordering mistakes (for example
 * a component that calls useLocation() but is rendered outside <Router>) are
 * caught here instead of at runtime in the browser.
 */
test('mounts the full app without a router context error', async () => {
    // Use a light route so the smoke test does not trigger catalogue requests.
    window.history.pushState({}, '', '/login');

    render(<App />);

    // The mobile bottom nav reads useLocation(), so it only mounts successfully
    // when it sits inside <Router>. If it were rendered outside, React Router
    // would throw and the ErrorBoundary would show the error UI instead.
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();

    // Lazy-loaded route resolves through the Suspense boundary. The generous
    // timeout accounts for on-the-fly module transformation in the test env.
    expect(
        await screen.findByRole('heading', { name: /welcome back/i }, { timeout: 20000 })
    ).toBeInTheDocument();
    // The harness timeout must be at least as long as the 20s the assertion
    // above allows for the on-the-fly module transformation. Otherwise the
    // harness kills the test while it is still waiting for the lazy route.
}, 30000);

/**
 * The password recovery route is PUBLIC: it must render for a visitor who
 * cannot sign in, because that is exactly who needs it.
 */
test('renders the forgot password page on its public route', async () => {
    window.history.pushState({}, '', '/forgot-password');

    render(<App />);

    expect(
        await screen.findByRole('heading', { name: /forgot password/i }, { timeout: 20000 })
    ).toBeInTheDocument();
    // The recovery form is on the page, not the sign in form.
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
}, 30000);

