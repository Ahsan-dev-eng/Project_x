/**
 * Tests for the medicine order service.
 *
 * The service layer is mocked, so these tests assert the EXACT backend
 * contract: the request the frontend sends, the way the answer of the
 * backend is read, and the way a failure is reported.
 */
import api from './api';
import orderService, {
    ORDER_ERROR_CODES,
    buildOrderRequest,
    buildOrderScope,
    cancelOrder,
    clearOrderAttempt,
    describeOrderError,
    fetchAdminOrders,
    fetchCartAvailability,
    fetchOrderById,
    fetchOrderDetails,
    fetchOrdersByEmail,
    getOrderFulfillmentActions,
    markCodOrderPaid,
    updateOrderFulfillment,
    isAmbiguousOrderError,
    isCanonicalOrder,
    normalisePlacedOrder,
    orderFulfillmentLabel,
    orderPaymentLabel,
    placeOrder,
    readOrderAttempt,
    readPendingOrder,
    rememberPendingOrder,
    resolveOrderIdempotencyKey,
} from './orderService';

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

const DELIVERY = {
    name: 'Jane Doe',
    phoneNumber: '+15550104242',
    address: '1 Example Street',
};

const CART = [
    { productId: 'medicine-1', quantity: 2 },
    { productId: 'medicine-2', quantity: 1 },
];

beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
});

describe('buildOrderRequest', () => {
    test('sends only the fields the backend accepts', () => {
        const body = buildOrderRequest({
            email: 'jane@example.com',
            ...DELIVERY,
            paymentMethod: 'stripe',
            idempotencyKey: 'mediMart-order-abc',
        });

        expect(body).toEqual({
            email: 'jane@example.com',
            name: 'Jane Doe',
            phoneNumber: '+15550104242',
            address: '1 Example Street',
            paymentMethod: 'stripe',
            idempotencyKey: 'mediMart-order-abc',
        });
    });

    test('never sends a price, a total, a medicine list or a stock quantity', () => {
        const body = buildOrderRequest({
            email: 'jane@example.com',
            ...DELIVERY,
            paymentMethod: 'cod',
            idempotencyKey: 'mediMart-order-abc',
            items: [{ productId: 'medicine-1', price: 99 }],
            total_price: 999,
            price: 99,
            quantity: 5,
        });

        expect(Object.keys(body).sort()).toEqual([
            'address',
            'email',
            'idempotencyKey',
            'name',
            'paymentMethod',
            'phoneNumber',
        ]);
        expect(body).not.toHaveProperty('items');
        expect(body).not.toHaveProperty('total_price');
        expect(body).not.toHaveProperty('price');
    });

    test('defaults to cash on delivery, which is the backend default too', () => {
        expect(buildOrderRequest({ email: 'jane@example.com' }).paymentMethod).toBe('cod');
    });
});

describe('placeOrder', () => {
    test('posts the checkout to the orders endpoint', async () => {
        api.post.mockResolvedValue({
            data: {
                orderId: 'order-1',
                paymentMethod: 'cod',
                paymentStatus: 'pending',
                fulfillmentStatus: 'pending',
                currency: 'usd',
                totalAmountCents: 2000,
                total: '20.00',
            },
        });

        const result = await placeOrder({
            email: 'jane@example.com',
            ...DELIVERY,
            paymentMethod: 'cod',
            idempotencyKey: 'mediMart-order-abc',
        });

        expect(api.post).toHaveBeenCalledWith('/orders', expect.objectContaining({
            paymentMethod: 'cod',
            idempotencyKey: 'mediMart-order-abc',
        }));
        expect(result.orderId).toBe('order-1');
        expect(result.paymentStatus).toBe('pending');
        expect(result.fulfillmentStatus).toBe('pending');
        expect(result.checkoutUrl).toBe('');
    });

    test('returns the exact checkout URL the backend sent', async () => {
        const checkoutUrl = 'https://checkout.stripe.com/c/pay/cs_test_123';
        api.post.mockResolvedValue({
            data: {
                orderId: 'order-1',
                paymentMethod: 'stripe',
                paymentStatus: 'pending',
                fulfillmentStatus: 'pending',
                stripeSessionId: 'cs_test_123',
                checkoutUrl,
            },
        });

        const result = await placeOrder({
            email: 'jane@example.com',
            ...DELIVERY,
            paymentMethod: 'stripe',
            idempotencyKey: 'mediMart-order-abc',
        });

        expect(result.checkoutUrl).toBe(checkoutUrl);
        expect(result.stripeSessionId).toBe('cs_test_123');
    });
});

