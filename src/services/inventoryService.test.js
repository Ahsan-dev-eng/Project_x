import api from './api';
import endpoints from './endpoints';
import inventoryService, {
    INVENTORY_PAGE_SIZE,
    UNKNOWN_STOCK_LABEL,
    formatStockQuantity,
    getInventorySnapshot,
    getMedicineInventory,
} from './inventoryService';

jest.mock('./api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
    },
    getApiErrorMessage: (error, fallback = 'Something went wrong. Please try again.') =>
        error?.userMessage || error?.response?.data?.error || error?.message || fallback,
}));

const inventoryResponse = (overrides = {}) => ({
    medicines: [
        {
            _id: 'medicine-1',
            medicine_name: 'Verified Medicine',
            onHand: 8,
            reservedStock: 3,
        },
    ],
    total: 1,
    page: 1,
    pages: 1,
    ...overrides,
});

beforeEach(() => {
    jest.clearAllMocks();
});

describe('getMedicineInventory', () => {
    test('uses the verified catalogue endpoint and query contract', async () => {
        api.get.mockResolvedValue({ data: inventoryResponse() });

        const result = await getMedicineInventory({
            search: '  verified  ',
            sort: 'price-asc',
            page: 2,
            limit: 25,
        });

        expect(api.get).toHaveBeenCalledWith(endpoints.medicines, {
            params: {
                search: 'verified',
                sort: 'price-asc',
                page: 2,
                limit: 25,
            },
        });
        expect(result).toEqual({
            medicines: inventoryResponse().medicines,
            total: 1,
            page: 1,
            pages: 1,
        });
    });

    test('uses the shared Admin inventory page size by default', async () => {
        api.get.mockResolvedValue({ data: inventoryResponse() });

        await getMedicineInventory();

        expect(api.get).toHaveBeenCalledWith(endpoints.medicines, {
            params: {
                search: '',
                sort: '',
                page: 1,
                limit: INVENTORY_PAGE_SIZE,
            },
        });
    });

    test('normalises an unexpected payload to an empty inventory list', async () => {
        api.get.mockResolvedValue({ data: {} });

        await expect(getMedicineInventory()).resolves.toEqual({
            medicines: [],
            total: 0,
            page: 1,
            pages: 1,
        });
    });

    test('propagates request failures without inventing stock data', async () => {
        const error = {
            response: { status: 500, data: { error: 'Error fetching medicines' } },
        };
        api.get.mockRejectedValue(error);

        await expect(getMedicineInventory()).rejects.toBe(error);
    });
});

describe('inventory quantity helpers', () => {
    test('keeps unknown onHand as unknown instead of zero', () => {
        const snapshot = getInventorySnapshot({
            onHand: null,
            reservedStock: 0,
        });

        expect(snapshot).toEqual({
            available: null,
            reserved: 0,
            physical: null,
            hasUnknownStock: true,
        });
        expect(formatStockQuantity(snapshot.available)).toBe(UNKNOWN_STOCK_LABEL);
        expect(formatStockQuantity(snapshot.available)).not.toBe('0');
    });

    test('uses the current backend accounting model for known stock', () => {
        expect(getInventorySnapshot({ onHand: 8, reservedStock: 3 })).toEqual({
            available: 8,
            reserved: 3,
            physical: 11,
            hasUnknownStock: false,
        });
    });

    test('handles a verified zero available quantity correctly', () => {
        expect(getInventorySnapshot({ onHand: 0, reservedStock: 2 })).toEqual({
            available: 0,
            reserved: 2,
            physical: 2,
            hasUnknownStock: false,
        });
        expect(formatStockQuantity(0)).toBe('0');
    });

    test('treats absent and invalid quantities as unknown', () => {
        [undefined, -1, 1.5, '4'].forEach((value) => {
            expect(formatStockQuantity(value)).toBe(UNKNOWN_STOCK_LABEL);
        });
    });
});

describe('inventory service surface', () => {
    test('exposes no stock mutation or audit-history operation', () => {
        expect(inventoryService).not.toHaveProperty('updateStock');
        expect(inventoryService).not.toHaveProperty('adjustStock');
        expect(inventoryService).not.toHaveProperty('getInventoryAuditHistory');
    });
});
