/**
 * ============================================================================
 *  MediMart 2.0 - Phase 5.4 medicine order service
 * ============================================================================
 *  Every patient-facing medicine checkout request lives here, so the pages
 *  never talk to Axios directly. The shared `api` instance is reused, which
 *  means the existing authentication interceptor and the existing error
 *  normalisation are applied automatically.
 *
 *  BACKEND CONTRACT (verified against backend/routes/commerce.js,
 *  backend/services/orderService.js, backend/services/stripeOrderService.js,
 *  backend/services/cartCleanup.js, backend/services/inventory.js,
 *  backend/middleware/validators.js and the backend test suites)
 *  -------------------------------------------------------------------------
 *  - POST /orders                 (authenticated customer)
 *      request : { email, name, phoneNumber, address,
 *                  paymentMethod: 'cod' | 'stripe', idempotencyKey }
 *      response: { orderId, paymentMethod, paymentStatus, fulfillmentStatus,
 *                  currency, totalAmountCents, total, stripeSessionId?,
 *                  checkoutUrl?, order: { ... } }
 *      The order is built from the AUTHENTICATED customer's cart. Prices and
 *      totals are calculated by the server, so the request NEVER carries a
 *      price, a total, a medicine name or a stock quantity.
 *  - GET /orders/:email           (owner or administrator)
 *      The customer's own orders, including the canonical payment and
 *      fulfillment state.
 *  - POST /orders/:id/mark-cod-paid (administrator) - the ONLY way a
 *      cash-on-delivery order becomes paid.
 *
 *  THE PAYMENT STATE IS NEVER ASSUMED
 *  ----------------------------------
 *  Only the backend writes `paymentStatus`. The frontend never marks an order
 *  as paid, never derives a payment state from a redirect and never sends a
 *  payment status of its own.
 *
 *  IDEMPOTENCY
 *  -----------
 *  The backend scopes an idempotency key to the authenticated customer and
 *  fingerprints the DELIVERY details and the PAYMENT METHOD (never the cart,
 *  because the cart is emptied by the cleanup of the first successful
 *  attempt). The key is therefore reused for a retry of the SAME logical
 *  order and a NEW key is generated for a materially different cart or a
 *  different payment method - exactly what the client side scope below does.
 *
 *  No health information and no credential bytes are ever written to
 *  localStorage/sessionStorage.
 * ============================================================================
 */
import api, { getApiErrorMessage } from './api';
import endpoints from './endpoints';
import { getInventorySnapshot, formatStockQuantity, UNKNOWN_STOCK_LABEL } from './inventoryService';

/** The payment methods the backend accepts for a medicine order. */
export const MEDICINE_PAYMENT_METHODS = ['cod', 'stripe'];

/**
 * The canonical PAYMENT states of an order.
 *
 * They mirror the backend's `paymentStatus` enum (backend/models/index.js).
 * A payment state says WHERE THE MONEY IS - it is deliberately NOT the same
 * thing as the fulfillment state.
 */
export const ORDER_PAYMENT_STATUSES = [
    'pending',
    'paid',
    'failed',
    'refunded',
    'refund_pending',
];

/**
 * The canonical FULFILLMENT states of an order.
 *
 * They mirror the backend's `fulfillmentStatus` enum. A paid order is NOT a
 * shipped order - the two lifecycles are shown separately everywhere.
 */
export const ORDER_FULFILLMENT_STATUSES = [
    'pending',
    'confirmed',
    'shipped',
    'delivered',
    'cancelled',
];

/**
 * The backend fulfillment state machine.
 *
 * These are the only transitions the Admin UI offers. The backend applies the
 * same map and also rejects a paid cancellation and any fulfillment of an
 * order whose refund is pending.
 */
export const ORDER_FULFILLMENT_TRANSITIONS = {
    pending: ['confirmed', 'shipped', 'cancelled'],
    confirmed: ['shipped', 'cancelled'],
    shipped: ['delivered'],
    delivered: [],
    cancelled: [],
};

/**
 * Returns the fulfillment actions that are valid for the CURRENT order.
 *
 * A paid order cannot be cancelled until a refund is implemented, and an
 * order whose refund is pending cannot be fulfilled at all.
 */