describe('normalisePlacedOrder', () => {
    test('keeps the payment and the fulfillment state apart', () => {
        const result = normalisePlacedOrder({
            orderId: 'order-1',
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            fulfillmentStatus: 'confirmed',
            totalAmountCents: 1234,
            total: '12.34',
        });

        expect(result.paymentStatus).toBe('pending');
        expect(result.fulfillmentStatus).toBe('confirmed');
        expect(result.totalAmountCents).toBe(1234);
        expect(result.total).toBe('12.34');
    });
});

describe('fetchOrderById', () => {
    test('uses the order detail endpoint and preserves the canonical owner-list state', async () => {
        api.get.mockImplementation((url) => {
            if (url === '/orders/order-2') {
                return Promise.resolve({
                    data: {
                        _id: 'order-2',
                        name: 'Jane Doe',
                        address: '1 Example Street',
                    },
                });
            }
            return Promise.resolve({
                data: [
                    { _id: 'order-1', paymentMethod: 'cod', paymentStatus: 'pending', fulfillmentStatus: 'pending' },
                    { _id: 'order-2', paymentMethod: 'stripe', paymentStatus: 'paid', fulfillmentStatus: 'shipped' },
                ],
            });
        });

        const order = await fetchOrderById('jane@example.com', 'order-2');

        expect(api.get).toHaveBeenCalledWith('/orders/order-2');
        expect(api.get).toHaveBeenCalledWith('/orders/jane@example.com');
        expect(order.name).toBe('Jane Doe');
        expect(order.paymentStatus).toBe('paid');
        expect(order.fulfillmentStatus).toBe('shipped');
    });

    test('reports a missing order instead of returning an empty state', async () => {
        api.get.mockResolvedValue({ data: [] });

        await expect(fetchOrderById('jane@example.com', 'order-9')).rejects.toMatchObject({
            response: { status: 404 },
        });
    });
});

describe('fetchOrdersByEmail', () => {
    test('returns an empty list when the backend answers with something else', async () => {
        api.get.mockResolvedValue({ data: null });

        await expect(fetchOrdersByEmail('jane@example.com')).resolves.toEqual([]);
    });
});

describe('Admin order API handling', () => {
    test('uses the paginated Admin listing contract', async () => {
        api.get.mockResolvedValue({
            data: {
                orders: [{
                    _id: 'order-1',
                    paymentMethod: 'cod',
                    paymentStatus: 'pending',
                    fulfillmentStatus: 'pending',
                }],
                total: 1,
                pages: 1,
            },
        });

        const result = await fetchAdminOrders({ page: 2, limit: 10 });

        expect(api.get).toHaveBeenCalledWith('/orders', {
            params: { page: 2, limit: 10 },
        });
        expect(result.orders[0].paymentStatus).toBe('pending');
        expect(result.pages).toBe(1);
    });

    test('uses the verified detail endpoint for an order', async () => {
        api.get.mockResolvedValue({
            data: {
                _id: 'order-1',
                name: 'Jane Doe',
                address: '1 Example Street',
            },
        });

        const result = await fetchOrderDetails('order-1', {
            _id: 'order-1',
            paymentMethod: 'cod',
            paymentStatus: 'paid',
            fulfillmentStatus: 'confirmed',
            orderDate: '2026-11-12T10:00:00.000Z',
        });

        expect(api.get).toHaveBeenCalledWith('/orders/order-1');
        expect(result.paymentStatus).toBe('paid');
        expect(result.fulfillmentStatus).toBe('confirmed');
        expect(result.orderDate).toBe('2026-11-12T10:00:00.000Z');
    });

    test('records COD payment through the dedicated endpoint', async () => {
        api.post.mockResolvedValue({
            data: {
                orderId: 'order-1',
                paymentStatus: 'paid',
                paymentMethod: 'cod',
                fulfillmentStatus: 'pending',
            },
        });

        const result = await markCodOrderPaid('order-1');

        expect(api.post).toHaveBeenCalledWith('/orders/order-1/mark-cod-paid', {});
        expect(result.paymentStatus).toBe('paid');
    });

    test('cancels an eligible order through the existing cancellation endpoint', async () => {
        api.delete.mockResolvedValue({
            data: {
                message: 'Order cancelled successfully',
                orderId: 'order-1',
                fulfillmentStatus: 'cancelled',
                paymentStatus: 'pending',
                stockReleased: true,
            },
        });

        const result = await cancelOrder('order-1');

        expect(api.delete).toHaveBeenCalledWith('/orders/order-1');
        expect(result.fulfillmentStatus).toBe('cancelled');
        expect(result.stockReleased).toBe(true);
    });

    test('updates only the fulfillment state', async () => {
        api.put.mockResolvedValue({
            data: {
                orderId: 'order-1',
                fulfillmentStatus: 'confirmed',
                paymentStatus: 'pending',
            },
        });

        const result = await updateOrderFulfillment('order-1', 'confirmed');

        expect(api.put).toHaveBeenCalledWith('/orders/order-1', {
            fulfillmentStatus: 'confirmed',
        });
        expect(result.fulfillmentStatus).toBe('confirmed');
        expect(result.paymentStatus).toBe('pending');
    });
});

