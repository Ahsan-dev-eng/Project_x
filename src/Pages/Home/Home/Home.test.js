import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';

jest.mock('../../../services/api', () => ({
    __esModule: true,
    default: { get: jest.fn() },
}));

jest.mock('../../../components/layout/Hero', () => () => <div>Homepage hero</div>);
jest.mock('../../Shared/Navigations/Navigations', () => () => <nav>Public navigation</nav>);
jest.mock('../Banner/Chatbot', () => () => null);
jest.mock('../Utilities/Utilities', () => () => <section>Research section</section>);
jest.mock('../Review/Reviews', () => () => <section>Reviews section</section>);
jest.mock('../../Shared/Footer/Footer', () => ({ marketplace }) => (
    <footer>{marketplace ? 'Marketplace footer' : 'Default footer'}</footer>
));
jest.mock('../../Shared/MedicineInfo/MedicineInfo', () => ({ medicineInfo }) => (
    <article data-testid="medicine-card">{medicineInfo.medicine_name}</article>
));
jest.mock('../../Shared/DoctorsInfo/DoctorsInfo', () => ({ doctorInfo }) => (
    <article data-testid="doctor-card">{doctorInfo.name}</article>
));

const medicines = Array.from({ length: 9 }, (_, index) => ({
    _id: `medicine-${index + 1}`,
    medicine_name: `Medicine ${index + 1}`,
}));
const doctors = Array.from({ length: 4 }, (_, index) => ({
    _id: `doctor-${index + 1}`,
    name: `Doctor ${index + 1}`,
}));

const mockDirectory = ({ medicineList = [], doctorList = [] } = {}) => {
    api.get.mockImplementation((url) => {
        if (url === endpoints.medicines) {
            return Promise.resolve({ data: { medicines: medicineList } });
        }
        if (url === endpoints.doctors) {
            return Promise.resolve({ data: { doctors: doctorList } });
        }
        return Promise.reject(new Error(`Unexpected request: ${url}`));
    });
};

const renderHome = () => render(
    <MemoryRouter>
        <Home />
    </MemoryRouter>
);

beforeEach(() => {
    jest.clearAllMocks();
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('Homepage marketplace sections', () => {
    test('links each medicine category to its encoded Explore query', async () => {
        mockDirectory();
        renderHome();

        expect(screen.getByRole('link', { name: 'Browse Pain Relief medicines' }))
            .toHaveAttribute('href', '/explore?category=Pain%20Relief');
        expect(screen.getByRole('link', { name: 'Browse Antibiotics medicines' }))
            .toHaveAttribute('href', '/explore?category=Antibiotics');
        expect(screen.getByRole('link', { name: 'Browse Antacids medicines' }))
            .toHaveAttribute('href', '/explore?category=Antacids');
        expect(screen.getByRole('link', { name: 'Browse Others medicines' }))
            .toHaveAttribute('href', '/explore?category=Others');
        expect(await screen.findByText('No top-rated medicines available at the moment.')).toBeInTheDocument();
    });

    test('uses the existing top-rated API and renders at most eight medicines', async () => {
        mockDirectory({ medicineList: medicines });
        renderHome();

        expect(await screen.findAllByTestId('medicine-card')).toHaveLength(8);
        expect(screen.getByText('Medicine 1')).toBeInTheDocument();
        expect(screen.queryByText('Medicine 9')).not.toBeInTheDocument();
        expect(api.get).toHaveBeenCalledWith(endpoints.medicines, {
            params: { top_rated: true, limit: 100 },
        });
        expect(screen.getByRole('link', { name: 'View all medicines' })).toHaveAttribute('href', '/explore');
    });

    test('uses the doctor directory API and renders at most three doctors', async () => {
        mockDirectory({ doctorList: doctors });
        renderHome();

        expect(await screen.findAllByTestId('doctor-card')).toHaveLength(3);
        expect(screen.getByText('Doctor 1')).toBeInTheDocument();
        expect(screen.queryByText('Doctor 4')).not.toBeInTheDocument();
        expect(api.get).toHaveBeenCalledWith(endpoints.doctors, {
            params: { page: 1, limit: 3 },
        });
        expect(screen.getByRole('link', { name: 'View all doctors' })).toHaveAttribute('href', '/doctors');
    });

    test('keeps the homepage and independent doctor section available when medicines fail', async () => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
        api.get.mockImplementation((url) => {
            if (url === endpoints.medicines) return Promise.reject(new Error('Medicine service unavailable'));
            if (url === endpoints.doctors) return Promise.resolve({ data: { doctors: [doctors[0]] } });
            return Promise.reject(new Error(`Unexpected request: ${url}`));
        });
        renderHome();

        expect(await screen.findByText('Failed to load top-rated medicines. Please try again later.')).toBeInTheDocument();
        expect(await screen.findByText('Doctor 1')).toBeInTheDocument();
        expect(screen.getByText('Homepage hero')).toBeInTheDocument();
        expect(screen.getByText('Research section')).toBeInTheDocument();
        expect(screen.getByText('Reviews section')).toBeInTheDocument();
    });
});
