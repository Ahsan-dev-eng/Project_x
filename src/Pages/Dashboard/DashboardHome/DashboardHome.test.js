import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';
import DashboardHome from './DashboardHome';

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({
        user: { email: 'admin@example.com', displayName: 'Admin User' },
        admin: true,
        token: 'admin-token',
        isLoading: false,
    }),
}));

jest.mock('../../../services/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
    },
}));

jest.mock('@mui/x-charts/PieChart', () => ({
    PieChart: () => null,
}));

const renderDashboard = () =>
    render(
        <MemoryRouter>
            <DashboardHome />
        </MemoryRouter>
    );

const mockDashboardResponses = (revenueData) => {
    api.get.mockImplementation((url) => {
        const responses = {
            [endpoints.orders]: {
                data: { orders: [], total: 0 },
            },
            [endpoints.statsRevenue]: { data: revenueData },
            [endpoints.statsTotalSales]: { data: { totalSales: 8 } },
            [endpoints.statsTopProducts]: {
                data: [{ medicineName: 'Aspirin', totalQuantity: 5, price: 2.5 }],
            },
            [endpoints.statsTotalUsers]: { data: { totalUsers: 9 } },
        };

        return Promise.resolve(responses[url]);
    });
};

beforeEach(() => {
    jest.clearAllMocks();
    mockDashboardResponses({
        revenue: 62.84,
        medicineRevenue: {
            paidRevenue: 12.34,
            pendingCODCollection: 10,
        },
        appointmentRevenue: {
            paidRevenue: 50.5,
        },
        totalRevenue: 62.84,
    });
});

describe('DashboardHome business metrics', () => {
    test('displays paid medicine revenue separately from pending COD collection', async () => {
        renderDashboard();

        const medicineSales = await screen.findByRole('group', { name: 'Medicine Sales' });
        const paidMedicineRevenue = within(medicineSales).getByRole('group', {
            name: 'Paid Medicine Revenue',
        });
        const pendingCODCollection = within(medicineSales).getByRole('group', {
            name: 'Pending COD Collection',
        });

        expect(within(paidMedicineRevenue).getByText('$12.34')).toBeInTheDocument();
        expect(within(pendingCODCollection).getByText('$10.00')).toBeInTheDocument();
    });

    test('displays paid appointment revenue', async () => {
        renderDashboard();

        const appointmentSales = await screen.findByRole('group', { name: 'Appointment Sales' });
        const paidAppointmentRevenue = within(appointmentSales).getByRole('group', {
            name: 'Paid Appointment Revenue',
        });

        expect(within(paidAppointmentRevenue).getByText('$50.50')).toBeInTheDocument();
    });

    test('shows Total Revenue without adding pending COD collection', async () => {
        renderDashboard();

        const totalRevenue = await screen.findByRole('group', { name: 'Total Revenue' });

        expect(within(totalRevenue).getByText('$62.84')).toBeInTheDocument();
        expect(within(totalRevenue).queryByText('$72.84')).not.toBeInTheDocument();
    });

    test('safely defaults missing revenue metrics to zero', async () => {
        mockDashboardResponses({});
        renderDashboard();

        const totalRevenue = await screen.findByRole('group', { name: 'Total Revenue' });
        const medicineSales = screen.getByRole('group', { name: 'Medicine Sales' });
        const appointmentSales = screen.getByRole('group', { name: 'Appointment Sales' });

        expect(within(totalRevenue).getByText('$0.00')).toBeInTheDocument();
        expect(within(medicineSales).getAllByText('$0.00')).toHaveLength(2);
        expect(within(appointmentSales).getByText('$0.00')).toBeInTheDocument();
        expect(screen.queryByText(/NaN|undefined/i)).not.toBeInTheDocument();
    });

    test('preserves unrelated dashboard metrics', async () => {
        renderDashboard();

        await screen.findByText('Business Metrics');

        expect(screen.getByText('Total Sales:')).toBeInTheDocument();
        expect(screen.getByText('8')).toBeInTheDocument();
        expect(screen.getByText('Total Users:')).toBeInTheDocument();
        expect(screen.getByText('9')).toBeInTheDocument();
        expect(screen.getByText('Top Sold Products')).toBeInTheDocument();
        expect(screen.getByText('1. Aspirin')).toBeInTheDocument();
    });
});
