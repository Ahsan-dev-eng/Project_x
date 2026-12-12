import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ManageInventory from './ManageInventory';
import AdminRoute from '../../../Shared/AdminRoute/AdminRoute';
import { getMedicineInventory } from '../../../../services/inventoryService';

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => ({
    __esModule: true,
    Navigate: ({ to, state }) => {
        mockNavigate(to, state);
        return null;
    },
    useLocation: () => ({
        pathname: '/dashboard/manageinventory',
        search: '',
        hash: '',
        state: undefined,
    }),
    useNavigate: () => mockNavigate,
}));

const mockUseAuth = jest.fn();

jest.mock('../../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: (...args) => mockUseAuth(...args),
}));

jest.mock('../../../../services/inventoryService', () => ({
    __esModule: true,
    getMedicineInventory: jest.fn(),
    getMedicineInventoryItem: jest.fn(),
    readPendingStockOperation: jest.fn(() => null),
    clearPendingStockOperation: jest.fn(),
    resolveStockOperationIdempotencyKey: jest.fn(() => 'medimart-inventory-test-key'),
    updateMedicineStock: jest.fn(),
    isAmbiguousInventoryError: jest.fn(() => false),
    writePendingStockOperation: jest.fn(),
    describeInventoryError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    formatStockQuantity: (value) =>
        Number.isInteger(value) && value >= 0 ? String(value) : 'Unknown stock',
    getInventorySnapshot: (medicine = {}) => {
        const known = (value) => Number.isInteger(value) && value >= 0;
        const available = known(medicine.onHand) ? medicine.onHand : null;
        const reserved = known(medicine.reservedStock) ? medicine.reservedStock : null;
        return {
            available,
            reserved,
            physical: available !== null && reserved !== null ? available + reserved : null,
            hasUnknownStock: available === null,
        };
    },
    INVENTORY_PAGE_SIZE: 10,
    INVENTORY_SORT_OPTIONS: [
        { value: '', label: 'Default order' },
        { value: 'price-asc', label: 'Price: Low to High' },
    ],
    UNKNOWN_STOCK_LABEL: 'Unknown stock',
    INVENTORY_ERROR_CODES: {},
    INVENTORY_AUDIT_PAGE_SIZE: 20,
    INVENTORY_STOCK_OPERATIONS: { SET: 'set', ADJUST: 'adjust' },
    getInventoryAuditHistory: jest.fn(() => Promise.resolve({
        auditLogs: [],
        total: 0,
        page: 1,
        pages: 1,
    })),
}));

const inventoryResult = (medicines, overrides = {}) => ({
    medicines,
    total: medicines.length,
    page: 1,
    pages: 1,
    ...overrides,
});

const medicine = (overrides = {}) => ({
    _id: 'medicine-1',
    medicine_name: 'Verified Medicine',
    category: 'Pain Relief',
    onHand: 8,
    reservedStock: 3,
    ...overrides,
});

const renderPage = () => render(<ManageInventory />);
const table = () => screen.getByRole('table', { name: /medicine inventory table/i });
const rows = () => within(table()).getAllByRole('row').slice(1);

beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({
        admin: true,
        user: { email: 'admin@example.com' },
        isLoading: false,
    });
});

describe('ManageInventory rendering', () => {
    test('loads and renders the inventory data', async () => {
        getMedicineInventory.mockResolvedValue(inventoryResult([medicine()]));

        renderPage();

        expect(screen.getByRole('status')).toHaveTextContent('Loading medicine inventory…');

        expect(await screen.findByRole('table', { name: /medicine inventory table/i })).toBeInTheDocument();
        expect(screen.getByText('Verified Medicine')).toBeInTheDocument();
        expect(screen.getByText('Medicine Inventory (1)')).toBeInTheDocument();
        expect(getMedicineInventory).toHaveBeenCalledTimes(1);
    });

    test('renders known available, reserved and physical quantities', async () => {
        getMedicineInventory.mockResolvedValue(inventoryResult([medicine()]));

        renderPage();
        await screen.findByRole('table', { name: /medicine inventory table/i });

        const [row] = rows();
        expect(within(row).getByText('8')).toBeInTheDocument();
        expect(within(row).getByText('3')).toBeInTheDocument();
        expect(within(row).getByText('11')).toBeInTheDocument();
        expect(within(row).getByText('Available')).toBeInTheDocument();
    });

    test('renders null onHand as Unknown stock, never as zero', async () => {
        getMedicineInventory.mockResolvedValue(inventoryResult([
            medicine({ onHand: null, reservedStock: 0 }),
        ]));

        renderPage();
        await screen.findByRole('table', { name: /medicine inventory table/i });

        const [row] = rows();
        expect(within(row).getAllByText('Unknown stock')).toHaveLength(3);
        expect(within(row).queryByText('Out of stock')).not.toBeInTheDocument();
    });

    test('handles a verified zero available quantity correctly', async () => {
        getMedicineInventory.mockResolvedValue(inventoryResult([
            medicine({ onHand: 0, reservedStock: 2 }),
        ]));

        renderPage();
        await screen.findByRole('table', { name: /medicine inventory table/i });

        const [row] = rows();
        expect(within(row).getByText('Out of stock')).toBeInTheDocument();
        expect(within(row).getAllByText('2')).toHaveLength(2);
        expect(within(row).queryByText('Unknown stock')).not.toBeInTheDocument();
    });
});