export const getOrderFulfillmentActions = (order = {}) => {
    if (!isCanonicalOrder(order)) return [];
    if (order.paymentStatus === 'refund_pending') return [];

    const current = order.fulfillmentStatus || 'pending';
    const allowed = ORDER_FULFILLMENT_TRANSITIONS[current] || [];
    if (order.paymentStatus === 'paid') {
        return allowed.filter((status) => status !== 'cancelled');
    }
    return allowed;
};

/**
 * True only for a COD order whose payment can still be recorded.
 *
 * The backend refuses a cancelled COD order and every order whose payment is
 * no longer pending.
 */
export const canMarkCodOrderPaid = (order = {}) =>
    isCanonicalOrder(order)
    && order.paymentMethod === 'cod'
    && order.paymentStatus === 'pending'
    && order.fulfillmentStatus !== 'cancelled';

/**
 * True when the owner/admin cancellation endpoint can cancel the order.
 *
 * A canonical order is soft-cancelled and its reservation is released by the
 * backend. A legacy order is removed only while it is still Pending.
 */
export const canCancelOrder = (order = {}) => {
    if (!isCanonicalOrder(order)) {
        return !['Paid', 'Shipped'].includes(order.status);
    }
    return order.paymentStatus !== 'paid'
        && !['shipped', 'delivered', 'cancelled'].includes(order.fulfillmentStatus);
};

/** The label of every payment state. */
export const ORDER_PAYMENT_LABELS = {
    pending: 'Payment pending',
    paid: 'Paid',
    failed: 'Payment failed',
    refunded: 'Refunded',
    refund_pending: 'Refund pending',
};

/** The semantic colour of every payment state, using the MUI palette names. */
export const ORDER_PAYMENT_TONES = {
    pending: 'warning',
    paid: 'success',
    failed: 'error',
    refunded: 'default',
    refund_pending: 'warning',
};

/** The label of every fulfillment state. */
export const ORDER_FULFILLMENT_LABELS = {
    pending: 'Not started',
    confirmed: 'Confirmed',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
};

/** The semantic colour of every fulfillment state. */
export const ORDER_FULFILLMENT_TONES = {
    pending: 'warning',
    confirmed: 'info',
    shipped: 'success',
    delivered: 'success',
    cancelled: 'error',
};

/** The label of a payment state, with a safe fallback. */
export const orderPaymentLabel = (status) =>
    (status && ORDER_PAYMENT_LABELS[status]) || 'Unknown payment status';

/** The tone of a payment state, with a safe fallback. */
export const orderPaymentTone = (status) =>
    (status && ORDER_PAYMENT_TONES[status]) || 'default';

/** The label of a fulfillment state, with a safe fallback. */
export const orderFulfillmentLabel = (status) =>
    (status && ORDER_FULFILLMENT_LABELS[status]) || 'Unknown fulfillment status';

/** The backend error codes the medicine checkout can produce. */
export const ORDER_ERROR_CODES = {
    /** The customer's cart holds no lines. */
    EMPTY_CART: 'order/empty-cart',
    /** The order would contain more lines than the backend accepts. */
    TOO_MANY_LINES: 'order/too-many-lines',
    /** A cart line carries an invalid medicine reference. */
    INVALID_PRODUCT: 'order/invalid-product',
    /** The cart contains the same medicine twice. */
    DUPLICATE_PRODUCT: 'order/duplicate-product',
    /** A cart line carries an invalid quantity. */
    INVALID_QUANTITY: 'order/invalid-quantity',
    /** A medicine of the cart no longer exists. */
    MEDICINE_MISSING: 'order/medicine-missing',
    /** The catalogue price of a medicine is not a usable amount. */
    INVALID_PRICE: 'order/invalid-price',
    /** The idempotency key was already used for a different request. */
    IDEMPOTENCY_CONFLICT: 'order/idempotency-conflict',
    /** The idempotency key is malformed. */
    INVALID_IDEMPOTENCY_KEY: 'order/invalid-idempotency-key',
    /** The order can no longer be paid for. */
    NOT_PAYABLE: 'order/not-payable',
    /** The order does not exist. */
    NOT_FOUND: 'order/not-found',
    /** The order is not a cash-on-delivery order. */
    NOT_COD: 'order/not-cod',
    /** The order was already marked as paid. */
    ALREADY_PAID: 'order/already-paid',
    /** The order was cancelled. */
    CANCELLED: 'order/cancelled',
    /** The order has already been dispatched. */
    ALREADY_FULFILLED: 'order/already-fulfilled',
    /** The fulfillment transition is not allowed. */
    INVALID_FULFILLMENT_TRANSITION: 'order/invalid-fulfillment-transition',
    /** A refund is in progress, so fulfillment is blocked. */
    REFUND_PENDING: 'order/refund-pending',
    /** A legacy order cannot use the canonical cancellation workflow. */
    LEGACY_NOT_CANCELLABLE: 'order/legacy-not-cancellable',
    /** A payment status may not be written through the fulfillment update. */
    PAYMENT_NOT_FULFILLMENT: 'order/payment-not-fulfillment',
    /** The stock of a medicine has never been verified. */
    STOCK_UNKNOWN: 'stock/unknown',
    /** There is not enough stock for the requested quantity. */
    STOCK_INSUFFICIENT: 'stock/insufficient',
    /** A medicine of the cart no longer exists (stock layer). */
    STOCK_MEDICINE_MISSING: 'stock/medicine-missing',
    /** Stripe could not create the Checkout Session. */
    STRIPE_REQUEST_FAILED: 'stripe/request-failed',
    /** The Checkout Session exists but could not be stored. */
    STRIPE_SESSION_PERSISTENCE_FAILED: 'stripe/session-persistence-failed',
    /** Stripe is not configured on the server. */
    STRIPE_NOT_CONFIGURED: 'stripe/not-configured',
};

