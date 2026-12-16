import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import Explore from './Explore';
import api from '../../services/api';
import endpoints from '../../services/endpoints';

jest.mock('../../services/api', () => ({
    __esModule: true,
    default: { get: jest.fn() },
}));

jest.mock('../Shared/Navigations/Navigations', () => () => <nav>Public navigation</nav>);
jest.mock('../Shared/Footer/MarketplaceFooter', () => () => <footer>Footer</footer>);
jest.mock('../Home/Banner/Chatbot', () => () => null);
jest.mock('../Shared/MedicineInfo/MedicineInfo', () => ({ medicineInfo }) => (
    <article>{medicineInfo.medicine_name}</article>
));

const LocationDisplay = () => {
    const location = useLocation();
    return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
};

const renderExplore = () => render(
    <MemoryRouter initialEntries={['/explore?category=Pain%20Relief']}>
        <Routes>
            <Route path="/explore" element={<><Explore /><LocationDisplay /></>} />
        </Routes>
    </MemoryRouter>
);

beforeEach(() => {
    jest.clearAllMocks();
    api.get.mockResolvedValue({ data: { medicines: [], pages: 1 } });
});

describe('Explore category deep links', () => {
    test('initializes and requests the URL category, then reset removes only that query parameter', async () => {
        renderExplore();

        await waitFor(() => expect(api.get).toHaveBeenCalledTimes(1));
        expect(api.get).toHaveBeenCalledWith(endpoints.medicines, {
            params: expect.objectContaining({ category: 'Pain Relief', page: 1, limit: 12 }),
        });
        expect(screen.getByRole('combobox', { name: 'Category' })).toHaveTextContent('Pain Relief');
        expect(screen.getByTestId('location')).toHaveTextContent('/explore?category=Pain%20Relief');

        fireEvent.click(screen.getByRole('button', { name: 'Reset Filters' }));

        await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/explore'));
        expect(screen.getByTestId('location')).not.toHaveTextContent('category=');
        expect(screen.getByRole('combobox', { name: 'Category' })).not.toHaveTextContent('Pain Relief');
        await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
        const resetParams = api.get.mock.calls[api.get.mock.calls.length - 1][1].params;
        // "All Categories" must OMIT the category property entirely instead of
        // sending an empty category filter.
        expect(resetParams).not.toHaveProperty('category');
        expect(api.get).toHaveBeenLastCalledWith(endpoints.medicines, {
            params: expect.objectContaining({ page: 1, limit: 12 }),
        });
    });
});
