import { buildPaymentRequest, payForOrder } from './payments';

// The API client pulls in axios (ESM) and Firebase, neither of which should be
// loaded by this pure-logic unit test.
jest.mock('./api', () => ({
    __esModule: true,
    default: { post: jest.fn() },
}));

describe('order payments', () => {
    const order = {
        _id: '507f1f77bcf86cd799439011',
        total_price: 42.5,
    };

    let request;

    beforeEach(() => {
        request = { post: jest.fn() };
    });

    test('builds the payload required by the payments endpoint', () => {
        expect(buildPaymentRequest(order, 'user@example.com')).toEqual({
            orderId: order._id,
            email: 'user@example.com',
            paymentMethod: 'Credit Card',
            amount: 42.5,
        });
    });

    test('rejects invalid order identifiers and totals', () => {
        expect(() => buildPaymentRequest({ ...order, _id: 'invalid' }, 'user@example.com'))
            .toThrow('Invalid order ID');
        expect(() => buildPaymentRequest({ ...order, total_price: 0 }, 'user@example.com'))
            .toThrow('Invalid order total');
    });

    test('posts the payment and returns the successful response', async () => {
        request.post.mockResolvedValue({
            data: { success: true, orderId: order._id },
        });

        await expect(payForOrder(order, 'user@example.com', 'Credit Card', request)).resolves.toEqual({
            success: true,
            orderId: order._id,
        });
        expect(request.post).toHaveBeenCalledWith(
            '/payments',
            expect.objectContaining({ orderId: order._id, amount: 42.5 })
        );
    });

    test('throws when the server does not confirm payment', async () => {
        request.post.mockResolvedValue({
            data: { success: false },
        });

        await expect(payForOrder(order, 'user@example.com', 'Credit Card', request))
            .rejects.toThrow('Payment was not completed');
    });
});