/** The tone of a fulfillment state, with a safe fallback. */
export const orderFulfillmentTone = (status) =>
    (status && ORDER_FULFILLMENT_TONES[status]) || 'default';

/**
 * True when the order belongs to the canonical (Phase 5) lifecycle.
 *
 * A legacy order has no `paymentMethod`, so it never shows a canonical
 * payment state and never claims to be paid.
 */
export const isCanonicalOrder = (order) => Boolean(order?.paymentMethod);


/**
 * The user-facing text for the backend error codes of the checkout journey.
 *
 * The backend text itself is never shown: it can carry internal detail, and
 * it never explains what the customer can actually do next.
 */
const ORDER_ERROR_MESSAGES = {
    [ORDER_ERROR_CODES.EMPTY_CART]:
        'Your cart is empty. Add a medicine before placing the order.',
    [ORDER_ERROR_CODES.TOO_MANY_LINES]:
        'An order can contain at most 50 different medicines. Please place the order in smaller parts.',
    [ORDER_ERROR_CODES.INVALID_PRODUCT]:
        'One of the items in your cart has an invalid medicine reference. Please remove it and try again.',
    [ORDER_ERROR_CODES.DUPLICATE_PRODUCT]:
        'Your cart contains more than one entry for the same medicine. Please remove the duplicate entry.',
    [ORDER_ERROR_CODES.INVALID_QUANTITY]:
        'The quantity of every medicine must be a whole number between 1 and 1000. Please correct the quantity in your cart.',
    [ORDER_ERROR_CODES.MEDICINE_MISSING]:
        'One of the medicines in your cart is no longer available. Please remove it from your cart.',
    [ORDER_ERROR_CODES.INVALID_PRICE]:
        'The price of one of the medicines changed and cannot be ordered right now. Please try again later.',
    [ORDER_ERROR_CODES.IDEMPOTENCY_CONFLICT]:
        'This checkout request was already used for a different order. Please review your cart and place the order again.',
    [ORDER_ERROR_CODES.INVALID_IDEMPOTENCY_KEY]:
        'The checkout request could not be prepared. Please try again.',
    [ORDER_ERROR_CODES.NOT_PAYABLE]:
        'This order can no longer be paid for. Please place a new order.',
    [ORDER_ERROR_CODES.NOT_FOUND]:
        'This order could not be found.',
    [ORDER_ERROR_CODES.NOT_COD]:
        'Only a cash-on-delivery order can be marked as paid this way.',
    [ORDER_ERROR_CODES.ALREADY_PAID]:
        'This order has already been paid.',
    [ORDER_ERROR_CODES.CANCELLED]:
        'This order was cancelled and cannot be paid for.',
    [ORDER_ERROR_CODES.ALREADY_FULFILLED]:
        'This order has already been dispatched and can no longer be cancelled.',
    [ORDER_ERROR_CODES.INVALID_FULFILLMENT_TRANSITION]:
        'The fulfillment state of this order changed. Please reload the order and try again.',
    [ORDER_ERROR_CODES.REFUND_PENDING]:
        'This order is being refunded and cannot be fulfilled until the refund settles.',
    [ORDER_ERROR_CODES.LEGACY_NOT_CANCELLABLE]:
        'This legacy order cannot be cancelled through the medicine order workflow.',
    [ORDER_ERROR_CODES.PAYMENT_NOT_FULFILLMENT]:
        'A payment is recorded by the payment action, not by the fulfillment update.',
    [ORDER_ERROR_CODES.STOCK_UNKNOWN]:
        'The stock of one of the medicines has not been verified yet, so it cannot be ordered right now.',
    [ORDER_ERROR_CODES.STOCK_INSUFFICIENT]:
        'One of the medicines does not have enough stock for the requested quantity. Please reduce the quantity in your cart.',
    [ORDER_ERROR_CODES.STOCK_MEDICINE_MISSING]:
        'One of the medicines in your cart is no longer available. Please remove it from your cart.',
    [ORDER_ERROR_CODES.STRIPE_REQUEST_FAILED]:
        'The secure payment session could not be created. Please try again in a moment.',
    [ORDER_ERROR_CODES.STRIPE_SESSION_PERSISTENCE_FAILED]:
        'The payment session was created but could not be saved. Please check your orders before ordering again.',
    [ORDER_ERROR_CODES.STRIPE_NOT_CONFIGURED]:
        'Online payment is not available right now. You can choose cash on delivery instead.',
};


