/**
 * Tests for the medicine order Stripe return page.
 *
 * The page must NEVER assume a payment. It reads the real status from the
 * backend, so a pending payment stays pending until the backend confirms it.
 *
 * The Stripe success url carries the order id as a query parameter, so the
 * page can identify the order even when the browser storage did not survive
 * the external redirect. The remembered pending order is the FALLBACK.
 */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OrderPaymentReturn from './OrderPaymentReturn';
import {
    fetchOrderById,
    forgetPendingOrder,
    readPendingOrder,
} from '../../services/orderService';

/**
 * The authentication state is MUTABLE, so a test can simulate a Firebase
 * sign-in that is still initialising when the return page mounts.
 */
let mockAuthState = { user: { email: 'jane@example.com' }, isLoading: false };

jest.mock('../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => mockAuthState,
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
        ({ pending: 'Payment pending', paid: 'Paid', failed: 'Payment failed' }[status]
            || 'Unknown payment status'),
    orderPaymentTone: () => 'default',
    orderFulfillmentLabel: (status) =>
        ({ pending: 'Not started', shipped: 'Shipped' }[status] || 'Unknown fulfillment status'),
    orderFulfillmentTone: () => 'default',
}));

jest.mock('../Shared/Navigations/Navigations', () => ({
    __esModule: true,
    default: () => <div data-testid="navigations" />,
}));

const order = (overrides = {}) => ({
    _id: 'order-1',
    paymentMethod: 'stripe',
    paymentStatus: 'pending',
    fulfillmentStatus: 'pending',
    total: '20.00',
    totalPrice: 20,
    ...overrides,
});

const SUCCESS_ROUTE = '/orders/payment/success';

const renderReturn = (outcome, route = SUCCESS_ROUTE) =>
    render(
        <MemoryRouter initialEntries={[route]}>
            <OrderPaymentReturn outcome={outcome} />
        </MemoryRouter>
    );

beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    mockAuthState = { user: { email: 'jane@example.com' }, isLoading: false };
    fetchOrderById.mockResolvedValue(order());
    // The Stripe return carries the order id as a query parameter, and the
    // remembered pending order is the fallback for a checkout that was
    // started before the query parameter existed.
    readPendingOrder.mockReturnValue({
        orderId: 'order-1',
        stripeSessionId: 'cs_test_123',
    });
});

describe('OrderPaymentReturn success', () => {
    test('reads the real status of the order from the backend', async () => {
        renderReturn('success');

        await waitFor(() => expect(fetchOrderById).toHaveBeenCalledWith('jane@example.com', 'order-1'));
        expect(
            await screen.findByText('Your payment is still being processed')
        ).toBeInTheDocument();
    });

    test('a pending payment is never reported as paid', async () => {
        renderReturn('success');

        await screen.findByText('Your payment is still being processed');
        expect(screen.queryByText('Your payment was received')).not.toBeInTheDocument();
        expect(screen.queryByText('Paid')).not.toBeInTheDocument();
    });

    test('reports a paid order only when the backend confirmed the payment', async () => {
        fetchOrderById.mockResolvedValue(order({ paymentStatus: 'paid' }));

        renderReturn('success');

        expect(
            await screen.findByText('Your payment was received')
        ).toBeInTheDocument();
    });

    test('shows the payment and the fulfillment state as two separate states', async () => {
        fetchOrderById.mockResolvedValue(order({ paymentStatus: 'paid', fulfillmentStatus: 'shipped' }));

        renderReturn('success');

        expect(await screen.findByText('Paid')).toBeInTheDocument();
        expect(await screen.findByText('Shipped')).toBeInTheDocument();
    });

    test('never marks an order as paid on its own', async () => {
        renderReturn('success');

        await screen.findByText('Your payment is still being processed');
        // The page only READS the status - it never writes one.
        expect(fetchOrderById).toHaveBeenCalledTimes(1);
        expect(screen.queryByText('Your payment was received')).not.toBeInTheDocument();
    });
});

describe('OrderPaymentReturn cancellation', () => {
    test('explains the cancellation and never marks the order as paid', async () => {
        renderReturn('cancel');

        expect(
            await screen.findByText('The Stripe checkout was cancelled')
        ).toBeInTheDocument();
        expect(screen.queryByText('Your payment was received')).not.toBeInTheDocument();
        expect(screen.queryByText('Paid')).not.toBeInTheDocument();
    });

    test('shows the real status of the order instead of assuming one', async () => {
        renderReturn('cancel');

        await waitFor(() => expect(fetchOrderById).toHaveBeenCalledWith('jane@example.com', 'order-1'));
        expect(await screen.findByText('Payment pending')).toBeInTheDocument();
    });
});

