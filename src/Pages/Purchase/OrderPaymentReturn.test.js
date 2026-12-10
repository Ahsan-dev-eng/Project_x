/**
 * Tests for the medicine order Stripe return page.
 *
 * The page must NEVER assume a payment. It reads the real status from the
 * backend, so a pending payment stays pending until the backend confirms it.
 */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OrderPaymentReturn from './OrderPaymentReturn';
import {
    fetchOrderById,
    readPendingOrder,
} from '../../services/orderService';

jest.mock('../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({ user: { email: 'jane@example.com' } }),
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

const renderReturn = (outcome) =>
    render(
        <MemoryRouter>
            <OrderPaymentReturn outcome={outcome} />
        </MemoryRouter>
    );

beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    fetchOrderById.mockResolvedValue(order());
    // The Stripe return carries no order id of its own, so the page reads it
    // from the browser.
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
