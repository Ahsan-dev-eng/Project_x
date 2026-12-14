/**
 * Tests for the medicine checkout (the existing cart page).
 *
 * The service layer is mocked, so these tests assert what the PAGE sends and
 * what it does with the answer of the backend:
 *
 *  - the customer can select Stripe or cash on delivery,
 *  - the request carries the backend contract and never a client price,
 *  - a Stripe answer redirects to the EXACT checkout URL of the backend,
 *  - a cash-on-delivery answer stays pending and never redirects,
 *  - a duplicated submission produces exactly one request,
 *  - a failed or uncertain request never clears the cart.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Purchase from './Purchase';
import {
    clearOrderAttempt,
    fetchCartAvailability,
    placeOrder,
    rememberPendingOrder,
    resolveOrderIdempotencyKey,
} from '../../services/orderService';

jest.mock('../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({
        user: { email: 'jane@example.com', displayName: 'Jane Doe' },
        isLoading: false,
        authError: '',
    }),
}));

jest.mock('../../services/orderService', () => ({
    __esModule: true,
    placeOrder: jest.fn(),
    resolveOrderIdempotencyKey: jest.fn(() => 'mediMart-order-abc'),
    clearOrderAttempt: jest.fn(),
    rememberPendingOrder: jest.fn(),
    fetchCartAvailability: jest.fn(() => Promise.resolve({})),
    describeOrderError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    isAmbiguousOrderError: (error) => !error?.response?.status,
    orderPaymentLabel: (status) => (status === 'paid' ? 'Paid' : 'Payment pending'),
    orderPaymentTone: () => 'warning',
    orderFulfillmentLabel: (status) => (status === 'shipped' ? 'Shipped' : 'Not started'),
    orderFulfillmentTone: () => 'default',
}));

/**
 * The cart provider is mocked, so the test controls the cart and can observe
 * whether the page tried to clear it.
 *
 * The name is prefixed with `mock` because Jest only allows a mock factory to
 * reference variables whose name marks them as initialised lazily.
 */
const mockCartState = {
    items: [
        {
            productId: 'medicine-1',
            medicineName: 'Paracetamol',
            price: 10,
            quantity: 2,
            image_url: 'https://example.test/paracetamol.png',
        },
    ],
    refreshCart: jest.fn(() => Promise.resolve([])),
    updateItems: jest.fn(() => Promise.resolve([])),
};

jest.mock('../../Context/CartProvider', () => ({
    __esModule: true,
    useCart: () => mockCartState,
}));

jest.mock('../../services/notification', () => ({
    __esModule: true,
    default: { fire: jest.fn(() => Promise.resolve({ isConfirmed: true })) },
    swal: { fire: jest.fn(() => Promise.resolve({ isConfirmed: true })) },
}));

jest.mock('../Shared/Navigations/Navigations', () => ({
    __esModule: true,
    default: () => <div data-testid="navigations" />,
}));

jest.mock('../Shared/Footer/MarketplaceFooter', () => ({
    __esModule: true,
    default: () => <div data-testid="footer" />,
}));

jest.mock('../Home/Banner/Chatbot', () => ({
    __esModule: true,
    default: () => <div data-testid="chatbot" />,
}));

const renderPage = () =>
    render(
        <MemoryRouter initialEntries={['/purchase']}>
            <Purchase />
        </MemoryRouter>
    );

/** Fills in the delivery details of the checkout form. */
const fillDeliveryDetails = () => {
    fireEvent.change(screen.getByLabelText(/phone number/i), {
        target: { value: '+15550104242' },
    });
    fireEvent.change(screen.getByLabelText(/delivery address/i), {
        target: { value: '1 Example Street' },
    });
};

beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    mockCartState.items = [
        {
            productId: 'medicine-1',
            medicineName: 'Paracetamol',
            price: 10,
            quantity: 2,
            image_url: 'https://example.test/paracetamol.png',
        },
    ];
    mockCartState.refreshCart = jest.fn(() => Promise.resolve([]));
    mockCartState.updateItems = jest.fn(() => Promise.resolve([]));
    fetchCartAvailability.mockResolvedValue({});
    resolveOrderIdempotencyKey.mockReturnValue('mediMart-order-abc');
    // The redirect is a browser navigation, so it is stubbed for the test.
    delete window.location;
    window.location = { assign: jest.fn() };
});

describe('the medicine checkout', () => {
    test('lets the customer select cash on delivery or Stripe', async () => {
        renderPage();

        const cod = await screen.findByRole('radio', { name: /cash on delivery/i });
        const stripe = screen.getByRole('radio', { name: /pay online with card/i });

        expect(cod).toBeChecked();
        expect(stripe).not.toBeChecked();

        fireEvent.click(stripe);

        expect(stripe).toBeChecked();
        expect(cod).not.toBeChecked();
    });

    test('sends the backend contract and never a client price', async () => {
        placeOrder.mockResolvedValue({
            orderId: 'order-1',
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            fulfillmentStatus: 'pending',
            total: '20.00',
            checkoutUrl: '',
        });

        renderPage();
        await screen.findByRole('radio', { name: /cash on delivery/i });
        fillDeliveryDetails();
        fireEvent.click(screen.getByRole('button', { name: /place order/i }));

        await waitFor(() => expect(placeOrder).toHaveBeenCalledTimes(1));

        const request = placeOrder.mock.calls[0][0];
        expect(request).toEqual({
            email: 'jane@example.com',
            name: 'Jane Doe',
            phoneNumber: '+15550104242',
            address: '1 Example Street',
            paymentMethod: 'cod',
            idempotencyKey: 'mediMart-order-abc',
        });
        expect(request).not.toHaveProperty('items');
        expect(request).not.toHaveProperty('total_price');
        expect(request).not.toHaveProperty('price');
    });

    test('redirects to the EXACT checkout URL the backend returned', async () => {
        const checkoutUrl = 'https://checkout.stripe.com/c/pay/cs_test_123';
        placeOrder.mockResolvedValue({
            orderId: 'order-1',
            paymentMethod: 'stripe',
            paymentStatus: 'pending',
            fulfillmentStatus: 'pending',
            stripeSessionId: 'cs_test_123',
            checkoutUrl,
        });

        renderPage();
        await screen.findByRole('radio', { name: /pay online with card/i });
        fireEvent.click(screen.getByRole('radio', { name: /pay online with card/i }));
        fillDeliveryDetails();
        fireEvent.click(screen.getByRole('button', { name: /place order and pay securely/i }));

        await waitFor(() => expect(window.location.assign).toHaveBeenCalledWith(checkoutUrl));
        expect(rememberPendingOrder).toHaveBeenCalledWith({
            orderId: 'order-1',
            stripeSessionId: 'cs_test_123',
        });
    });

    test('a cash-on-delivery order does not redirect to Stripe and stays pending', async () => {
        placeOrder.mockResolvedValue({
            orderId: 'order-1',
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            fulfillmentStatus: 'pending',
            total: '20.00',
            checkoutUrl: '',
        });

        renderPage();
        await screen.findByRole('radio', { name: /cash on delivery/i });
        fillDeliveryDetails();
        fireEvent.click(screen.getByRole('button', { name: /place order/i }));

        expect(await screen.findByText(/Order order-1 was placed/i)).toBeInTheDocument();
        expect(screen.getByText('Payment pending')).toBeInTheDocument();
        expect(window.location.assign).not.toHaveBeenCalled();
    });

    test('a duplicated submission produces exactly one request', async () => {
        let resolveRequest;
        placeOrder.mockImplementation(() => new Promise((resolve) => {
            resolveRequest = resolve;
        }));

        renderPage();
        await screen.findByRole('radio', { name: /cash on delivery/i });
        fillDeliveryDetails();

        const button = screen.getByRole('button', { name: /place order/i });
        fireEvent.click(button);
        fireEvent.click(button);

        await waitFor(() => expect(placeOrder).toHaveBeenCalledTimes(1));

        resolveRequest({
            orderId: 'order-1',
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            fulfillmentStatus: 'pending',
            total: '20.00',
            checkoutUrl: '',
        });
    });

    test('a failed request leaves the cart untouched and explains the failure', async () => {
        placeOrder.mockRejectedValue({
            response: { status: 409, data: { error: 'Only 1 unit(s) are available.' } },
        });

        renderPage();
        await screen.findByRole('radio', { name: /cash on delivery/i });
        // The initial page load reads the cart once. The counter is reset so
        // the assertion below only observes the FAILED request.
        mockCartState.refreshCart.mockClear();
        fillDeliveryDetails();
        fireEvent.click(screen.getByRole('button', { name: /place order/i }));

        expect(await screen.findByText('Only 1 unit(s) are available.')).toBeInTheDocument();
        // The cart is re-read, never deleted.
        expect(mockCartState.refreshCart).not.toHaveBeenCalled();
        expect(clearOrderAttempt).not.toHaveBeenCalled();
    });

    test('an uncertain request keeps the cart and offers a safe retry', async () => {
        placeOrder.mockRejectedValue({ code: 'ECONNABORTED' });

        renderPage();
        await screen.findByRole('radio', { name: /cash on delivery/i });
        // The initial page load reads the cart once. The counter is reset so
        // the assertion below only observes the FAILED request.
        mockCartState.refreshCart.mockClear();
        fillDeliveryDetails();
        fireEvent.click(screen.getByRole('button', { name: /place order/i }));

        expect(await screen.findByText(/could not confirm whether your order was placed/i)).toBeInTheDocument();
        // The cart is refreshed (re-read), but never emptied.
        expect(mockCartState.refreshCart).toHaveBeenCalled();
        expect(window.location.assign).not.toHaveBeenCalled();
    });

    test('reuses the same idempotency key for a retry of the same order', async () => {
        placeOrder.mockRejectedValue({ code: 'ECONNABORTED' });

        renderPage();
        await screen.findByRole('radio', { name: /cash on delivery/i });
        fillDeliveryDetails();
        fireEvent.click(screen.getByRole('button', { name: /place order/i }));
        await screen.findByText(/could not confirm whether your order was placed/i);

        placeOrder.mockResolvedValue({
            orderId: 'order-1',
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            fulfillmentStatus: 'pending',
            total: '20.00',
            checkoutUrl: '',
        });
        fireEvent.click(screen.getByRole('button', { name: /place order/i }));

        await waitFor(() => expect(placeOrder).toHaveBeenCalledTimes(2));
        expect(placeOrder.mock.calls[0][0].idempotencyKey).toBe('mediMart-order-abc');
        expect(placeOrder.mock.calls[1][0].idempotencyKey).toBe('mediMart-order-abc');
    });
});

describe('the stock of a cart line', () => {
    test('shows the verified stock the backend reported', async () => {
        fetchCartAvailability.mockResolvedValue({
            'medicine-1': {
                available: 8,
                reserved: 0,
                hasUnknownStock: false,
                label: '8',
                unknownLabel: 'Unknown stock',
                missing: false,
            },
        });

        renderPage();

        expect(await screen.findByText('8 available')).toBeInTheDocument();
    });

    test('never shows an unknown stock as zero or as available', async () => {
        fetchCartAvailability.mockResolvedValue({
            'medicine-1': {
                available: null,
                reserved: null,
                hasUnknownStock: true,
                label: 'Unknown stock',
                unknownLabel: 'Unknown stock',
                missing: false,
            },
        });

        renderPage();

        expect(await screen.findByText('Unknown stock')).toBeInTheDocument();
        expect(screen.queryByText('0 available')).not.toBeInTheDocument();
        expect(screen.queryByText(/^\d+ available$/)).not.toBeInTheDocument();
    });
});
