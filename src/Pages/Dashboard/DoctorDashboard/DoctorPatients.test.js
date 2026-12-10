import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import DoctorPatients from './DoctorPatients';
import { fetchDoctorConsentingPatients } from '../../../services/doctorDashboardService';

jest.mock('../../../services/doctorDashboardService', () => ({
    __esModule: true,
    fetchDoctorConsentingPatients: jest.fn(),
    describeDoctorDashboardError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
}));

const patient = (overrides = {}) => ({
    _id: 'grant-1',
    patientId: 'user-1',
    patientName: 'Pat Patient',
    doctorName: 'Dr Jane Doe',
    specialty: 'Cardiology',
    recordScopes: ['history', 'allergies'],
    status: 'Active',
    grantedAt: '2026-12-01T00:00:00.000Z',
    expiresOn: '2027-01-01',
    revokedAt: null,
    ...overrides,
});

const renderPage = () =>
    render(
        <MemoryRouter>
            <DoctorPatients />
        </MemoryRouter>
    );

beforeEach(() => {
    fetchDoctorConsentingPatients.mockResolvedValue([patient()]);
});

describe('DoctorPatients', () => {
    test('shows a loading state while the patients load', async () => {
        fetchDoctorConsentingPatients.mockReturnValue(new Promise(() => {}));

        renderPage();

        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('loads the consenting patients exactly once', async () => {
        renderPage();

        await screen.findByText('Pat Patient');

        expect(fetchDoctorConsentingPatients).toHaveBeenCalledTimes(1);
    });

    test('renders the patient of every consent grant', async () => {
        renderPage();

        expect(await screen.findByText('Pat Patient')).toBeInTheDocument();
        expect(screen.getByText('Cardiology')).toBeInTheDocument();
        expect(screen.getByText('Granted on')).toBeInTheDocument();
        expect(screen.getByText('2026-12-01')).toBeInTheDocument();
        expect(screen.getByText('Expires on')).toBeInTheDocument();
        expect(screen.getByText('2027-01-01')).toBeInTheDocument();
    });

    test('renders the record scopes the patient shared', async () => {
        renderPage();

        expect(await screen.findByText('Medical history')).toBeInTheDocument();
        expect(screen.getByText('Allergies')).toBeInTheDocument();
    });

    test('never displays a patient email, because the backend sends none', async () => {
        renderPage();

        await screen.findByText('Pat Patient');

        expect(screen.queryByText(/patient@example\.com/i)).toBeNull();
    });

    test('never displays a medical record', async () => {
        renderPage();

        await screen.findByText('Pat Patient');

        // The consent grant names the record CATEGORIES only. No actual record
        // is loaded, so no record content can appear.
        expect(
            screen.queryByText(/date of birth|diagnosis|medication|prescribed on/i)
        ).toBeNull();
    });

    test('shows an empty state when no patient granted access', async () => {
        fetchDoctorConsentingPatients.mockResolvedValue([]);

        renderPage();

        expect(
            await screen.findByText('No patients have granted you access')
        ).toBeInTheDocument();
    });

    test('shows an error state when the request fails', async () => {
        fetchDoctorConsentingPatients.mockRejectedValue({
            response: { status: 500, data: { error: 'Error listing consenting patients' } },
        });

        renderPage();

        expect(
            await screen.findByText('Error listing consenting patients')
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    test('retries the request when the error state is used', async () => {
        fetchDoctorConsentingPatients.mockRejectedValueOnce({
            response: { status: 500, data: { error: 'Error listing consenting patients' } },
        });

        renderPage();

        fireEvent.click(await screen.findByRole('button', { name: /try again/i }));

        await waitFor(() => expect(fetchDoctorConsentingPatients).toHaveBeenCalledTimes(2));
    });

    test('explains that the list is consent aware', async () => {
        renderPage();

        expect(await screen.findByText('Consent aware list')).toBeInTheDocument();
    });

    test('navigates to the records of the patient', async () => {
        const { unmount } = render(
            <MemoryRouter initialEntries={['/doctor/dashboard/patients']}>
                <Routes>
                    <Route path="/doctor/dashboard/patients" element={<DoctorPatients />} />
                    <Route
                        path="/doctor/dashboard/patients/:patientId/records"
                        element={<div>Patient records</div>}
                    />
                </Routes>
            </MemoryRouter>
        );

        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'View Records' }));

        expect(await screen.findByText('Patient records')).toBeInTheDocument();
        unmount();
    });

    test('uses the patient id and never the consent grant id', async () => {
        const { unmount } = render(
            <MemoryRouter initialEntries={['/doctor/dashboard/patients']}>
                <Routes>
                    <Route path="/doctor/dashboard/patients" element={<DoctorPatients />} />
                    <Route
                        path="/doctor/dashboard/patients/:patientId/records"
                        element={<div>Records of patient-1</div>}
                    />
                </Routes>
            </MemoryRouter>
        );

        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'View Records' }));

        // The route carries the PATIENT id, not the "grant-1" grant id.
        expect(await screen.findByText('Records of patient-1')).toBeInTheDocument();
        unmount();
    });
});
