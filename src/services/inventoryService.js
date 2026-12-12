/**
 * ============================================================================
 *  Admin medicine inventory API service
 * ============================================================================
 *
 *  Verified backend contracts (backend/routes/catalog.js):
 *  - GET /medicine_info
 *      query: page, limit, search, minPrice, maxPrice, minExcellentReview,
 *             category, top_rated, sort
 *      response: { medicines, total, page, pages }
 *  - PATCH /medicine_info/:id/stock (Admin only)
 *      body: { operation: 'set', onHand, reason }
 *         or { operation: 'adjust', delta, reason }
 *      header: Idempotency-Key (required)
 *      response: { medicineId, operation, previousOnHand, previousReserved,
 *                  newOnHand, newReserved }
 *  - GET /admin/inventory/audit-history (Admin only)
 *      query: page, limit, medicineId?
 *      response: { auditLogs, total, page, pages }
 *
 *  IMPORTANT ACCOUNTING CONTRACT
 *  ------------------------------
 *  The backend model and inventory service define `onHand` as the VERIFIED,
 *  UNRESERVED quantity (the quantity still available to order). `reservedStock`
 *  is the quantity committed to an order. The physical total is therefore
 *  `onHand + reservedStock`.
 *
 *  Manual Admin operations change `onHand` ONLY. The request body never
 *  accepts `reservedStock`, and the backend computes its own idempotency
 *  fingerprint from the authenticated actor and the operation payload.
 * ============================================================================
 */
import api, { getApiErrorMessage } from './api';
import endpoints from './endpoints';

/** The page size used by the Admin inventory table. */
export const INVENTORY_PAGE_SIZE = 10;

/** The page size used by the Admin inventory audit history. */
export const INVENTORY_AUDIT_PAGE_SIZE = 20;

/** The two manual stock operations accepted by the backend. */
export const INVENTORY_STOCK_OPERATIONS = {
    SET: 'set',
    ADJUST: 'adjust',
};

/** The sort options supported by the verified catalogue endpoint. */
export const INVENTORY_SORT_OPTIONS = [
    { value: '', label: 'Default order' },
    { value: 'price-asc', label: 'Price: Low to High' },
    { value: 'price-desc', label: 'Price: High to Low' },
    { value: 'review-desc', label: 'Best Reviews' },
];

/** The text shown whenever a stock quantity has not been verified. */
export const UNKNOWN_STOCK_LABEL = 'Unknown stock';

/**
 * True only for a verified, whole, non-negative stock quantity.
 *
 * `null`, `undefined`, negative values, fractions and non-numbers are all
 * unknown. They are never silently converted to zero.
 */
export const isKnownStockQuantity = (value) =>
    Number.isInteger(value) && value >= 0;

/**
 * Formats one inventory quantity without inventing a value.
 *
 * @param {*} value the quantity returned by the backend
 * @returns {string} the exact number, or "Unknown stock"
 */
export const formatStockQuantity = (value) =>
    isKnownStockQuantity(value) ? String(value) : UNKNOWN_STOCK_LABEL;

/**
 * Reads the inventory quantities of one medicine using the CURRENT backend
 * accounting model.
 *
 * - `available` is the verified `onHand` value.
 * - `reserved` is `reservedStock`.
 * - `physical` is `onHand + reservedStock`, and is unknown when `onHand` is
 *   unknown because the physical total cannot be calculated safely.
 *
 * @param {object} medicine a raw medicine document
 * @returns {{available: number|null, reserved: number|null,
 *   physical: number|null, hasUnknownStock: boolean}}
 */
export const getInventorySnapshot = (medicine = {}) => {
    const available = isKnownStockQuantity(medicine.onHand) ? medicine.onHand : null;
    const reserved = isKnownStockQuantity(medicine.reservedStock)
        ? medicine.reservedStock
        : null;
    const physical = available !== null && reserved !== null
        ? available + reserved
        : null;

    return {
        available,
        reserved,
        physical,
        hasUnknownStock: available === null,
    };
};

/** The stock error codes returned by the backend. */
export const INVENTORY_ERROR_CODES = {
    MEDICINE_MISSING: 'stock/medicine-missing',
    UNKNOWN: 'stock/unknown',
    INSUFFICIENT: 'stock/insufficient',
    NEGATIVE: 'stock/negative',
    CHANGED: 'stock/changed',
    IDEMPOTENCY_CONFLICT: 'stock/idempotency-conflict',
    INVALID_IDEMPOTENCY_KEY: 'stock/invalid-idempotency-key',
    COMMIT_UNKNOWN: 'stock/commit-unknown',
};

