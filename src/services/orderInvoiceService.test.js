/**
 * Tests for the medicine order invoice service.
 *
 * The service layer is mocked, so these tests assert the EXACT backend
 * contract: the request the frontend sends, the way the answer of the
 * backend is read, and the way a failure is reported.
 */
import api from './api';
import orderInvoiceService, {
    buildOrderInvoiceFileName,
    describeOrderInvoiceError,
    downloadOrderInvoice,
    fetchOrderInvoice,
    isOrderInvoiceDownloadable,
    isOrderInvoiceEligible,
    normaliseOrderInvoice,
    orderInvoiceAmountLabel,
    orderInvoicePaymentLabel,
} from './orderInvoiceService';

jest.mock('./api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        put: jest.fn(),
        delete: jest.fn(),
    },
    getApiErrorMessage: (error, fallback = 'Something went wrong. Please try again.') =>
        error?.userMessage || error?.response?.data?.error || error?.message || fallback,
}));

/** A canonical Stripe order of the backend. */
const STRIPE_ORDER = {
    _id: 'order-stripe',
    paymentMethod: 'stripe',
    paymentStatus: 'paid',
    fulfillmentStatus: 'confirmed',
};

/** A canonical cash-on-delivery order of the backend. */
const COD_ORDER = {
    _id: 'order-cod',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    fulfillmentStatus: 'pending',
};

/** A legacy order that predates the canonical lifecycle. */
const LEGACY_ORDER = {
    _id: 'order-legacy',
    status: 'Pending',
};