describe('the Admin fulfillment actions', () => {
    test('offers only transitions allowed by the backend state machine', () => {
        expect(getOrderFulfillmentActions({
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            fulfillmentStatus: 'pending',
        })).toEqual(['confirmed', 'shipped', 'cancelled']);

        expect(getOrderFulfillmentActions({
            paymentMethod: 'stripe',
            paymentStatus: 'paid',
            fulfillmentStatus: 'confirmed',
        })).toEqual(['shipped']);

        expect(getOrderFulfillmentActions({
            paymentMethod: 'stripe',
            paymentStatus: 'paid',
            fulfillmentStatus: 'delivered',
        })).toEqual([]);
    });
});


describe('describeOrderError', () => {
    test('explains the stock problems of the backend', () => {
        expect(describeOrderError({
            response: { status: 409, data: { code: ORDER_ERROR_CODES.STOCK_INSUFFICIENT } },
        })).toMatch(/not have enough stock/i);

        expect(describeOrderError({
            response: { status: 409, data: { code: ORDER_ERROR_CODES.STOCK_UNKNOWN } },
        })).toMatch(/not been verified/i);
    });

    test('explains an empty cart and a duplicated submission', () => {
        expect(describeOrderError({
            response: { status: 400, data: { code: ORDER_ERROR_CODES.EMPTY_CART } },
        })).toMatch(/cart is empty/i);

        expect(describeOrderError({
            response: { status: 409, data: { code: ORDER_ERROR_CODES.IDEMPOTENCY_CONFLICT } },
        })).toMatch(/already used for a different order/i);
    });

    test('explains a missing Stripe configuration without exposing internals', () => {
        const message = describeOrderError({
            response: { status: 503, data: { code: ORDER_ERROR_CODES.STRIPE_NOT_CONFIGURED } },
        });

        expect(message).toMatch(/not available right now/i);
        expect(message).not.toMatch(/STRIPE_SECRET_KEY|sk_test|sk_live/);
    });

    test('never shows a raw server stack trace', () => {
        const message = describeOrderError({
            response: { status: 500, data: { error: 'Error: boom\n    at Object.<anonymous>' } },
        });

        expect(message).not.toMatch(/at Object/);
    });

    test('reports a rate limit in a friendly way', () => {
        expect(describeOrderError({ response: { status: 429 } })).toMatch(/too many checkout attempts/i);
    });
});

describe('isAmbiguousOrderError', () => {
    test('treats a timeout, a network failure and a server error as uncertain', () => {
        expect(isAmbiguousOrderError({ code: 'ECONNABORTED' })).toBe(true);
        expect(isAmbiguousOrderError({ code: 'ERR_NETWORK' })).toBe(true);
        expect(isAmbiguousOrderError({ response: { status: 503 } })).toBe(true);
    });

    test('treats a refused request as a definite outcome', () => {
        expect(isAmbiguousOrderError({ response: { status: 409 } })).toBe(false);
        expect(isAmbiguousOrderError({ response: { status: 400 } })).toBe(false);
    });
});

describe('the checkout attempt store', () => {
    test('reuses the key of a retry of the SAME logical order', () => {
        const first = resolveOrderIdempotencyKey({ cart: CART, delivery: DELIVERY, paymentMethod: 'cod' });
        const second = resolveOrderIdempotencyKey({ cart: CART, delivery: DELIVERY, paymentMethod: 'cod' });

        expect(second).toBe(first);
    });

    test('uses a different key for a DIFFERENT cart', () => {
        const first = resolveOrderIdempotencyKey({ cart: CART, delivery: DELIVERY, paymentMethod: 'cod' });
        const second = resolveOrderIdempotencyKey({
            cart: [{ productId: 'medicine-1', quantity: 5 }],
            delivery: DELIVERY,
            paymentMethod: 'cod',
        });

        expect(second).not.toBe(first);
    });

    test('uses a different key for a DIFFERENT payment method', () => {
        const first = resolveOrderIdempotencyKey({ cart: CART, delivery: DELIVERY, paymentMethod: 'cod' });
        const second = resolveOrderIdempotencyKey({ cart: CART, delivery: DELIVERY, paymentMethod: 'stripe' });

        expect(second).not.toBe(first);
    });

    test('uses a different key for a DIFFERENT delivery', () => {
        const first = resolveOrderIdempotencyKey({ cart: CART, delivery: DELIVERY, paymentMethod: 'cod' });
        const second = resolveOrderIdempotencyKey({
            cart: CART,
            delivery: { ...DELIVERY, address: '9 Another Street' },
            paymentMethod: 'cod',
        });

        expect(second).not.toBe(first);
    });

    test('stores only the scope and the key, never a price or a payment status', () => {
        resolveOrderIdempotencyKey({ cart: CART, delivery: DELIVERY, paymentMethod: 'cod' });

        const stored = readOrderAttempt();
        expect(stored.idempotencyKey).toBeTruthy();
        expect(stored.scope).toBe(buildOrderScope({ cart: CART, delivery: DELIVERY, paymentMethod: 'cod' }));
        expect(JSON.stringify(stored)).not.toMatch(/price|total|paymentStatus/);
    });

    test('forgets the attempt when it is cleared', () => {
        resolveOrderIdempotencyKey({ cart: CART, delivery: DELIVERY, paymentMethod: 'cod' });
        clearOrderAttempt();

        expect(readOrderAttempt()).toBeNull();
    });
});