/**
 * Normalises an Axios error into a message that is safe to show.
 *
 * The shared response interceptor already turns a 403 and a 5xx into a
 * `userMessage`, and `getApiErrorMessage` prefers that value. The checkout
 * error codes get an EXPLICIT explanation, because they are a normal outcome
 * of ordering (an empty cart, a changed stock, a duplicated click).
 *
 * @param {Error} error the rejected Axios error
 * @param {string} fallback the message to use when the error carries none
 * @returns {string} a message that is safe to render
 */
export const describeOrderError = (
    error,
    fallback = 'We could not place your order. Please try again.'
) => {
    const status = error?.response?.status;
    const code = error?.response?.data?.code;

    if (code && ORDER_ERROR_MESSAGES[code]) {
        return ORDER_ERROR_MESSAGES[code];
    }

    if (status === 401) {
        return 'Your session has expired. Please sign in again to place your order.';
    }
    if (status === 403) {
        return 'You are not allowed to perform this action.';
    }
    if (status === 404) {
        return 'The requested resource could not be found.';
    }
    if (status === 429) {
        return 'Too many checkout attempts. Please wait a moment and try again.';
    }
    if (status >= 500) {
        return error?.userMessage
            || 'Our servers are having trouble right now. Please try again shortly.';
    }
    if (error?.code === 'ERR_NETWORK') {
        return 'Network error: unable to reach the server. Please check your connection.';
    }
    if (error?.code === 'ECONNABORTED') {
        return 'The request timed out before we could confirm your order.';
    }

    return getApiErrorMessage(error, fallback);
};

/**
 * True when the failure left the outcome of the order UNKNOWN.
 *
 * A timeout, a dropped connection and a server error can all happen AFTER
 * the backend already created the order. The customer therefore has to be
 * offered a SAFE recovery (the same idempotency key is reused), never a
 * blind second order.
 *
 * @param {Error} error the rejected Axios error
 * @returns {boolean} true when the outcome is ambiguous
 */
export const isAmbiguousOrderError = (error) => {
    const status = error?.response?.status;
    if (!status) return true; // no response at all - timeout or network
    return status >= 500;
};

/**
 * Builds the body of a medicine checkout request.
 *
 * ONLY the fields the backend accepts are included:
 *   email        - the authenticated customer (the backend verifies it)
 *   name         - the delivery name
 *   phoneNumber  - the delivery phone number
 *   address      - the delivery address
 *   paymentMethod- 'cod' or 'stripe'
 *   idempotencyKey - the stable key of THIS checkout attempt
 *
 * No price, no total, no medicine list and no stock quantity is ever sent -
 * the backend calculates all of them from the authenticated customer's cart.
 *
 * @param {object} request the checkout request
 * @returns {object} the request body
 */
export const buildOrderRequest = (request = {}) => ({
    email: request.email || '',
    name: request.name || '',
    phoneNumber: request.phoneNumber || '',
    address: request.address || '',
    paymentMethod: request.paymentMethod || 'cod',
    idempotencyKey: request.idempotencyKey || '',
});

/**
 * Normalises one order of the backend.
 *
 * @param {object} payload the raw order
 * @returns {object} the normalised order
 */