/** User-facing explanations for the stock errors an administrator can act on. */
const INVENTORY_ERROR_MESSAGES = {
    [INVENTORY_ERROR_CODES.MEDICINE_MISSING]: 'This medicine could not be found.',
    [INVENTORY_ERROR_CODES.UNKNOWN]:
        'The available stock must be verified with a set operation before it can be adjusted.',
    [INVENTORY_ERROR_CODES.INSUFFICIENT]: 'There is not enough available stock for this operation.',
    [INVENTORY_ERROR_CODES.NEGATIVE]: 'This adjustment would make the available stock negative.',
    [INVENTORY_ERROR_CODES.CHANGED]:
        'The stock changed while the operation was being applied. Refresh the inventory and try again.',
    [INVENTORY_ERROR_CODES.IDEMPOTENCY_CONFLICT]:
        'This idempotency key was already used for a different stock operation. Abandon the pending operation and start again.',
    [INVENTORY_ERROR_CODES.INVALID_IDEMPOTENCY_KEY]:
        'The stock operation could not be prepared. Please try again.',
    [INVENTORY_ERROR_CODES.COMMIT_UNKNOWN]:
        'The stock operation could not be confirmed. Retry the same operation safely.',
};

/**
 * Normalises an inventory error into a message that is safe to display.
 */
export const describeInventoryError = (
    error,
    fallback = 'We could not load the medicine inventory. Please try again.'
) => {
    const code = error?.response?.data?.code;
    if (code && INVENTORY_ERROR_MESSAGES[code]) {
        return INVENTORY_ERROR_MESSAGES[code];
    }
    if (error?.code === 'inventory/pending-operation-conflict') {
        return INVENTORY_ERROR_MESSAGES[INVENTORY_ERROR_CODES.IDEMPOTENCY_CONFLICT];
    }
    return getApiErrorMessage(error, fallback);
};

/**
 * True when a failed stock request may have reached the backend.
 *
 * A timeout, a dropped connection and a server error leave the outcome
 * uncertain. The caller must retry the SAME operation with its existing key.
 */
export const isAmbiguousInventoryError = (error) => {
    if (error?.code === 'inventory/pending-operation-conflict') return false;
    const status = error?.response?.status;
    if (!status) return true;
    return status >= 500;
};

/**
 * GET /medicine_info
 *
 * Loads the medicines and their inventory fields using the catalogue's
 * verified pagination, search and sorting contract.
 *
 * @param {{search?: string, sort?: string, page?: number, limit?: number}} options
 * @returns {Promise<{medicines: object[], total: number, page: number, pages: number}>}
 */
export const getMedicineInventory = async ({
    search = '',
    sort = '',
    page = 1,
    limit = INVENTORY_PAGE_SIZE,
} = {}) => {
    const { data } = await api.get(endpoints.medicines, {
        params: {
            search: search.trim(),
            sort,
            page,
            limit,
        },
    });

    return {
        medicines: Array.isArray(data?.medicines) ? data.medicines : [],
        total: Number.isFinite(Number(data?.total)) ? Number(data.total) : 0,
        page: Number.isFinite(Number(data?.page)) ? Number(data.page) : page,
        // MUI's Pagination cannot use a count below one. The control is hidden
        // when there are no results, so one is a safe presentational fallback.
        pages: Number.isFinite(Number(data?.pages)) && Number(data.pages) > 0
            ? Number(data.pages)
            : 1,
    };
};

/**
 * GET /medicine_info/:id
 *
 * Reads the current inventory values of one medicine. This is used to resume
 * a pending stock operation after a page refresh without relying on stale
 * values that were saved in the browser.
 */
export const getMedicineInventoryItem = async (medicineId) => {
    const { data } = await api.get(endpoints.medicineById(medicineId));
    return data || {};
};

/* =========================================================================
 *  Manual stock operations
 * ====================================================================== */

/**
 * Builds the request body of a manual stock operation.
 *
 * Only the fields accepted by the backend are included. In particular,
 * `reservedStock` and any client-computed fingerprint are never sent.
 */
export const buildStockOperationRequest = ({
    operation,
    onHand,
    delta,
    reason = '',
} = {}) => {
    const body = { operation, reason: String(reason).trim() };
    if (operation === INVENTORY_STOCK_OPERATIONS.SET) {
        body.onHand = onHand;
    } else if (operation === INVENTORY_STOCK_OPERATIONS.ADJUST) {
        body.delta = delta;
    }
    return body;
};

