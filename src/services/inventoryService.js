/**
 * ============================================================================
 *  Admin medicine inventory — read-only API service
 * ============================================================================
 *
 *  The backend does not currently expose an Admin inventory endpoint. The
 *  catalogue endpoint `GET /medicine_info` is the only verified endpoint that
 *  returns the medicine inventory fields, so this service reuses it through the
 *  shared Axios client.
 *
 *  Verified backend contract (backend/routes/catalog.js):
 *  - GET /medicine_info
 *  - query: page, limit, search, minPrice, maxPrice, minExcellentReview,
 *           category, top_rated, sort
 *  - sort: price-asc, price-desc, review-desc
 *  - response: { medicines, total, page, pages }
 *  - errors: 400 { error, errors? } or 500 { error }
 *
 *  IMPORTANT ACCOUNTING CONTRACT
 *  ------------------------------
 *  The current backend model and inventory service define `onHand` as the
 *  VERIFIED, UNRESERVED quantity (the quantity still available to order).
 *  `reservedStock` is the quantity committed to an order. The physical total is
 *  therefore `onHand + reservedStock`.
 *
 *  This service deliberately does not expose a stock mutation or an audit
 *  history request: no such Admin endpoint exists in the current backend.
 * ============================================================================
 */
import api, { getApiErrorMessage } from './api';
import endpoints from './endpoints';

/** The page size used by the Admin inventory table. */
export const INVENTORY_PAGE_SIZE = 10;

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

/**
 * Normalises an inventory error into a message that is safe to display.
 */
export const describeInventoryError = (
    error,
    fallback = 'We could not load the medicine inventory. Please try again.'
) => getApiErrorMessage(error, fallback);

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

const inventoryService = {
    INVENTORY_PAGE_SIZE,
    INVENTORY_SORT_OPTIONS,
    UNKNOWN_STOCK_LABEL,
    isKnownStockQuantity,
    formatStockQuantity,
    getInventorySnapshot,
    getMedicineInventory,
    describeInventoryError,
};

export default inventoryService;