describe('OrderPaymentReturn without a pending order', () => {
    test('asks the customer to open the order list instead of guessing', async () => {
        readPendingOrder.mockReturnValue(null);

        renderReturn('success');

        expect(
            await screen.findByText(/could not identify the order of this payment/i)
        ).toBeInTheDocument();
        expect(fetchOrderById).not.toHaveBeenCalled();
    });
});

describe('OrderPaymentReturn identifier recovery', () => {
    test('recovers the order id from the URL query parameter', async () => {
        // The browser storage is GONE, so the URL is the only source left.
        readPendingOrder.mockReturnValue(null);

        renderReturn('success', '/orders/payment/success?orderId=order-9');

        await waitFor(() => expect(fetchOrderById).toHaveBeenCalledWith('jane@example.com', 'order-9'));
        expect(
            await screen.findByText('Your payment is still being processed')
        ).toBeInTheDocument();
    });

    test('falls back to the remembered pending order when the URL carries no id', async () => {
        renderReturn('success');

        await waitFor(() => expect(fetchOrderById).toHaveBeenCalledWith('jane@example.com', 'order-1'));
        expect(
            await screen.findByText('Your payment is still being processed')
        ).toBeInTheDocument();
    });

    test('the URL id wins over the remembered pending order', async () => {
        renderReturn('success', '/orders/payment/success?orderId=order-9');

        await waitFor(() => expect(fetchOrderById).toHaveBeenCalledWith('jane@example.com', 'order-9'));
        expect(fetchOrderById).not.toHaveBeenCalledWith('jane@example.com', 'order-1');
    });
});

describe('OrderPaymentReturn authentication initialisation', () => {
    test('waits for the authentication instead of reporting a missing order', async () => {
        // The Firebase sign-in is still initialising when the page mounts.
        mockAuthState = { user: null, isLoading: true };
        readPendingOrder.mockReturnValue(null);

        const { rerender } = renderReturn('success', '/orders/payment/success?orderId=order-9');

        // Nothing is fetched and NOTHING is reported as missing.
        expect(fetchOrderById).not.toHaveBeenCalled();
        expect(
            screen.queryByText(/could not identify the order of this payment/i)
        ).not.toBeInTheDocument();

        // The lookup happens as soon as the authentication is ready.
        mockAuthState = { user: { email: 'jane@example.com' }, isLoading: false };
        rerender(
            <MemoryRouter initialEntries={['/orders/payment/success?orderId=order-9']}>
                <OrderPaymentReturn outcome="success" />
            </MemoryRouter>
        );

        await waitFor(() => expect(fetchOrderById).toHaveBeenCalledWith('jane@example.com', 'order-9'));
        expect(
            await screen.findByText('Your payment is still being processed')
        ).toBeInTheDocument();
    });
});

describe('OrderPaymentReturn pending record', () => {
    test('keeps the remembered order while the payment is still pending', async () => {
        // The id only exists in the browser and the payment is still pending,
        // so the record is kept for a later refresh.
        renderReturn('success');

        await screen.findByText('Your payment is still being processed');
        expect(forgetPendingOrder).not.toHaveBeenCalled();
    });

    test('forgets the remembered order once the payment reached a final state', async () => {
        fetchOrderById.mockResolvedValue(order({ paymentStatus: 'paid' }));

        renderReturn('success');

        await screen.findByText('Your payment was received');
        expect(forgetPendingOrder).toHaveBeenCalled();
    });

    test('forgets the redundant remembered order when the URL carried the id', async () => {
        renderReturn('success', '/orders/payment/success?orderId=order-9');

        await screen.findByText('Your payment is still being processed');
        expect(forgetPendingOrder).toHaveBeenCalled();
    });
});

describe('OrderPaymentReturn never trusts the redirect', () => {
    test('the redirect alone never marks the order as paid', async () => {
        // The url carries the id, but the BACKEND still reports a pending
        // payment, so the page must not claim a received payment.
        renderReturn('success', '/orders/payment/success?orderId=order-9');

        await screen.findByText('Your payment is still being processed');
        expect(screen.queryByText('Your payment was received')).not.toBeInTheDocument();
        expect(screen.queryByText('Payment received')).not.toBeInTheDocument();
        expect(screen.queryByText('Paid')).not.toBeInTheDocument();
        // The page only READS the status - it never writes one.
        expect(fetchOrderById).toHaveBeenCalledTimes(1);
    });
});