/** Normalises the successful response of a manual stock operation. */
export const normaliseStockOperationResult = (payload = {}) => ({
    medicineId: payload.medicineId || '',
    operation: payload.operation || '',
    previousOnHand: Number.isInteger(payload.previousOnHand)
        ? payload.previousOnHand
        : null,
    previousReserved: Number.isInteger(payload.previousReserved)
        ? payload.previousReserved
        : null,
    newOnHand: Number.isInteger(payload.newOnHand) ? payload.newOnHand : null,
    newReserved: Number.isInteger(payload.newReserved) ? payload.newReserved : null,
});

/**
 * PATCH /medicine_info/:id/stock
 *
 * The `Idempotency-Key` header is mandatory for every manual operation.
 * The caller owns the key lifecycle so an uncertain retry can reuse it.
 */
export const updateMedicineStock = async ({
    medicineId,
    operation,
    onHand,
    delta,
    reason,
    idempotencyKey,
} = {}) => {
    if (!medicineId) throw new Error('A medicine id is required.');
    if (!idempotencyKey) throw new Error('An idempotency key is required.');

    const { data } = await api.patch(
        endpoints.medicineStock(medicineId),
        buildStockOperationRequest({ operation, onHand, delta, reason }),
        { headers: { 'Idempotency-Key': idempotencyKey } }
    );

    return normaliseStockOperationResult(data);
};

/* =========================================================================
 *  The pending manual stock operation store
 * ====================================================================== */

const INVENTORY_OPERATION_STORAGE_KEY = 'mediMart:pendingInventoryOperations';

// The in-memory map keeps the key stable for retries even when a browser
// blocks sessionStorage. sessionStorage additionally preserves it across a
// page refresh when storage is available.
const memoryPendingOperations = new Map();

const readPendingOperationMap = () => {
    let parsed = {};
    try {
        const raw = window.sessionStorage.getItem(INVENTORY_OPERATION_STORAGE_KEY);
        if (raw) {
            const value = JSON.parse(raw);
            if (value && typeof value === 'object' && !Array.isArray(value)) {
                parsed = value;
            }
        }
    } catch (error) {
        parsed = {};
    }
    memoryPendingOperations.forEach((operation, actorId) => {
        parsed[actorId] = operation;
    });
    return parsed;
};

/**
 * Reads the pending manual stock operation of one administrator.
 *
 * The actor scope is part of the stored record because the backend scopes its
 * idempotency key to the authenticated administrator. A different admin can
 * therefore never inherit somebody else's pending key in a shared browser.
 */
export const readPendingStockOperation = (actorId = '') => {
    const map = readPendingOperationMap();
    if (actorId) return map[actorId] || null;

    // A no-actor read is only useful to the Admin page while it is discovering
    // the current actor. It returns the most recently stored operation.
    const entries = Object.values(map);
    return entries.length ? entries[entries.length - 1] : null;
};

/** Stores a pending manual stock operation and its idempotency key. */
export const writePendingStockOperation = (operation = {}) => {
    const actorId = operation.actorId || 'unknown-admin';
    const map = readPendingOperationMap();
    map[actorId] = operation;
    memoryPendingOperations.set(actorId, operation);
    try {
        window.sessionStorage.setItem(
            INVENTORY_OPERATION_STORAGE_KEY,
            JSON.stringify(map)
        );
    } catch (error) {
        // The operation can still be retried in memory when storage is blocked.
    }
    return operation;
};

/** Removes one administrator's pending operation after success or abandonment. */
export const clearPendingStockOperation = (actorId = '') => {
    if (!actorId) return;
    const map = readPendingOperationMap();
    delete map[actorId];
    memoryPendingOperations.delete(actorId);
    try {
        if (Object.keys(map).length) {
            window.sessionStorage.setItem(
                INVENTORY_OPERATION_STORAGE_KEY,
                JSON.stringify(map)
            );
        } else {
            window.sessionStorage.removeItem(INVENTORY_OPERATION_STORAGE_KEY);
        }
    } catch (error) {
        // There is simply no stored operation any more.
    }
};

/**
 * Creates a unique idempotency key for one NEW intentional stock operation.
 *
 * The key is 8-200 printable characters, as required by the backend. The
 * browser's crypto API is preferred; the fallback remains contract-valid.
 */
export const createStockOperationIdempotencyKey = () => {
    if (window.crypto?.randomUUID) {
        return `medimart-inventory-${window.crypto.randomUUID()}`;
    }
    return `medimart-inventory-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 12)}`;
};

/**
 * Builds the local scope of a manual stock operation.
 *
 * This scope is local ONLY. It is never sent to the backend: the backend
 * computes its own payload fingerprint from the authenticated actor and the
 * verified request.
 */
