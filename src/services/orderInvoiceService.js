/**
 * ============================================================================
 *  MediMart 2.0 - Medicine order invoice service
 * ============================================================================
 *  Every patient-facing medicine ORDER INVOICE request lives here, so the
 *  pages never talk to Axios directly. The shared `api` instance is reused,
 *  which means the existing authentication interceptor and the existing error
 *  normalisation are applied automatically.
 *
 *  BACKEND CONTRACT (authoritative)
 *  -------------------------------------------------------------------------
 *  - GET /orders/invoice/:orderId
 *      The metadata of the invoice of ONE medicine order. The backend guards
 *      it by the ownership of the order, so a patient can never read the
 *      invoice of another patient.
 *      response: { invoiceId, invoiceNumber, orderId, amountCents, total,
 *                  currency, paymentMethod, paymentStatus, paymentStatusLabel,
 *                  generationStatus, generatedAt, orderDate, downloadUrl }
 *  - GET /orders/invoice/:orderId/download
 *      The generated PDF, streamed through the same authenticated API.
 *
 *  THE BACKEND IS THE AUTHORITY
 *  ----------------------------
 *  Only the backend writes `paymentStatus` and `generationStatus`. The
 *  frontend NEVER derives a payment state from a Stripe redirect, from the
 *  browser storage or from the order row, and it never assumes that an
 *  invoice exists because a checkout was started.
 *
 *  A cash-on-delivery invoice therefore starts out PENDING and only turns into
 *  PAID when the backend reports it - which happens after an administrator
 *  records the collected cash. The label of the payment state comes from the
 *  backend response, so the invoice can never disagree with the backend.
 *
 *  THE PDF IS NEVER GENERATED IN THE BROWSER
 *  ------------------------------------------
 *  The bytes are streamed through the authenticated API and handed to the
 *  browser as a temporary object URL, which is revoked as soon as the browser
 *  has taken the file. A response that is not a PDF is never downloaded as
 *  one.
 *
 *  The backend also reports a `downloadUrl`. It is deliberately NOT used and
 *  NOT stored here: the PDF is always read through the authenticated endpoint
 *  of this service, so no private storage location is ever exposed to the
 *  browser.
 * ============================================================================
 */
import api, { getApiErrorMessage } from './api';
import endpoints from './endpoints';
import { MEDICINE_PAYMENT_METHODS, ORDER_PAYMENT_LABELS, isCanonicalOrder, orderPaymentTone } from './orderService';

/**
 * The generation states of a medicine order invoice.
 *
 * They mirror the generation states of the backend invoice architecture. A
 * `completed` invoice is the only one that can be downloaded.
 */
export const ORDER_INVOICE_GENERATION_STATUSES = [
    'pending',
    'generating',
    'completed',
    'failed',
];

/**
 * The visible text of every generation state that is NOT `completed`.
 *
 * A `completed` invoice has no entry here, because it is shown with its
 * invoice number and the download action instead.
 */
export const ORDER_INVOICE_GENERATION_LABELS = {
    pending: 'Invoice being prepared',
    generating: 'Invoice being generated',
    failed: 'Invoice generation failed',
};

/**
 * True when the order may have an invoice at all.
 *
 * A LEGACY order predates the canonical lifecycle and has no `paymentMethod`,
 * so it is never asked for an invoice. A canonical order of an unsupported
 * payment method is skipped for the same reason.
 *
 * @param {object} order the order
 * @returns {boolean} true when the invoice metadata may be requested
 */
export const isOrderInvoiceEligible = (order = {}) =>
    isCanonicalOrder(order) && MEDICINE_PAYMENT_METHODS.includes(order.paymentMethod);

/**
 * True when the invoice PDF of the invoice may be downloaded.
 *
 * Only a COMPLETED invoice is downloadable, so a pending, generating or
 * failed invoice never exposes a download action.
 *
 * @param {object} invoice the normalised invoice
 * @returns {boolean} true when the invoice is ready
 */
export const isOrderInvoiceDownloadable = (invoice = {}) => invoice?.generationStatus === 'completed';

/**
 * Normalises one invoice of the backend.
 *
 * Only the fields the UI reads are kept. The response never carries a
 * storage key, a bucket or a storage URL into the frontend state, and the
 * frontend never invents one either.
 *
 * @param {object} payload the raw invoice
 * @returns {object} the normalised invoice
 */
export const normaliseOrderInvoice = (payload = {}) => ({
    invoiceId: payload.invoiceId || '',
    invoiceNumber: payload.invoiceNumber || '',
    orderId: payload.orderId || '',
    amountCents: Number.isInteger(payload.amountCents) ? payload.amountCents : null,
    total: typeof payload.total === 'string' ? payload.total : null,
    currency: payload.currency || '',
    paymentMethod: payload.paymentMethod || null,
    paymentStatus: payload.paymentStatus || null,
    paymentStatusLabel: typeof payload.paymentStatusLabel === 'string'
        ? payload.paymentStatusLabel
        : '',
    generationStatus: payload.generationStatus || '',
    generatedAt: payload.generatedAt || null,
    orderDate: payload.orderDate || null,
});

