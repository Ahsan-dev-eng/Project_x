/**
 * Tests for the Doctor Dashboard availability section.
 *
 * Only the HTTP layer is mocked, so the REAL service, the REAL payload
 * building and the REAL error handling are exercised. The tests therefore
 * assert the exact request the backend receives.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DoctorAvailability from './DoctorAvailability';
import api from '../../../services/api';

jest.mock('../../../services/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        put: jest.fn(),
    },
    getApiErrorMessage: (error, fallback = 'Something went wrong. Please try again.') =>
        error?.userMessage || error?.response?.data?.error || error?.message || fallback,
}));

/** The schedule the backend has saved for the doctor. */
const savedAvailability = (overrides = {}) => ({
    timeZone: 'Asia/Dhaka',
    weeklyWorkingHours: [
        { day: 'Monday', start: '09:00', end: '17:00' },
        { day: 'Wednesday', start: '10:00', end: '14:00' },
    ],
    slotDurationMinutes: 60,
    dailyCapacity: 12,
    ...overrides,
});

const renderAvailability = () => render(<DoctorAvailability />);

/**
 * The switch of one weekday.
 *
 * A Material UI `Switch` renders with the `switch` role, so the weekday is
 * addressed through that role.
 */
const daySwitch = (day) => screen.getByRole('switch', { name: `Work on ${day}` });

/** The body of the last availability update the frontend sent. */
const lastUpdateBody = () => api.put.mock.calls[api.put.mock.calls.length - 1][1];

beforeEach(() => {
    api.get.mockResolvedValue({ data: savedAvailability() });
    api.put.mockResolvedValue({ data: savedAvailability() });
});

describe('DoctorAvailability loading', () => {
    test('shows a loading state while the saved availability loads', () => {
        api.get.mockReturnValue(new Promise(() => {}));

        renderAvailability();

        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('shows the saved availability of the doctor', async () => {
        renderAvailability();

        expect(
            await screen.findByRole('heading', { name: 'Availability', level: 4 })
        ).toBeInTheDocument();

        expect(screen.getByLabelText('Time zone')).toHaveValue('Asia/Dhaka');
        expect(screen.getByLabelText('Daily appointment capacity')).toHaveValue(12);

        // The saved weekdays are open and carry their saved hours.
        expect(daySwitch('Monday')).toBeChecked();
        expect(daySwitch('Wednesday')).toBeChecked();
        expect(screen.getByLabelText('Monday start 1')).toHaveValue('09:00');
        expect(screen.getByLabelText('Monday end 1')).toHaveValue('17:00');
        expect(screen.getByLabelText('Wednesday start 1')).toHaveValue('10:00');
        expect(screen.getByLabelText('Wednesday end 1')).toHaveValue('14:00');

        // A weekday the backend has no entry for is closed.
        expect(daySwitch('Tuesday')).not.toBeChecked();
        expect(screen.queryByLabelText('Tuesday start 1')).not.toBeInTheDocument();
    });

    test('shows an error state and retries when the request fails', async () => {
        api.get.mockRejectedValueOnce({
            response: { status: 500, data: { error: 'Error fetching doctor availability' } },
        });

        renderAvailability();

        expect(
            await screen.findByText('Error fetching doctor availability')
        ).toBeInTheDocument();

        api.get.mockResolvedValue({ data: savedAvailability() });
        fireEvent.click(screen.getByRole('button', { name: /try again/i }));

        await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
        expect(
            await screen.findByRole('heading', { name: 'Availability', level: 4 })
        ).toBeInTheDocument();
    });
});

describe('DoctorAvailability saving', () => {
    test('saves an updated availability and confirms it', async () => {
        renderAvailability();

        await screen.findByRole('heading', { name: 'Availability', level: 4 });

        // Open a day that was closed.
        fireEvent.click(daySwitch('Tuesday'));
        fireEvent.change(screen.getByLabelText('Tuesday start 1'), {
            target: { value: '11:00' },
        });
        fireEvent.change(screen.getByLabelText('Daily appointment capacity'), {
            target: { value: '15' },
        });

        fireEvent.click(screen.getByRole('button', { name: /save availability/i }));

        await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));

        // The request goes to the doctor availability endpoint and carries ONLY
        // the four fields the backend accepts.
        expect(api.put).toHaveBeenCalledWith('/doctor/availability', {
            timeZone: 'Asia/Dhaka',
            weeklyWorkingHours: expect.arrayContaining([
                { day: 'Monday', start: '09:00', end: '17:00' },
                { day: 'Wednesday', start: '10:00', end: '14:00' },
                { day: 'Tuesday', start: '11:00', end: '17:00' },
            ]),
            slotDurationMinutes: 60,
            dailyCapacity: 15,
        });
        expect(Object.keys(lastUpdateBody()).sort()).toEqual([
            'dailyCapacity',
            'slotDurationMinutes',
            'timeZone',
            'weeklyWorkingHours',
        ]);

        // The success message appears only after the backend confirmed the save.
        expect(
            await screen.findByText(/your availability has been saved/i)
        ).toBeInTheDocument();
    });

    test('closes a weekday by removing its entry', async () => {
        renderAvailability();

        await screen.findByRole('heading', { name: 'Availability', level: 4 });

        fireEvent.click(daySwitch('Wednesday'));
        fireEvent.click(screen.getByRole('button', { name: /save availability/i }));

        await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));

        // A closed weekday has NO entry, exactly as the backend expects.
        expect(lastUpdateBody().weeklyWorkingHours).toEqual([
            { day: 'Monday', start: '09:00', end: '17:00' },
        ]);
    });

    test('refuses an invalid working-hours range and does not save it', async () => {
        renderAvailability();

        await screen.findByRole('heading', { name: 'Availability', level: 4 });

        // The end time is moved BEFORE the start time.
        fireEvent.change(screen.getByLabelText('Monday end 1'), {
            target: { value: '08:00' },
        });
        fireEvent.click(screen.getByRole('button', { name: /save availability/i }));

        expect(
            await screen.findByText(/the end time must be after the start time/i)
        ).toBeInTheDocument();
        expect(api.put).not.toHaveBeenCalled();
    });

    test('explains a capacity conflict instead of reporting a plain failure', async () => {
        api.put.mockRejectedValue({
            response: {
                status: 409,
                data: {
                    error:
                        'The daily capacity cannot be lower than the number of appointments already booked on a day.',
                    code: 'appointment/capacity-conflicts',
                    conflicts: [{ localDateKey: '2026-12-03', bookings: 9 }],
                },
            },
        });

        renderAvailability();

        await screen.findByRole('heading', { name: 'Availability', level: 4 });

        fireEvent.click(screen.getByRole('button', { name: /save availability/i }));

        expect(
            await screen.findByText(/your availability was not saved/i)
        ).toBeInTheDocument();
        // The doctor is told that the existing bookings are the reason.
        expect(
            screen.getByText(/already booked on a day/i)
        ).toBeInTheDocument();
        // The success message never appears for a refused save.
        expect(
            screen.queryByText(/your availability has been saved/i)
        ).not.toBeInTheDocument();
    });
});