export const buildStockOperationScope = ({
    actorId = '',
    medicineId = '',
    operation = '',
    onHand,
    delta,
    reason = '',
} = {}) => [
    actorId,
    medicineId,
    operation,
    operation === INVENTORY_STOCK_OPERATIONS.SET ? String(onHand) : String(delta),
    String(reason).trim(),
].join('::');

/**
 * Returns the idempotency key for a manual stock operation.
 *
 * A retry of the SAME pending operation reuses its key. A materially
 * different operation never reuses it. Once a pending operation exists for
 * the actor, a different operation must be explicitly abandoned first so an
 * uncertain operation can never be replaced by a new key.
 */
export const resolveStockOperationIdempotencyKey = (operation = {}) => {
    const scope = buildStockOperationScope(operation);
    const pending = readPendingStockOperation(operation.actorId);

    if (pending) {
        if (pending.scope === scope && pending.idempotencyKey) {
            return pending.idempotencyKey;
        }
        const error = new Error(
            'A different stock operation is still pending. Abandon it before starting another one.'
        );
        error.code = 'inventory/pending-operation-conflict';
        throw error;
    }

    const idempotencyKey = createStockOperationIdempotencyKey();
    // It is uncertain from the moment the request starts: a refresh can happen
    // before the response arrives. A definite failure updates this flag.
    writePendingStockOperation({ ...operation, scope, idempotencyKey, uncertain: true });
    return idempotencyKey;
};

/* =========================================================================
 *  Inventory audit history
 * ====================================================================== */

/**
 * Normalises one audit record.
 *
 * The backend returns the actor id and role (it does not populate an actor
 * profile), so the UI reports exactly those values and never invents a name.
 */
export const normaliseInventoryAuditLog = (payload = {}) => ({
    _id: payload._id || '',
    medicineId: payload.medicineId || '',
    action: payload.action || '',
    reason: payload.reason || '',
    previousOnHand: Number.isInteger(payload.previousOnHand)
        ? payload.previousOnHand
        : null,
    previousReserved: Number.isInteger(payload.previousReserved)
        ? payload.previousReserved
        : null,
    newOnHand: Number.isInteger(payload.newOnHand) ? payload.newOnHand : null,
    newReserved: Number.isInteger(payload.newReserved) ? payload.newReserved : null,
    quantityDelta: Number.isInteger(payload.quantityDelta) ? payload.quantityDelta : null,
    actorId: payload.actorId || '',
    actorRole: payload.actorRole || '',
    occurredAt: payload.occurredAt || null,
});

/**
 * GET /admin/inventory/audit-history
 *
 * The backend already returns the records newest-first. The service preserves
 * that order and supports its optional `medicineId` filter.
 */
export const getInventoryAuditHistory = async ({
    medicineId = '',
    page = 1,
    limit = INVENTORY_AUDIT_PAGE_SIZE,
} = {}) => {
    const params = { page, limit };
    if (medicineId) params.medicineId = medicineId;

    const { data } = await api.get(endpoints.inventoryAuditHistory, { params });
    const logs = Array.isArray(data?.auditLogs) ? data.auditLogs : [];

    return {
        auditLogs: logs.map(normaliseInventoryAuditLog),
        total: Number.isFinite(Number(data?.total)) ? Number(data.total) : 0,
        page: Number.isFinite(Number(data?.page)) ? Number(data.page) : page,
        pages: Number.isFinite(Number(data?.pages)) && Number(data.pages) > 0
            ? Number(data.pages)
            : 1,
    };
};

const inventoryService = {
    INVENTORY_PAGE_SIZE,
    INVENTORY_AUDIT_PAGE_SIZE,
    INVENTORY_SORT_OPTIONS,
    INVENTORY_STOCK_OPERATIONS,
    INVENTORY_ERROR_CODES,
    UNKNOWN_STOCK_LABEL,
    isKnownStockQuantity,
    formatStockQuantity,
    getInventorySnapshot,
    getMedicineInventory,
    getMedicineInventoryItem,
    describeInventoryError,
    isAmbiguousInventoryError,
    buildStockOperationRequest,
    normaliseStockOperationResult,
    updateMedicineStock,
    readPendingStockOperation,
    writePendingStockOperation,
    clearPendingStockOperation,
    createStockOperationIdempotencyKey,
    buildStockOperationScope,
    resolveStockOperationIdempotencyKey,
    normaliseInventoryAuditLog,
    getInventoryAuditHistory,
};

export default inventoryService;