describe('the Stripe return correlation', () => {
    test('remembers only the identifiers of the pending checkout', () => {
        rememberPendingOrder({ orderId: 'order-1', stripeSessionId: 'cs_test_123' });

        const pending = readPendingOrder();
        expect(pending.orderId).toBe('order-1');
        expect(pending.stripeSessionId).toBe('cs_test_123');
        expect(JSON.stringify(pending)).not.toMatch(/paymentStatus|price|total/);
    });
});

describe('fetchCartAvailability', () => {
    test('reports the verified stock of a medicine', async () => {
        api.get.mockResolvedValue({ data: { _id: 'medicine-1', onHand: 8, reservedStock: 3 } });

        const availability = await fetchCartAvailability([{ productId: 'medicine-1', quantity: 1 }]);

        expect(availability['medicine-1'].available).toBe(8);
        expect(availability['medicine-1'].hasUnknownStock).toBe(false);
        expect(availability['medicine-1'].label).toBe('8');
    });

    test('keeps an unknown stock unknown instead of treating it as zero', async () => {
        api.get.mockResolvedValue({ data: { _id: 'medicine-1', onHand: null, reservedStock: 0 } });

        const availability = await fetchCartAvailability([{ productId: 'medicine-1', quantity: 1 }]);

        expect(availability['medicine-1'].available).toBeNull();
        expect(availability['medicine-1'].hasUnknownStock).toBe(true);
        expect(availability['medicine-1'].label).toBe('Unknown stock');
        expect(availability['medicine-1'].label).not.toBe('0');
    });

    test('keeps a verified zero stock at zero', async () => {
        api.get.mockResolvedValue({ data: { _id: 'medicine-1', onHand: 0, reservedStock: 0 } });

        const availability = await fetchCartAvailability([{ productId: 'medicine-1', quantity: 1 }]);

        expect(availability['medicine-1'].available).toBe(0);
        expect(availability['medicine-1'].hasUnknownStock).toBe(false);
    });

    test('reports a medicine that cannot be read as unknown, never as zero', async () => {
        api.get.mockRejectedValue({ response: { status: 500 } });

        const availability = await fetchCartAvailability([{ productId: 'medicine-1', quantity: 1 }]);

        expect(availability['medicine-1'].available).toBeNull();
        expect(availability['medicine-1'].label).toBe('Unknown stock');
    });
});

describe('the order labels', () => {
    test('keeps the payment state and the fulfillment state apart', () => {
        expect(orderPaymentLabel('pending')).toBe('Payment pending');
        expect(orderPaymentLabel('paid')).toBe('Paid');
        expect(orderFulfillmentLabel('pending')).toBe('Not started');
        expect(orderFulfillmentLabel('shipped')).toBe('Shipped');
    });

    test('recognises a canonical order by its payment method', () => {
        expect(isCanonicalOrder({ paymentMethod: 'cod' })).toBe(true);
        expect(isCanonicalOrder({ paymentMethod: 'stripe' })).toBe(true);
        expect(isCanonicalOrder({ status: 'Paid' })).toBe(false);
    });
});

describe('the service facade', () => {
    test('exposes the whole medicine order API', () => {
        expect(typeof orderService.placeOrder).toBe('function');
        expect(typeof orderService.fetchOrderById).toBe('function');
        expect(typeof orderService.markCodOrderPaid).toBe('function');
        expect(typeof orderService.updateOrderFulfillment).toBe('function');
        expect(typeof orderService.resolveOrderIdempotencyKey).toBe('function');
    });
});
