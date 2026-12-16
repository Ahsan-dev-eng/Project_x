import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ManageOrders from './ManageOrders';
import {
    fetchAdminOrders,
    markCodOrderPaid,
    updateOrderFulfillment,
} from '../../../../services/orderService';
import swal from '../../../../services/notification';

jest.mock('../../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({ admin: true, isLoading: false }),
}));

jest.mock('../../../../services/orderService', () => {
    const actual = jest.requireActual('../../../../services/orderService');
    return {
        __esModule: true,
        ...actual,
        fetchAdminOrders: jest.fn(),
        fetchOrderDetails: jest.fn(),
        markCodOrderPaid: jest.fn(),
        updateOrderFulfillment: jest.fn(),
        updateLegacyOrderStatus: jest.fn(),
        cancelOrder: jest.fn(),
    };
});

jest.mock('../../../../services/notification', () => ({
    __esModule: true,
    default: { fire: jest.fn() },
    swal: { fire: jest.fn() },
}));

jest.mock('../../../Shared/Footer/MarketplaceFooter', () => ({
    __esModule: true,
    default: () => null,
}));

const canonicalOrder = {
    _id: 'order-1',
    email: 'jane@example.com',
    name: 'Jane Doe',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    fulfillmentStatus: 'pending',
    items: [],
};

beforeEach(() => {
    jest.clearAllMocks();
    fetchAdminOrders.mockResolvedValue({
        orders: [canonicalOrder],
        total: 1,
        page: 1,
        pages: 1,
    });
    markCodOrderPaid.mockResolvedValue({
        orderId: 'order-1',
        paymentStatus: 'paid',
        paymentMethod: 'cod',
        fulfillmentStatus: 'pending',
    });
    updateOrderFulfillment.mockResolvedValue({
        orderId: 'order-1',
        fulfillmentStatus: 'confirmed',
        paymentStatus: 'pending',
    });
    swal.fire.mockResolvedValue({ isConfirmed: true });
});

const renderPage = () => render(
    <MemoryRouter>
        <ManageOrders />
    </MemoryRouter>
);

describe('Admin order actions', () => {
    test('requires confirmation before recording a COD payment', async () => {
        renderPage();
        const markPaid = await screen.findByRole('button', { name: /mark order order-1 as paid/i });

        fireEvent.click(markPaid);

        await waitFor(() => expect(swal.fire).toHaveBeenCalledWith(expect.objectContaining({
            title: 'Record the cash payment?',
            showCancelButton: true,
        })));
        await waitFor(() => expect(markCodOrderPaid).toHaveBeenCalledWith('order-1'));
    });

    test('offers Shipped for a pending order and submits the direct transition', async () => {
        updateOrderFulfillment.mockResolvedValue({
            orderId: 'order-1',
            fulfillmentStatus: 'shipped',
            paymentStatus: 'pending',
        });

        renderPage();
        await screen.findByText('Jane Doe');

        fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Fulfillment' }));
        const shippedOption = await screen.findByRole('option', { name: 'Shipped' });
        expect(screen.getByRole('option', { name: 'Confirmed' })).toBeInTheDocument();

        fireEvent.click(shippedOption);

        await waitFor(() => expect(updateOrderFulfillment).toHaveBeenCalledWith(
            'order-1',
            'shipped'
        ));
    });

    test('does not expose fulfillment actions outside the backend state machine', async () => {
        fetchAdminOrders.mockResolvedValue({
            orders: [{
                ...canonicalOrder,
                paymentMethod: 'stripe',
                paymentStatus: 'paid',
                fulfillmentStatus: 'delivered',
            }],
            total: 1,
            page: 1,
            pages: 1,
        });

        renderPage();
        await screen.findByText('Jane Doe');

        expect(screen.queryByRole('button', { name: /mark order order-1 as paid/i })).not.toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'Fulfillment' })).toHaveAttribute('aria-disabled', 'true');
    });
});