export const normaliseOrder = (payload = {}) => ({
    _id: payload._id || '',
    email: payload.email || '',
    name: payload.name || '',
    phoneNumber: payload.phoneNumber || '',
    address: payload.address || '',
    items: Array.isArray(payload.items) ? payload.items : [],
    // The legacy fields are preserved for the orders that predate the
    // canonical lifecycle.
    status: payload.status || 'Pending',
    totalPrice: Number.isFinite(Number(payload.total_price))
        ? Number(payload.total_price)
        : null,
    orderDate: payload.order_date || null,
    // The canonical fields.
    paymentMethod: payload.paymentMethod || null,
    paymentStatus: payload.paymentStatus || null,
    fulfillmentStatus: payload.fulfillmentStatus || null,
    currency: payload.currency || null,
    totalAmountCents: Number.isInteger(payload.totalAmountCents)
        ? payload.totalAmountCents
        : null,
    total: typeof payload.total === 'string' ? payload.total : null,
    stripeSessionId: payload.stripeSessionId || '',
});

/**
 * Normalises the response of a checkout request.
 *
 * @param {object} payload the raw response body
 * @returns {object} the normalised order
 */
export const normalisePlacedOrder = (payload = {}) => ({
    orderId: payload.orderId || payload?.order?._id || '',
    paymentMethod: payload.paymentMethod || null,
    paymentStatus: payload.paymentStatus || null,
    fulfillmentStatus: payload.fulfillmentStatus || null,
    currency: payload.currency || null,
    totalAmountCents: Number.isInteger(payload.totalAmountCents)
        ? payload.totalAmountCents
        : null,
    total: typeof payload.total === 'string' ? payload.total : null,
    stripeSessionId: payload.stripeSessionId || '',
    // The EXACT hosted Checkout URL the backend returned. It is used as it
    // is - it is never constructed by the frontend.
    checkoutUrl: payload.checkoutUrl || '',
    order: payload.order ? normaliseOrder(payload.order) : null,
});

/**
 * POST /orders
 *
 * Creates the order from the authenticated customer's cart and, for an online
 * payment, returns the Stripe Checkout Session of that order.
 *
 * The SAME idempotency key with the SAME request returns the ORIGINAL order
 * (HTTP 200 instead of 201) and the ORIGINAL Checkout URL, so a retry after a
 * lost response can never create a second order.
 *
 * @param {object} request the checkout request
 * @returns {Promise<object>} the normalised order
 */
export const placeOrder = async (request) => {
    const { data } = await api.post(endpoints.orders, buildOrderRequest(request));
    return normalisePlacedOrder(data);
};

/**
 * GET /orders/:email
 *
 * The orders of the authenticated customer.
 *
 * The backend refuses the request when the email in the path is not the
 * caller's own, so the history of another customer is never readable.
 *
 * @param {string} email the authenticated customer's email address
 * @returns {Promise<object[]>} the normalised orders
 */
export const fetchOrdersByEmail = async (email) => {
    const { data } = await api.get(endpoints.ordersByUser(email));
    return Array.isArray(data) ? data.map(normaliseOrder) : [];
};

/**
 * GET /orders (administrator)
 *
 * The backend supports server-side pagination. It does not currently expose
 * payment or fulfillment filters, so the service never sends unsupported
 * filter parameters.
 */
export const fetchAdminOrders = async ({ page = 1, limit = 10 } = {}) => {
    const { data } = await api.get(endpoints.orders, { params: { page, limit } });
    return {
        orders: Array.isArray(data?.orders) ? data.orders.map(normaliseOrder) : [],
        total: Number.isFinite(Number(data?.total)) ? Number(data.total) : 0,
        page: Number.isFinite(Number(data?.page)) ? Number(data.page) : page,
        pages: Number.isFinite(Number(data?.pages)) && Number(data.pages) > 0
            ? Number(data.pages)
            : 1,
    };
};

/**
 * GET /orders/:id (owner or administrator)
 *
 * This is the verified order-detail endpoint. The current backend detail
 * payload contains the legacy customer/delivery/item fields but omits the
 * canonical payment and fulfillment states. When the caller already has the
 * authorized order row, those canonical fields are merged into the detail
 * response; otherwise they remain unknown rather than being invented.
 */
