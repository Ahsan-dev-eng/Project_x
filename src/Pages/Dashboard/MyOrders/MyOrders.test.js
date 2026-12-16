/**
 * Tests for the patient medicine order history and its invoices.
 *
 * The page must show the INVOICE of a medicine order the way the BACKEND
 * reported it:
 *
 *  - A Stripe order whose payment the backend confirmed shows its invoice
 *    number and PAID, and the PDF can be downloaded.
 *  - A cash-on-delivery invoice starts out PENDING and only turns into PAID
 *    after the backend reports the collected cash.
 *  - A pending, generating or failed invoice never exposes a download.
 *  - A LEGACY order is never asked for an invoice at all.
 *  - ONE failed invoice request never breaks the rest of the order list.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MyOrders from './MyOrders';
import api from '../../../services/api';

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({
        user: { email: 'jane@example.com' },
        isLoading: false,
    }),
}));

jest.mock('../../../services/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        put: jest.fn(),
        delete: jest.fn(),
    },
    getApiErrorMessage: (error, fallback = 'Something went wrong.') =>
        error?.userMessage || error?.response?.data?.error || error?.message || fallback,
}));

jest.mock('../../../services/notification', () => ({
    __esModule: true,
    default: {
        fire: jest.fn(),
    },
}));

// The navigation is mocked so the new-order destination can be asserted on
// its own, the same way the shared layout tests do it.
const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => {
    const actual = jest.requireActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

/** A canonical Stripe order whose payment the backend already confirmed. */
const stripeOrder = {
    _id: 'order-stripe',
    name: 'Jane Doe',
    email: 'jane@example.com',
    phoneNumber: '+15550104242',
    address: '1 Example Street',
    items: [{ productId: 'medicine-1', medicineName: 'Panadol', quantity: 2, price: 5 }],
    paymentMethod: 'stripe',
    paymentStatus: 'paid',
    fulfillmentStatus: 'confirmed',
    currency: 'usd',
    total: '10.00',
    totalAmountCents: 1000,
};

/** A canonical cash-on-delivery order that is still waiting for the cash. */
const codOrder = {
    _id: 'order-cod',
    name: 'Jane Doe',
    email: 'jane@example.com',
    phoneNumber: '+15550104242',
    address: '1 Example Street',
    items: [{ productId: 'medicine-2', medicineName: 'Aspirin', quantity: 1, price: 8 }],
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    fulfillmentStatus: 'pending',
    currency: 'usd',
    total: '8.00',
    totalAmountCents: 800,
};

/** A legacy order that predates the canonical lifecycle. */
const legacyOrder = {
    _id: 'order-legacy',
    name: 'Jane Doe',
    email: 'jane@example.com',
    status: 'Pending',
    total_price: 15,
    items: [{ productId: 'medicine-3', medicineName: 'Legacy Pill', quantity: 1, price: 15 }],
};

/** The invoice number the backend reports. */
const invoiceNumber = 'MM-INV-0001';

/**
 * The invoice metadata the backend answers with.
 *
 * @param {object} overrides the fields that differ from the default answer
 * @returns {object} the raw invoice metadata
 */
const invoiceMetadata = (overrides = {}) => ({
    invoiceId: 'invoice-1',
    invoiceNumber,
    orderId: 'order-stripe',
    amountCents: 1000,
    total: '10.00',
    currency: 'usd',
    paymentMethod: 'stripe',
    paymentStatus: 'paid',
    paymentStatusLabel: 'Paid',
    generationStatus: 'completed',
    generatedAt: '2026-12-01T10:30:00.000Z',
    orderDate: '2026-12-01T10:00:00.000Z',
    downloadUrl: '/orders/invoice/order-stripe/download',
    ...overrides,
});

const renderPage = () =>
    render(
        <MemoryRouter>
            <MyOrders />
        </MemoryRouter>
    );

/**
 * Answers the order list and the invoice requests of the backend.
 *
 * @param {object} options the behaviour of the mocked backend
 * @returns {Function} the `api.get` mock
 */
const mockBackend = ({
    orders = [stripeOrder],
    invoice = invoiceMetadata(),
    invoiceError = null,
    downloadError = null,
    invoiceSequence = null,
} = {}) => {
    let invoiceCalls = 0;

    api.get.mockImplementation((url) => {
        if (url.endsWith('/download')) {
            if (downloadError) return Promise.reject(downloadError);
            return Promise.resolve({
                data: new Blob(['invoice-pdf'], { type: 'application/pdf' }),
            });
        }
        if (url.startsWith('/orders/invoice/')) {
            invoiceCalls += 1;
            if (invoiceError) return Promise.reject(invoiceError);
            if (invoiceSequence) {
                return Promise.resolve({
                    data: invoiceSequence[Math.min(invoiceCalls - 1, invoiceSequence.length - 1)],
                });
            }
            return Promise.resolve({ data: invoice });
        }
        if (url.startsWith('/orders/')) {
            return Promise.resolve({ data: orders });
        }
        return Promise.reject(new Error(`Unexpected request: ${url}`));
    });

    return api.get;
};

