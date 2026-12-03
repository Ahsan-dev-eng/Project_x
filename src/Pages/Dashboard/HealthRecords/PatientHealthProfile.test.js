import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import api from '../../../services/api';
import PatientHealthProfile from './PatientHealthProfile';

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({ user: {} }),
}));

jest.mock('../../../services/notification', () => ({
    __esModule: true,
    default: { fire: jest.fn(() => Promise.resolve()) },
}));

jest.mock('../../../services/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        put: jest.fn(),
        post: jest.fn(),
        delete: jest.fn(),
    },
    getApiErrorMessage: (error, fallback = 'Something went wrong. Please try again.') =>
        error?.response?.data?.error || error?.message || fallback,
}));

const existingProfile = {
    _id: 'profile-1',
    fullName: 'Alex Patient',
    dateOfBirth: '1990-05-14',
    bloodGroup: 'O+',
    gender: 'Female',
    heightCm: 168,
    weightKg: 63,
    emergencyContactName: 'Sam Patient',
    emergencyContactPhone: '+15550104242',
    address: '1 Example Street',
    chronicConditions: 'Seasonal allergies',
    updatedAt: '2026-11-19T09:12:00.000Z',
};

const missingProfileError = {
    response: {
        status: 404,
        data: { error: 'Health profile not found' },
    },
};

const openCreateProfileDialog = async () => {
    const createButton = await screen.findByRole('button', { name: 'Create Health Profile' });
    fireEvent.click(createButton);
    return screen.findByRole('dialog', { name: 'Create Health Profile' });
};

const fillRequiredProfileFields = (dialog) => {
    fireEvent.change(within(dialog).getByLabelText(/full name/i), {
        target: { value: 'Taylor Patient' },
    });
    fireEvent.change(within(dialog).getByLabelText(/date of birth/i), {
        target: { value: '1992-03-10' },
    });
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe('PatientHealthProfile', () => {
    test('loads an existing profile normally', async () => {
        api.get.mockResolvedValue({ data: existingProfile });

        render(<PatientHealthProfile />);

        expect(await screen.findByText('Alex Patient')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Edit profile' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Create Health Profile' })).not.toBeInTheDocument();
    });

    test('shows the create-profile state when the profile does not exist', async () => {
        api.get.mockRejectedValue(missingProfileError);

        render(<PatientHealthProfile />);

        expect(await screen.findByText('No health profile yet')).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: 'Create Health Profile' })
        ).toBeInTheDocument();
        expect(screen.queryByText(/not deployed on the backend/i)).not.toBeInTheDocument();
    });

    test('allows the patient to submit a new profile using the existing PUT endpoint', async () => {
        api.get
            .mockRejectedValueOnce(missingProfileError)
            .mockResolvedValueOnce({ data: existingProfile });
        api.put.mockResolvedValue({ data: existingProfile });

        render(<PatientHealthProfile />);
        const dialog = await openCreateProfileDialog();
        fillRequiredProfileFields(dialog);
        fireEvent.click(screen.getByRole('button', { name: 'Create profile' }));

        await waitFor(() => {
            expect(api.put).toHaveBeenCalledWith(
                '/health-records/profile',
                expect.objectContaining({
                    fullName: 'Taylor Patient',
                    dateOfBirth: '1992-03-10',
                })
            );
        });
    });

    test('refreshes and displays the saved profile after successful creation', async () => {
        const savedProfile = {
            ...existingProfile,
            fullName: 'Taylor Patient',
            dateOfBirth: '1992-03-10',
        };
        api.get
            .mockRejectedValueOnce(missingProfileError)
            .mockResolvedValueOnce({ data: savedProfile });
        api.put.mockResolvedValue({ data: savedProfile });

        render(<PatientHealthProfile />);
        const dialog = await openCreateProfileDialog();
        fillRequiredProfileFields(dialog);
        fireEvent.click(screen.getByRole('button', { name: 'Create profile' }));

        expect(await screen.findByText('Taylor Patient')).toBeInTheDocument();
        expect(screen.getByText('10 Mar 1992')).toBeInTheDocument();
        expect(api.get).toHaveBeenCalledTimes(2);
        expect(api.get).toHaveBeenNthCalledWith(1, '/health-records/profile');
        expect(api.get).toHaveBeenNthCalledWith(2, '/health-records/profile');
    });

    test('shows validation errors for invalid form data', async () => {
        api.get.mockRejectedValue(missingProfileError);

        render(<PatientHealthProfile />);
        await openCreateProfileDialog();
        fireEvent.click(screen.getByRole('button', { name: 'Create profile' }));

        expect(
            await screen.findByText('Full name must be at least 2 characters')
        ).toBeInTheDocument();
        expect(screen.getByText('Date is required')).toBeInTheDocument();
        expect(api.put).not.toHaveBeenCalled();
    });

    test('shows an error state for genuine API failures', async () => {
        api.get.mockRejectedValue({
            response: {
                status: 500,
                data: { error: 'Service unavailable' },
            },
        });

        render(<PatientHealthProfile />);

        expect(
            await screen.findByText('We could not load this information')
        ).toBeInTheDocument();
        expect(screen.getByText('Service unavailable')).toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: 'Create Health Profile' })
        ).not.toBeInTheDocument();
    });
});