export const fetchOrderDetails = async (orderId, canonicalOrder = null) => {
    const { data } = await api.get(endpoints.orderById(orderId));
    const detail = normaliseOrder(data);
    if (!canonicalOrder) return detail;

    return {
        ...detail,
        paymentMethod: canonicalOrder.paymentMethod || detail.paymentMethod,
        paymentStatus: canonicalOrder.paymentStatus || detail.paymentStatus,
        fulfillmentStatus: canonicalOrder.fulfillmentStatus || detail.fulfillmentStatus,
        currency: canonicalOrder.currency || detail.currency,
        orderDate: canonicalOrder.orderDate || detail.orderDate,
        totalAmountCents: canonicalOrder.totalAmountCents ?? detail.totalAmountCents,
        total: canonicalOrder.total || detail.total,
    };
};

/**
 * DELETE /orders/:id (owner or administrator)
 *
 * A canonical order is soft-cancelled by the backend and its stock reservation
 * is released there. A legacy order is removed only while it is still Pending.
 */
export const cancelOrder = async (orderId) => {
    const { data } = await api.delete(endpoints.orderById(orderId));
    return {
        message: data?.message || '',
        orderId: data?.orderId || orderId,
        fulfillmentStatus: data?.fulfillmentStatus || null,
        paymentStatus: data?.paymentStatus || null,
        stockReleased: data?.stockReleased === true,
    };
};

/**
 * PUT /orders/:id with the legacy `status` field.
 *
 * This preserves the pre-Phase-5 Admin workflow for legacy orders only. A
 * canonical order is always updated through `updateOrderFulfillment`.
 */
export const updateLegacyOrderStatus = async (orderId, status) => {
    const { data } = await api.put(endpoints.orderById(orderId), { status });
    return {
        orderId,
        modifiedCount: Number.isFinite(Number(data?.modifiedCount))
            ? Number(data.modifiedCount)
            : 0,
    };
};

/**
 * Reads ONE order of the authenticated customer.
 *
 * The verified detail endpoint (`GET /orders/:id`) provides the delivery and
 * item details. The current backend detail payload omits the canonical
 * payment and fulfillment fields, so the owner-authorized order list is read
 * in parallel and those two backend-owned states are merged in. The backend
 * enforces ownership of both requests; an id in the browser is never proof of
 * ownership on its own.
 *
 * @param {string} email the authenticated customer's email address
 * @param {string} orderId the order id
 * @returns {Promise<object>} the normalised order
 */
export const fetchOrderById = async (email, orderId) => {
    const [detail, orders] = await Promise.all([
        api.get(endpoints.orderById(orderId)),
        api.get(endpoints.ordersByUser(email)),
    ]);

    const normalisedDetail = normaliseOrder(detail?.data);
    const list = Array.isArray(orders?.data) ? orders.data.map(normaliseOrder) : [];
    const canonical = list.find((order) => String(order._id) === String(orderId));

    if (!canonical && !normalisedDetail._id) {
        const error = new Error('Order not found');
        error.response = { status: 404, data: { error: 'Order not found' } };
        throw error;
    }

    return canonical
        ? {
            ...normalisedDetail,
            paymentMethod: canonical.paymentMethod || normalisedDetail.paymentMethod,
            paymentStatus: canonical.paymentStatus || normalisedDetail.paymentStatus,
            fulfillmentStatus: canonical.fulfillmentStatus || normalisedDetail.fulfillmentStatus,
            currency: canonical.currency || normalisedDetail.currency,
            orderDate: canonical.orderDate || normalisedDetail.orderDate,
            totalAmountCents: canonical.totalAmountCents ?? normalisedDetail.totalAmountCents,
            total: canonical.total || normalisedDetail.total,
        }
        : normalisedDetail;
};

/**
 * POST /orders/:id/mark-cod-paid (administrator)
 *
 * The ONLY way a cash-on-delivery order becomes paid. It changes the payment
 * state and nothing else.
 *
 * @param {string} orderId the order id
 * @returns {Promise<object>} the outcome of the action
 */
export const markCodOrderPaid = async (orderId) => {
    const { data } = await api.post(endpoints.orderMarkCodPaid(orderId), {});
    return {
        orderId: data?.orderId || orderId,
        paymentStatus: data?.paymentStatus || null,
        paymentMethod: data?.paymentMethod || null,
        fulfillmentStatus: data?.fulfillmentStatus || null,
    };
};