beforeEach(() => {
    jest.clearAllMocks();
    // The expected failures are logged by the component, so the test output
    // stays readable.
    jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
    console.error.mockRestore();
});



describe('MyOrders invoice', () => {
    let createObjectUrl;
    let revokeObjectUrl;
    let clickedLinks;

    beforeEach(() => {
        createObjectUrl = jest.fn(() => 'blob:mock-url');
        revokeObjectUrl = jest.fn();
        window.URL.createObjectURL = createObjectUrl;
        window.URL.revokeObjectURL = revokeObjectUrl;

        clickedLinks = [];
        // The real click would navigate; the mock keeps jsdom still.
        HTMLAnchorElement.prototype.click = function mockClick() {
            clickedLinks.push(this);
            return undefined;
        };
    });

    test('shows the invoice number and PAID for a confirmed Stripe order', async () => {
        mockBackend({ orders: [stripeOrder], invoice: invoiceMetadata() });

        renderPage();

        // The payment state comes from the BACKEND, never from a redirect.
        const invoicePanel = await screen.findByRole('region', {
            name: 'Invoice for order order-stripe',
        });
        expect(invoicePanel).toHaveTextContent('Invoice number:');
        expect(invoicePanel).toHaveTextContent(invoiceNumber);
        expect(invoicePanel).toHaveTextContent('Paid');
        expect(
            within(invoicePanel).getByRole('button', { name: /download invoice/i })
        ).toBeEnabled();
    });

    test('shows PENDING for a cash-on-delivery invoice', async () => {
        mockBackend({
            orders: [codOrder],
            invoice: invoiceMetadata({
                orderId: 'order-cod',
                paymentMethod: 'cod',
                paymentStatus: 'pending',
                paymentStatusLabel: 'Pending',
            }),
        });

        renderPage();

        const invoicePanel = await screen.findByRole('region', {
            name: 'Invoice for order order-cod',
        });
        expect(invoicePanel).toHaveTextContent('Pending');
        // A pending cash-on-delivery invoice is never reported as paid.
        expect(invoicePanel).not.toHaveTextContent('Paid');
    });

    test('a refresh shows PAID once the backend reports the collected cash', async () => {
        mockBackend({
            orders: [codOrder],
            invoiceSequence: [
                invoiceMetadata({
                    orderId: 'order-cod',
                    paymentMethod: 'cod',
                    paymentStatus: 'pending',
                    paymentStatusLabel: 'Pending',
                }),
                invoiceMetadata({
                    orderId: 'order-cod',
                    paymentMethod: 'cod',
                    paymentStatus: 'paid',
                    paymentStatusLabel: 'Paid',
                }),
            ],
        });

        renderPage();

        const invoicePanel = await screen.findByRole('region', {
            name: 'Invoice for order order-cod',
        });
        expect(invoicePanel).toHaveTextContent('Pending');

        fireEvent.click(
            within(invoicePanel).getByRole('button', { name: /refresh invoice status/i })
        );

        await waitFor(() => expect(invoicePanel).toHaveTextContent('Paid'));
        expect(invoicePanel).not.toHaveTextContent('Pending');
    });

    test.each([
        ['pending', 'Invoice being prepared'],
        ['generating', 'Invoice being generated'],
        ['failed', 'Invoice generation failed'],
    ])('does not offer a download for a %s invoice', async (generationStatus, message) => {
        mockBackend({
            orders: [stripeOrder],
            invoice: invoiceMetadata({ generationStatus }),
        });

        renderPage();

        const invoicePanel = await screen.findByRole('region', {
            name: 'Invoice for order order-stripe',
        });
        expect(invoicePanel).toHaveTextContent(message);
        expect(
            within(invoicePanel).queryByRole('button', { name: /download invoice/i })
        ).not.toBeInTheDocument();
    });

    test('never asks for the invoice of a legacy order', async () => {
        mockBackend({ orders: [legacyOrder] });

        renderPage();

        expect(await screen.findByText('Order for Jane Doe')).toBeInTheDocument();
        // A legacy order has no invoice, so it is never even requested.
        expect(api.get).not.toHaveBeenCalledWith('/orders/invoice/order-legacy');
    });

    test('downloads the invoice PDF through the authenticated client', async () => {
        mockBackend({ orders: [stripeOrder], invoice: invoiceMetadata() });

        renderPage();

        const invoicePanel = await screen.findByRole('region', {
            name: 'Invoice for order order-stripe',
        });
        fireEvent.click(within(invoicePanel).getByRole('button', { name: /download invoice/i }));

        await waitFor(() => expect(createObjectUrl).toHaveBeenCalledTimes(1));
        expect(api.get).toHaveBeenCalledWith('/orders/invoice/order-stripe/download', {
            responseType: 'blob',
        });
        expect(clickedLinks).toHaveLength(1);
        expect(clickedLinks[0].download).toBe(`MediMart_Invoice_${invoiceNumber}.pdf`);
        // The link is removed from the document again.
        expect(document.body.contains(clickedLinks[0])).toBe(false);
        await waitFor(() => expect(revokeObjectUrl).toHaveBeenCalledWith('blob:mock-url'));
    });

    test('shows a visible message when the invoice download fails', async () => {
        mockBackend({
            orders: [stripeOrder],
            invoice: invoiceMetadata(),
            downloadError: { response: { status: 500, data: { error: 'boom' } } },
        });

        renderPage();

        const invoicePanel = await screen.findByRole('region', {
            name: 'Invoice for order order-stripe',
        });
        fireEvent.click(within(invoicePanel).getByRole('button', { name: /download invoice/i }));

        expect(await screen.findByText(/invoice could not be downloaded/i)).toBeInTheDocument();
    });

    test('one failed invoice request does not break the rest of the order list', async () => {
        mockBackend({
            orders: [codOrder, stripeOrder],
            invoiceError: { response: { status: 500, data: { error: 'boom' } } },
        });

        renderPage();

        // The order list itself is intact.
        expect(await screen.findByText('Your Orders (2)')).toBeInTheDocument();
        expect(await screen.findAllByText('Order for Jane Doe')).toHaveLength(2);
        // The failure is visible, but it is confined to the invoice section.
        expect(screen.getAllByText('Invoice unavailable').length).toBeGreaterThan(0);
    });

    test('asks the backend for the invoice of an eligible order exactly once', async () => {
        mockBackend({ orders: [stripeOrder], invoice: invoiceMetadata() });

        renderPage();

        const invoicePanel = await screen.findByRole('region', {
            name: 'Invoice for order order-stripe',
        });
        expect(invoicePanel).toHaveTextContent('Invoice number:');
        expect(api.get).toHaveBeenCalledWith('/orders/invoice/order-stripe');
        expect(
            api.get.mock.calls.filter(([url]) => url === '/orders/invoice/order-stripe')
        ).toHaveLength(1);
    });
});

