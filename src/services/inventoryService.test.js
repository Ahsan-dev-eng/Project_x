import api from './api';
import endpoints from './endpoints';
import inventoryService, {
    INVENTORY_PAGE_SIZE,
    UNKNOWN_STOCK_LABEL,
    clearPendingStockOperation,
    formatStockQuantity,
    getInventoryAuditHistory,
    getInventorySnapshot,
    getMedicineInventory,
    resolveStockOperationIdempotencyKey,
    updateMedicineStock,
} from './inventoryService';

jest.mock('./api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        patch: jest.fn(),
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
    window.sessionStorage.clear();
    clearPendingStockOperation('admin-1');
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

describe('manual stock operations', () => {
    test('sends only the accepted body and the required Idempotency-Key header', async () => {
        api.patch.mockResolvedValue({
            data: {
                medicineId: 'medicine-1',
                operation: 'adjust',
                previousOnHand: 8,
                previousReserved: 3,
                newOnHand: 6,
                newReserved: 3,
            },
        });

        const result = await updateMedicineStock({
            medicineId: 'medicine-1',
            operation: 'adjust',
            delta: -2,
            reason: 'Damaged units',
            idempotencyKey: 'medimart-inventory-test-key',
            reservedStock: 999,
        });

        expect(api.patch).toHaveBeenCalledWith(
            '/medicine_info/medicine-1/stock',
            { operation: 'adjust', delta: -2, reason: 'Damaged units' },
            { headers: { 'Idempotency-Key': 'medimart-inventory-test-key' } }
        );
        expect(result.newOnHand).toBe(6);
        expect(result.newReserved).toBe(3);
    });

    test('reuses the same key when the same operation is retried', () => {
        const operation = {
            actorId: 'admin-1',
            medicineId: 'medicine-1',
            operation: 'adjust',
            delta: -2,
            reason: 'Damaged units',
        };

        const firstKey = resolveStockOperationIdempotencyKey(operation);
        const retryKey = resolveStockOperationIdempotencyKey(operation);

        expect(retryKey).toBe(firstKey);
    });

    test('requires a different operation to be explicitly abandoned first', () => {
        const operation = {
            actorId: 'admin-1',
            medicineId: 'medicine-1',
            operation: 'adjust',
            delta: -2,
            reason: 'Damaged units',
        };
        const firstKey = resolveStockOperationIdempotencyKey(operation);

        expect(() => resolveStockOperationIdempotencyKey({
            ...operation,
            delta: -1,
        })).toThrow(/pending/i);

        clearPendingStockOperation('admin-1');
        const newKey = resolveStockOperationIdempotencyKey({
            ...operation,
            delta: -1,
        });
        expect(newKey).not.toBe(firstKey);
    });
});

describe('inventory audit history', () => {
    test('uses the backend pagination and optional medicine filter contract', async () => {
        api.get.mockResolvedValue({
            data: {
                auditLogs: [{
                    _id: 'audit-1',
                    medicineId: 'medicine-1',
                    action: 'adjust',
                    reason: 'Damaged units',
                    previousOnHand: 8,
                    previousReserved: 3,
                    newOnHand: 6,
                    newReserved: 3,
                    quantityDelta: -2,
                    actorId: 'admin-1',
                    actorRole: 'Admin',
                    occurredAt: '2026-11-12T10:00:00.000Z',
                }],
                total: 1,
                page: 2,
                pages: 3,
            },
        });

        const result = await getInventoryAuditHistory({
            medicineId: 'medicine-1',
            page: 2,
            limit: 20,
        });

        expect(api.get).toHaveBeenCalledWith('/admin/inventory/audit-history', {
            params: { page: 2, limit: 20, medicineId: 'medicine-1' },
        });
        expect(result.auditLogs[0].quantityDelta).toBe(-2);
        expect(result.auditLogs[0].actorRole).toBe('Admin');
    });
});

describe('inventory service surface', () => {
    test('exposes the Admin stock and audit-history operations', () => {
        expect(typeof inventoryService.updateMedicineStock).toBe('function');
        expect(typeof inventoryService.getInventoryAuditHistory).toBe('function');
        expect(typeof inventoryService.resolveStockOperationIdempotencyKey).toBe('function');
    });
});