/**
 * The label of the payment state of an invoice.
 *
 * The label the BACKEND reported wins, because the backend owns the payment
 * state. The shared canonical mapping is the fallback for a state the
 * frontend does not know yet.
 *
 * @param {object} invoice the normalised invoice
 * @returns {string} the label the patient reads
 */
export const orderInvoicePaymentLabel = (invoice = {}) => {
    const backendLabel = String(invoice?.paymentStatusLabel || '').trim();
    if (backendLabel) return backendLabel;

    const status = invoice?.paymentStatus;
    if (status && ORDER_PAYMENT_LABELS[status]) return ORDER_PAYMENT_LABELS[status];

    return 'Unknown payment status';
};

/**
 * The semantic colour of the payment state of an invoice.
 *
 * The shared canonical mapping is reused, so an invoice and its order can
 * never show the same payment state under two different colours.
 *
 * @param {object} invoice the normalised invoice
 * @returns {string} the MUI tone name
 */
export const orderInvoicePaymentTone = (invoice = {}) => orderPaymentTone(invoice?.paymentStatus);

/**
 * The amount the invoice documents, as the patient reads it.
 *
 * The invoice carries its own amount snapshot, so it is read from the
 * invoice metadata and never from the order.
 *
 * @param {object} invoice the normalised invoice
 * @returns {string} the readable amount, or an empty string
 */
export const orderInvoiceAmountLabel = (invoice = {}) => {
    if (!invoice) return '';
    const currency = String(invoice.currency || 'usd').toUpperCase();
    if (Number.isInteger(invoice.amountCents)) {
        return `$${(invoice.amountCents / 100).toFixed(2)} ${currency}`;
    }
    if (typeof invoice.total === 'string' && invoice.total) {
        return `$${invoice.total} ${currency}`;
    }
    return '';
};

/**
 * Builds the file name of the downloaded invoice PDF.
 *
 * The invoice number is the number the BACKEND reported - it is never
 * formatted or shortened here. Only the characters that are safe in a file
 * name survive, so a hostile value can never turn into a path.
 *
 * @param {string} invoiceNumber the invoice number of the backend
 * @param {string} orderId the order id, used as the fallback
 * @returns {string} the file name
 */
export const buildOrderInvoiceFileName = (invoiceNumber, orderId) => {
    const raw = String(invoiceNumber || orderId || 'invoice');
    const safe = raw.replace(/[^a-zA-Z0-9._-]/g, '_');
    return `MediMart_Invoice_${safe}.pdf`;
};

/**
 * Normalises an Axios error of the invoice requests into a message that is
 * safe to show to a patient.
 *
 * The backend text itself is never shown: it can carry internal detail, and
 * it never explains what the patient can actually do next.
 *
 * @param {Error} error the rejected Axios error
 * @param {string} fallback the message to use when the error carries none
 * @returns {string} a message that is safe to render
 */
export const describeOrderInvoiceError = (
    error,
    fallback = 'The invoice could not be loaded. Please try again.'
) => {
    const status = error?.response?.status;

    if (status === 401) {
        return 'Your session has expired. Please sign in again to see the invoice.';
    }
    if (status === 403) {
        return 'You are not allowed to view this invoice.';
    }
    if (status === 404) {
        return 'No invoice is available for this order yet.';
    }
    if (status === 429) {
        return 'Too many invoice requests. Please wait a moment and try again.';
    }
    if (status >= 500) {
        return error?.userMessage
            || 'Our servers are having trouble right now. Please try again shortly.';
    }
    if (error?.code === 'ERR_NETWORK') {
        return 'Network error: unable to reach the server. Please check your connection.';
    }
    if (error?.code === 'ECONNABORTED') {
        return 'The request timed out. Please try again.';
    }

    return getApiErrorMessage(error, fallback);
};

/**
 * GET /orders/invoice/:orderId
 *
 * The metadata of the invoice of ONE medicine order.
 *
 * The backend enforces the ownership of the order, so an id in the browser is
 * never proof of ownership on its own.
 *
 * @param {string} orderId the order id
 * @returns {Promise<object>} the normalised invoice
 */
export const fetchOrderInvoice = async (orderId) => {
    const { data } = await api.get(endpoints.orderInvoice(orderId));
    return normaliseOrderInvoice(data);
};

/**
 * GET /orders/invoice/:orderId/download
 *
 * The generated invoice PDF of ONE medicine order.
 *
 * The request goes through the authenticated API client, so the PDF is never
 * fetched with an unauthenticated request and no private storage location is
 * ever opened.
 *
 * @param {string} orderId the order id
 * @returns {Promise<Blob>} the PDF bytes
 */
export const downloadOrderInvoice = async (orderId) => {
    const response = await api.get(endpoints.orderInvoiceDownload(orderId), { responseType: 'blob' });
    return response?.data;
};

const orderInvoiceService = {
    ORDER_INVOICE_GENERATION_STATUSES,
    ORDER_INVOICE_GENERATION_LABELS,
    isOrderInvoiceEligible,
    isOrderInvoiceDownloadable,
    normaliseOrderInvoice,
    orderInvoicePaymentLabel,
    orderInvoicePaymentTone,
    orderInvoiceAmountLabel,
    buildOrderInvoiceFileName,
    describeOrderInvoiceError,
    fetchOrderInvoice,
    downloadOrderInvoice,
};

export default orderInvoiceService;