describe('MyOrders actions', () => {
    test('a legacy order card no longer offers the obsolete Make Payment action', async () => {
        mockBackend({ orders: [legacyOrder] });

        renderPage();

        const orderCard = await screen.findByRole('region', { name: 'Order order-legacy' });
        // The legacy per-order payment action is gone. The remaining order
        // actions are untouched.
        expect(
            within(orderCard).queryByRole('button', { name: /make payment/i })
        ).not.toBeInTheDocument();
        expect(
            within(orderCard).getByRole('button', { name: /cancel order order-legacy/i })
        ).toBeInTheDocument();
        expect(
            within(orderCard).getByRole('button', { name: /view details for order order-legacy/i })
        ).toBeInTheDocument();
    });

    test('a canonical order card does not offer a Make Payment action either', async () => {
        mockBackend({ orders: [stripeOrder], invoice: invoiceMetadata() });

        renderPage();

        const orderCard = await screen.findByRole('region', { name: 'Order order-stripe' });
        expect(
            within(orderCard).queryByRole('button', { name: /make payment/i })
        ).not.toBeInTheDocument();
    });

    test('the empty state keeps the Make Payment action for placing a new order', async () => {
        mockBackend({ orders: [] });

        renderPage();

        expect(await screen.findByText('No orders found.')).toBeInTheDocument();
        const makePayment = screen.getByRole('button', { name: /make payment/i });
        fireEvent.click(makePayment);

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard/makepayment');
    });

    test('the invoice controls of an eligible order are still present', async () => {
        mockBackend({ orders: [stripeOrder], invoice: invoiceMetadata() });

        renderPage();

        const invoicePanel = await screen.findByRole('region', {
            name: 'Invoice for order order-stripe',
        });
        expect(invoicePanel).toHaveTextContent('Invoice number:');
        expect(
            within(invoicePanel).getByRole('button', { name: /download invoice/i })
        ).toBeEnabled();
        expect(
            within(invoicePanel).getByRole('button', { name: /refresh invoice status/i })
        ).toBeInTheDocument();
    });
});