describe('ManageInventory states', () => {
    test('shows an empty state when the catalogue has no medicines', async () => {
        getMedicineInventory.mockResolvedValue(inventoryResult([]));

        renderPage();

        expect(await screen.findByText('No medicines found')).toBeInTheDocument();
        expect(screen.queryByRole('table', { name: /medicine inventory table/i })).not.toBeInTheDocument();
    });

    test('shows an error and retries without displaying fabricated stock', async () => {
        getMedicineInventory
            .mockRejectedValueOnce({
                response: { status: 500, data: { error: 'Error fetching medicines' } },
            })
            .mockResolvedValueOnce(inventoryResult([medicine()]));

        renderPage();

        expect(await screen.findByText('Error fetching medicines')).toBeInTheDocument();
        expect(screen.queryByText('Verified Medicine')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));

        expect(await screen.findByText('Verified Medicine')).toBeInTheDocument();
        expect(getMedicineInventory).toHaveBeenCalledTimes(2);
    });

    test('reloads the inventory when Refresh is used', async () => {
        getMedicineInventory
            .mockResolvedValueOnce(inventoryResult([medicine()]))
            .mockResolvedValueOnce(inventoryResult([
                medicine({ _id: 'medicine-2', medicine_name: 'Refreshed Medicine' }),
            ]));

        renderPage();
        await screen.findByRole('table', { name: /medicine inventory table/i });

        fireEvent.click(screen.getByRole('button', { name: /^refresh$/i }));

        expect(await screen.findByText('Refreshed Medicine')).toBeInTheDocument();
        expect(getMedicineInventory).toHaveBeenCalledTimes(2);
    });
});

describe('ManageInventory management scope', () => {
    test('exposes the available-stock action and the audit history without a reserved-stock editor', async () => {
        getMedicineInventory.mockResolvedValue(inventoryResult([medicine()]));

        renderPage();
        await screen.findByRole('table', { name: /medicine inventory table/i });

        expect(screen.getByRole('button', { name: /update stock for verified medicine/i })).toBeInTheDocument();
        expect(screen.getByText(/inventory audit history/i)).toBeInTheDocument();
        expect(screen.queryByRole('textbox', { name: /reserved stock/i })).not.toBeInTheDocument();
    });
});

describe('ManageInventory access control', () => {
    test('does not request inventory for a non-admin account', async () => {
        mockUseAuth.mockReturnValue({
            admin: false,
            user: { email: 'user@example.com' },
            isLoading: false,
        });

        renderPage();

        await waitFor(() => expect(getMedicineInventory).not.toHaveBeenCalled());
        expect(screen.queryByRole('table', { name: /medicine inventory table/i })).not.toBeInTheDocument();
    });

    test('is guarded by the shared AdminRoute, which rejects a non-admin', async () => {
        mockUseAuth.mockReturnValue({
            admin: false,
            user: { email: 'user@example.com' },
            isLoading: false,
        });

        render(
            <AdminRoute>
                <ManageInventory />
            </AdminRoute>
        );

        expect(mockNavigate).toHaveBeenCalledWith('/', expect.anything());
        expect(getMedicineInventory).not.toHaveBeenCalled();
        expect(screen.queryByRole('table', { name: /medicine inventory table/i })).not.toBeInTheDocument();
    });

    test('renders for an admin account through the shared AdminRoute', async () => {
        getMedicineInventory.mockResolvedValue(inventoryResult([medicine()]));

        render(
            <AdminRoute>
                <ManageInventory />
            </AdminRoute>
        );

        expect(
            await screen.findByRole('table', { name: /medicine inventory table/i })
        ).toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
    });
});