/**
 * PUT /orders/:id (administrator)
 *
 * Updates the FULFILLMENT state of an order. It can never mark an order as
 * paid and it never touches the payment state, the amounts or the stock.
 *
 * @param {string} orderId the order id
 * @param {string} fulfillmentStatus the requested fulfillment state
 * @returns {Promise<object>} the updated states
 */
export const updateOrderFulfillment = async (orderId, fulfillmentStatus) => {
    const { data } = await api.put(endpoints.orderById(orderId), { fulfillmentStatus });
    return {
        orderId: data?.orderId || orderId,
        fulfillmentStatus: data?.fulfillmentStatus || null,
        paymentStatus: data?.paymentStatus || null,
    };
};

/**
 * Reads the stock of every medicine of a cart.
 *
 * The stock is only reported when the catalogue actually provides it. An
 * unknown quantity stays unknown - it is never converted to zero and it
 * never claims that the medicine is available.
 *
 * @param {Array<object>} items the cart lines
 * @returns {Promise<Object<string, object>>} a map of productId to its stock
 */
export const fetchCartAvailability = async (items = []) => {
    const productIds = Array.isArray(items)
        ? [...new Set(items.map((item) => item?.productId).filter(Boolean))]
        : [];
    if (!productIds.length) return {};

    const entries = await Promise.all(productIds.map(async (productId) => {
        try {
            const { data } = await api.get(endpoints.medicineById(productId));
            const snapshot = getInventorySnapshot(data);
            return [productId, {
                available: snapshot.available,
                reserved: snapshot.reserved,
                hasUnknownStock: snapshot.hasUnknownStock,
                label: formatStockQuantity(snapshot.available),
                unknownLabel: UNKNOWN_STOCK_LABEL,
                missing: false,
            }];
        } catch (error) {
            // A medicine that cannot be read is NOT an empty shelf: it is
            // unknown, so it is reported as such and never as "0 available".
            return [productId, {
                available: null,
                reserved: null,
                hasUnknownStock: true,
                label: UNKNOWN_STOCK_LABEL,
                unknownLabel: UNKNOWN_STOCK_LABEL,
                missing: error?.response?.status === 404,
            }];
        }
    }));

    return Object.fromEntries(entries);
};

/* =========================================================================
 *  The checkout attempt store
 *
 *  The idempotency key of a checkout attempt lives for as long as the attempt
 *  does. Two consequences matter:
 *
 *  1. A RETRY of the same logical order (the same cart, the same delivery
 *     details and the same payment method) reuses the SAME key, so the
 *     backend returns the original order instead of creating a second one.
 *  2. A materially DIFFERENT cart or a different payment method always gets
 *     a NEW key, so it can never resolve to an unrelated order.
 *
 *  Only identifiers and the scope of the attempt are stored - never a price,
 *  never a payment status.
 * ====================================================================== */

const ORDER_ATTEMPT_STORAGE_KEY = 'mediMart:medicineOrderAttempt';

/**
 * Reads the stored checkout attempt, if there is one.
 *
 * @returns {object|null} the stored attempt
 */
