import api from './api';
import endpoints from './endpoints';

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export const buildPaymentRequest = (order, email, paymentMethod = 'Credit Card') => {
    const orderId = order?._id;
    const amount = Number(order?.total_price);

    if (!orderId || !OBJECT_ID_PATTERN.test(orderId)) {
        throw new Error('Invalid order ID');
    }
    if (!email) {
        throw new Error('A user email is required to pay for an order');
    }
    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Invalid order total');
    }

    return {
        orderId,
        email,
        paymentMethod,
        amount,
    };
};

export const payForOrder = async (order, email, paymentMethod = 'Credit Card', request = api) => {
    const payload = buildPaymentRequest(order, email, paymentMethod);
    const response = await request.post(endpoints.payments, payload);

    const result = response.data;
    if (!result?.success) {
        throw new Error('Payment was not completed');
    }

    return result;
};
