/**
 * Tests for the public doctor card of the MediMart doctor directory.
 *
 * The card receives the RAW catalogue entry, so it reads the snake_case
 * `consultation_fee` of the directory payload.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DoctorsInfo from './DoctorsInfo';

const doctor = (overrides = {}) => ({
    _id: 'doctor-1',
    name: 'Dr Jane Doe',
    image: 'https://cdn.example.test/doctor-1.jpg',
    qualifications: 'MBBS, FCPS',
    specializations: 'Cardiology',
    availability: ['Monday'],
    department: 'Medicine',
    experience: 8,
    hospital: 'City Hospital',
    consultation_fee: 55.5,
    rating: 4.5,
    verificationStatus: 'approved',
    ...overrides,
});

const renderCard = (doctorInfo = doctor()) =>
    render(
        <MemoryRouter>
            <DoctorsInfo doctorInfo={doctorInfo} />
        </MemoryRouter>
    );

describe('DoctorsInfo', () => {
    test('shows the photograph and the consultation fee of the doctor', () => {
        renderCard();

        expect(screen.getByAltText('Dr Jane Doe')).toHaveAttribute(
            'src',
            'https://cdn.example.test/doctor-1.jpg'
        );
        expect(screen.getByText('$55.50')).toBeInTheDocument();
    });

    test('shows the placeholder when the doctor has no photograph', () => {
        renderCard(doctor({ image: '' }));

        expect(screen.getByAltText('Dr Jane Doe')).toHaveAttribute(
            'src',
            'https://via.placeholder.com/180?text=No+Image'
        );
    });

    test('falls back to the placeholder when the photograph cannot be loaded', async () => {
        renderCard();

        fireEvent.error(screen.getByAltText('Dr Jane Doe'));

        await waitFor(() =>
            expect(screen.getByAltText('Dr Jane Doe')).toHaveAttribute(
                'src',
                'https://via.placeholder.com/180?text=No+Image'
            )
        );
    });
});

describe('DoctorsInfo availability', () => {
    test('shows the configured weekly schedule with the working hours', () => {
        renderCard(
            doctor({
                availability: [],
                weeklyWorkingHours: [
                    { day: 'Monday', start: '09:00', end: '17:00' },
                    { day: 'Wednesday', start: '10:00', end: '14:00' },
                ],
                timeZone: 'Asia/Dhaka',
                slotDurationMinutes: 60,
            })
        );

        expect(screen.getByText(/^Mon 09:00/)).toBeInTheDocument();
        expect(screen.getByText(/^Wed 10:00/)).toBeInTheDocument();
        // The time zone and the slot length describe the schedule, they are
        // not bookable slots.
        expect(screen.getByText(/60 min slots/)).toBeInTheDocument();
        expect(screen.getByText(/Asia\/Dhaka/)).toBeInTheDocument();
    });

    test('shows every range of a weekday that carries more than one', () => {
        renderCard(
            doctor({
                availability: [],
                weeklyWorkingHours: [
                    { day: 'Monday', start: '09:00', end: '13:00' },
                    { day: 'Monday', start: '14:00', end: '17:00' },
                ],
            })
        );

        expect(screen.getByText(/^Mon 09:00.*14:00/)).toBeInTheDocument();
    });

    test('falls back to the legacy availability list', () => {
        renderCard(doctor({ availability: ['Monday', 'Wednesday'], weeklyWorkingHours: [] }));

        expect(screen.getByText('Mon')).toBeInTheDocument();
        expect(screen.getByText('Wed')).toBeInTheDocument();
        expect(screen.queryByText('Not specified')).not.toBeInTheDocument();
    });

    test('shows “Not specified” when nothing is configured', () => {
        renderCard(doctor({ availability: [], weeklyWorkingHours: [] }));

        expect(screen.getByText('Not specified')).toBeInTheDocument();
    });
});

describe('DoctorsInfo the available today indicator', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        // It is already Wednesday in Asia/Dhaka while the browser is still on
        // Tuesday, so the two time zones disagree about the current day.
        jest.setSystemTime(new Date('2026-12-15T22:00:00.000Z'));
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    const wednesdaySchedule = {
        availability: [],
        weeklyWorkingHours: [{ day: 'Wednesday', start: '09:00', end: '17:00' }],
    };

    test('uses the doctor’s own time zone', () => {
        renderCard(doctor({ ...wednesdaySchedule, timeZone: 'Asia/Dhaka' }));

        expect(screen.getByText('Available today')).toBeInTheDocument();
    });

    test('is not shown when the doctor does not work on that day', () => {
        renderCard(doctor({ ...wednesdaySchedule, timeZone: 'UTC' }));

        expect(screen.queryByText('Available today')).not.toBeInTheDocument();
    });
});