export const readOrderAttempt = () => {
    try {
        const raw = window.sessionStorage.getItem(ORDER_ATTEMPT_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return null;
        return parsed;
    } catch (error) {
        return null;
    }
};

/**
 * Stores the checkout attempt, so a retry reuses the same idempotency key.
 *
 * @param {object} attempt the attempt to store
 * @returns {object} the stored attempt
 */
export const writeOrderAttempt = (attempt) => {
    try {
        window.sessionStorage.setItem(
            ORDER_ATTEMPT_STORAGE_KEY,
            JSON.stringify(attempt)
        );
    } catch (error) {
        // A browser that refuses the storage still orders normally - the key
        // is then only kept in memory.
    }
    return attempt;
};

/**
 * Removes the stored checkout attempt.
 */
export const clearOrderAttempt = () => {
    try {
        window.sessionStorage.removeItem(ORDER_ATTEMPT_STORAGE_KEY);
    } catch (error) {
        // Nothing to do - there is simply no stored attempt any more.
    }
};

/**
 * Builds the scope of a checkout attempt.
 *
 * The scope covers everything that makes an order a DIFFERENT logical order:
 * the cart lines, the delivery details and the payment method. Two attempts
 * with the same scope are the same logical order and therefore share one
 * idempotency key.
 *
 * @param {{cart?: Array<object>, delivery?: object, paymentMethod?: string}} input
 * @returns {string} the scope of the attempt
 */
export const buildOrderScope = ({ cart = [], delivery = {}, paymentMethod = '' } = {}) => {
    const lines = (Array.isArray(cart) ? cart : [])
        .map((item) => `${item?.productId || ''}x${Number(item?.quantity) || 0}`)
        .sort()
        .join(',');
    const details = [
        String(delivery?.name || '').trim(),
        String(delivery?.phoneNumber || '').trim(),
        String(delivery?.address || '').trim(),
    ].join('|');
    return `${paymentMethod || 'cod'}::${details}::${lines}`;
};

/**
 * Returns the idempotency key of a checkout attempt, creating it when the
 * attempt is new.
 *
 * @param {{cart?: Array<object>, delivery?: object, paymentMethod?: string}} input
 * @returns {string} the idempotency key
 */
export const resolveOrderIdempotencyKey = (input = {}) => {
    const scope = buildOrderScope(input);
    const stored = readOrderAttempt();

    if (stored && stored.scope === scope && stored.idempotencyKey) {
        return stored.idempotencyKey;
    }

    const idempotencyKey = `medimart-order-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 12)}`;

    writeOrderAttempt({ scope, idempotencyKey });

    return idempotencyKey;
};

/* =========================================================================
 *  The Stripe return correlation
 *
 *  Stripe returns the customer to a FIXED success/cancel URL that is
 *  configured on the server, so the return URL carries no order id of its
 *  own. The order of the return is therefore remembered in the browser for
 *  the moment between the redirect and the return.
 *
 *  The stored value is ONLY the order id and the Stripe session id. It is
 *  never treated as proof of ownership and never as proof of a payment: the
 *  real status is always read back from the backend, and the backend
 *  enforces the ownership of every request.
 * ====================================================================== */

const PENDING_ORDER_STORAGE_KEY = 'mediMart:pendingMedicineOrder';

/**
 * Remembers the order of a Stripe checkout that is about to start.
 *
 * @param {{orderId: string, stripeSessionId?: string}} pending the identifiers
 * @returns {object} the stored identifiers
 */
export const rememberPendingOrder = (pending = {}) => {
    const record = {
        orderId: pending.orderId || '',
        stripeSessionId: pending.stripeSessionId || '',
    };
    try {
        window.sessionStorage.setItem(
            PENDING_ORDER_STORAGE_KEY,
            JSON.stringify(record)
        );
    } catch (error) {
        // The return page then simply asks for the order history instead.
    }
    return record;
};

/**
 * Reads the order of the pending Stripe checkout.
 *
 * @returns {object|null} the stored identifiers
 */
export const readPendingOrder = () => {
    try {
        const raw = window.sessionStorage.getItem(PENDING_ORDER_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return null;
        return parsed;
    } catch (error) {
        return null;
    }
};

/**
 * Forgets the order of the pending Stripe checkout.
 */
export const forgetPendingOrder = () => {
    try {
        window.sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
    } catch (error) {
        // Nothing to do - there is simply no stored order any more.
    }
};

const orderService = {
    MEDICINE_PAYMENT_METHODS,
    ORDER_PAYMENT_STATUSES,
    ORDER_FULFILLMENT_STATUSES,
    ORDER_PAYMENT_LABELS,
    ORDER_PAYMENT_TONES,
    ORDER_FULFILLMENT_LABELS,
    ORDER_FULFILLMENT_TONES,
    ORDER_ERROR_CODES,
    orderPaymentLabel,
    orderPaymentTone,
    orderFulfillmentLabel,
    orderFulfillmentTone,
    isCanonicalOrder,
    describeOrderError,
    isAmbiguousOrderError,
    buildOrderRequest,
    normaliseOrder,
    normalisePlacedOrder,
    placeOrder,
    fetchOrdersByEmail,
    fetchAdminOrders,
    fetchOrderDetails,
    cancelOrder,
    updateLegacyOrderStatus,
    fetchOrderById,
    markCodOrderPaid,
    updateOrderFulfillment,
    ORDER_FULFILLMENT_TRANSITIONS,
    getOrderFulfillmentActions,
    canMarkCodOrderPaid,
    canCancelOrder,
    fetchCartAvailability,
    readOrderAttempt,
    writeOrderAttempt,
    clearOrderAttempt,
    buildOrderScope,
    resolveOrderIdempotencyKey,
    rememberPendingOrder,
    readPendingOrder,
    forgetPendingOrder,
};

export default orderService;

