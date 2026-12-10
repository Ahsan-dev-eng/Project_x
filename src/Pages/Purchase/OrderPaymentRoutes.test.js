/**
 * Tests for the Stripe return ROUTES.
 *
 * The medicine order checkout and the appointment checkout both use Stripe,
 * so the two return routes have to stay completely separate:
 *
 *  - `/appointments/payment/success|cancel` keep rendering the appointment
 *    return page, which reads the APPOINTMENT service,
 *  - `/orders/payment/success|cancel` render the medicine order return page,
 *    which reads the ORDER service.
 *
 * The tests mount the real <App /> so the route table itself is verified.
 */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import App from '../../App';
import { fetchAppointmentById } from '../../services/appointmentService';
import { fetchOrderById } from '../../services/orderService';

jest.mock('../../Hooks/useFirebase', () => ({
    __esModule: true,
    default: () => ({
        user: { email: 'jane@example.com', displayName: 'Jane Doe' },
        token: null,
        admin: false,
        isLoading: false,
        authError: '',
        authErrorCode: '',
        verificationMessage: '',
        resendVerificationEmail: jest.fn(),
        resetPassword: jest.fn(),
        resetEmail: '',
        resetError: '',
        resetSending: false,
        profile: { email: 'jane@example.com', role: 'User' },
        role: 'User',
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

jest.mock('../../services/appointmentService', () => ({
    __esModule: true,
    fetchAppointmentById: jest.fn(),
    rememberPendingAppointment: jest.fn(),
    readPendingAppointment: jest.fn(),
    forgetPendingAppointment: jest.fn(),
    describeAppointmentError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    appointmentLifecycleLabel: (status) => status || 'Unknown status',
    appointmentLifecycleTone: () => 'default',
    appointmentPaymentLabel: (status) =>
        ({ pending: 'Payment pending', paid: 'Paid' }[status] || 'Unknown payment status'),
    appointmentPaymentTone: () => 'default',
    isCanonicalAppointment: (appointment) => Boolean(appointment?.appointmentStatus),
    formatLocalDateKey: (dateKey) => dateKey || '',
}));

jest.mock('../../services/orderService', () => ({
    __esModule: true,
    fetchOrderById: jest.fn(),
    rememberPendingOrder: jest.fn(),
    readPendingOrder: jest.fn(),
    forgetPendingOrder: jest.fn(),
    describeOrderError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    orderPaymentLabel: (status) =>
        ({ pending: 'Payment pending', paid: 'Paid' }[status] || 'Unknown payment status'),
    orderPaymentTone: () => 'default',
    orderFulfillmentLabel: (status) => status || 'Unknown fulfillment status',
    orderFulfillmentTone: () => 'default',
}));

// Mounting the whole <App /> resolves the lazy routes on the fly, which is
// slower than the default per-test budget.
jest.setTimeout(240000);

beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    fetchAppointmentById.mockResolvedValue({
        _id: 'appointment-1',
        doctorName: 'Dr Jane Doe',
        appointmentStatus: 'Reserved',
        paymentStatus: 'pending',
        localDateKey: '2026-12-01',
        time: '09:00',
        timeZone: 'Asia/Dhaka',
    });
    fetchOrderById.mockResolvedValue({
        _id: 'order-1',
        paymentMethod: 'stripe',
        paymentStatus: 'pending',
        fulfillmentStatus: 'pending',
        total: '20.00',
        totalPrice: 20,
    });
});

describe('the appointment Stripe return routes', () => {
    test('the appointment success route still renders the appointment return page', async () => {
        window.history.pushState({}, '', '/appointments/payment/success');

        render(<App />);

        await waitFor(
            () => expect(fetchAppointmentById).toHaveBeenCalledWith('appointment-1'),
            { timeout: 180000 }
        );
        expect(fetchOrderById).not.toHaveBeenCalled();
        expect(
            await screen.findByText('Your payment is still being processed', {}, { timeout: 180000 })
        ).toBeInTheDocument();
    });

    test('the appointment cancel route still renders the appointment return page', async () => {
        window.history.pushState({}, '', '/appointments/payment/cancel');

        render(<App />);

        await waitFor(
            () => expect(fetchAppointmentById).toHaveBeenCalledWith('appointment-1'),
            { timeout: 180000 }
        );
        expect(fetchOrderById).not.toHaveBeenCalled();
        expect(
            await screen.findByText('The Stripe checkout was cancelled', {}, { timeout: 180000 })
        ).toBeInTheDocument();
    });
});

describe('the medicine order Stripe return routes', () => {
    test('the order success route renders the medicine order return page', async () => {
        window.history.pushState({}, '', '/orders/payment/success');

        render(<App />);

        await waitFor(
            () => expect(fetchOrderById).toHaveBeenCalledWith('jane@example.com', 'order-1'),
            { timeout: 180000 }
        );
        expect(fetchAppointmentById).not.toHaveBeenCalled();
        expect(
            await screen.findByText('Your payment is still being processed', {}, { timeout: 180000 })
        ).toBeInTheDocument();
    });

    test('the order cancel route renders the medicine order return page', async () => {
        window.history.pushState({}, '', '/orders/payment/cancel');

        render(<App />);

        await waitFor(
            () => expect(fetchOrderById).toHaveBeenCalledWith('jane@example.com', 'order-1'),
            { timeout: 180000 }
        );
        expect(fetchAppointmentById).not.toHaveBeenCalled();
        expect(
            await screen.findByText('The Stripe checkout was cancelled', {}, { timeout: 180000 })
        ).toBeInTheDocument();
    });
});