/** The invoice metadata the backend answers with. */
const BACKEND_INVOICE = {
    invoiceId: 'invoice-1',
    invoiceNumber: 'MM-INV-0001',
    orderId: 'order-stripe',
    amountCents: 1234,
    total: '12.34',
    currency: 'usd',
    paymentMethod: 'stripe',
    paymentStatus: 'paid',
    paymentStatusLabel: 'Paid',
    generationStatus: 'completed',
    generatedAt: '2026-12-01T10:30:00.000Z',
    orderDate: '2026-12-01T10:00:00.000Z',
    downloadUrl: '/orders/invoice/order-stripe/download',
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe('isOrderInvoiceEligible', () => {
    test('accepts a canonical order of a supported payment method', () => {
        expect(isOrderInvoiceEligible(STRIPE_ORDER)).toBe(true);
        expect(isOrderInvoiceEligible(COD_ORDER)).toBe(true);
    });

    test('rejects a legacy order, because it can never have an invoice', () => {
        expect(isOrderInvoiceEligible(LEGACY_ORDER)).toBe(false);
        expect(isOrderInvoiceEligible({})).toBe(false);
    });

    test('rejects a canonical order of an unsupported payment method', () => {
        expect(isOrderInvoiceEligible({ _id: 'order-x', paymentMethod: 'paypal' })).toBe(false);
    });
});

describe('isOrderInvoiceDownloadable', () => {
    test.each([
        ['completed', true],
        ['pending', false],
        ['generating', false],
        ['failed', false],
        ['', false],
    ])('reports %s as downloadable=%s', (generationStatus, expected) => {
        expect(isOrderInvoiceDownloadable({ generationStatus })).toBe(expected);
    });
});

describe('fetchOrderInvoice', () => {
    test('reads the metadata from the invoice endpoint', async () => {
        api.get.mockResolvedValue({ data: BACKEND_INVOICE });

        const invoice = await fetchOrderInvoice('order-stripe');

        expect(api.get).toHaveBeenCalledWith('/orders/invoice/order-stripe');
        expect(invoice.invoiceNumber).toBe('MM-INV-0001');
        expect(invoice.paymentStatus).toBe('paid');
    });
});

describe('downloadOrderInvoice', () => {
    test('streams the PDF through the authenticated client as a blob', async () => {
        const blob = new Blob(['invoice-pdf'], { type: 'application/pdf' });
        api.get.mockResolvedValue({ data: blob });

        const result = await downloadOrderInvoice('order-stripe');

        expect(api.get).toHaveBeenCalledWith('/orders/invoice/order-stripe/download', {
            responseType: 'blob',
        });
        expect(result).toBe(blob);
    });
});

describe('describeOrderInvoiceError', () => {
    test('explains a missing invoice', () => {
        expect(describeOrderInvoiceError({ response: { status: 404 } }))
            .toBe('No invoice is available for this order yet.');
    });

    test('explains an expired session', () => {
        expect(describeOrderInvoiceError({ response: { status: 401 } }))
            .toBe('Your session has expired. Please sign in again to see the invoice.');
    });

    test('never leaks the backend text of a server error', () => {
        const message = describeOrderInvoiceError({
            response: { status: 500, data: { error: 'invoice bucket internals' } },
        });

        expect(message).not.toContain('invoice bucket internals');
    });
});

describe('orderInvoiceService', () => {
    test('exposes the whole invoice contract', () => {
        expect(orderInvoiceService.fetchOrderInvoice).toBe(fetchOrderInvoice);
        expect(orderInvoiceService.downloadOrderInvoice).toBe(downloadOrderInvoice);
        expect(orderInvoiceService.isOrderInvoiceEligible).toBe(isOrderInvoiceEligible);
    });
});

describe('normaliseOrderInvoice', () => {
    test('keeps the fields the UI reads', () => {
        const invoice = normaliseOrderInvoice(BACKEND_INVOICE);

        expect(invoice.invoiceId).toBe('invoice-1');
        expect(invoice.invoiceNumber).toBe('MM-INV-0001');
        expect(invoice.orderId).toBe('order-stripe');
        expect(invoice.amountCents).toBe(1234);
        expect(invoice.total).toBe('12.34');
        expect(invoice.currency).toBe('usd');
        expect(invoice.paymentMethod).toBe('stripe');
        expect(invoice.paymentStatus).toBe('paid');
        expect(invoice.paymentStatusLabel).toBe('Paid');
        expect(invoice.generationStatus).toBe('completed');
    });

    test('never carries a private storage location into the frontend state', () => {
        const invoice = normaliseOrderInvoice(BACKEND_INVOICE);

        expect(invoice).not.toHaveProperty('downloadUrl');
    });

    test('turns a missing value into an empty value, never into undefined', () => {
        const invoice = normaliseOrderInvoice({});

        expect(invoice.invoiceNumber).toBe('');
        expect(invoice.paymentStatus).toBeNull();
        expect(invoice.generationStatus).toBe('');
        expect(invoice.amountCents).toBeNull();
    });
});

describe('orderInvoicePaymentLabel', () => {
    test('uses the label the backend reported', () => {
        expect(orderInvoicePaymentLabel({ paymentStatus: 'pending', paymentStatusLabel: 'Pending' }))
            .toBe('Pending');
    });

    test('falls back to the shared canonical mapping', () => {
        expect(orderInvoicePaymentLabel({ paymentStatus: 'paid' })).toBe('Paid');
        expect(orderInvoicePaymentLabel({ paymentStatus: 'pending' })).toBe('Payment pending');
    });

    test('never invents a payment state', () => {
        expect(orderInvoicePaymentLabel({})).toBe('Unknown payment status');
    });
});

describe('orderInvoiceAmountLabel', () => {
    test('reads the amount from the invoice snapshot', () => {
        expect(orderInvoiceAmountLabel(BACKEND_INVOICE)).toBe('$12.34 USD');
    });

    test('falls back to the total of the invoice', () => {
        expect(orderInvoiceAmountLabel({ total: '50.00', currency: 'usd' })).toBe('$50.00 USD');
    });

    test('returns an empty string when the invoice carries no amount', () => {
        expect(orderInvoiceAmountLabel({})).toBe('');
    });
});

describe('buildOrderInvoiceFileName', () => {
    test('uses the invoice number the backend reported', () => {
        expect(buildOrderInvoiceFileName('MM-INV-0001', 'order-stripe'))
            .toBe('MediMart_Invoice_MM-INV-0001.pdf');
    });

    test('falls back to the order id', () => {
        expect(buildOrderInvoiceFileName('', 'order-stripe'))
            .toBe('MediMart_Invoice_order-stripe.pdf');
    });

    test('never lets a hostile value become a path', () => {
        expect(buildOrderInvoiceFileName('../../etc/passwd', 'order-1'))
            .toBe('MediMart_Invoice_.._.._etc_passwd.pdf');
    });
});

