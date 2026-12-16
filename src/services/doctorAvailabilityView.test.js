/**
 * Tests for the PUBLIC availability display model.
 *
 * The module is pure, so every case is decided by an explicit instant — the
 * "available today" answer never depends on when the suite happens to run.
 */
import {
    DOCTOR_AVAILABILITY_SOURCES,
    currentScheduleWeekday,
    currentWeekdayInTimeZone,
    describeDoctorAvailability,
    formatDayWorkingHours,
    formatSlotDuration,
    groupWorkingHoursByDay,
    normaliseLegacyAvailabilityDays,
    normaliseWeeklyWorkingHours,
} from './doctorAvailabilityView';

/**
 * A Tuesday evening in UTC — already Wednesday in Asia/Dhaka.
 */
const TUESDAY_EVENING_UTC = new Date('2026-12-15T22:00:00.000Z');

describe('doctorAvailabilityView', () => {
    describe('the weekly schedule', () => {
        test('keeps only the intervals the backend could have stored', () => {
            expect(
                normaliseWeeklyWorkingHours([
                    { day: 'Monday', start: '09:00', end: '17:00' },
                    { day: 'Funday', start: '09:00', end: '17:00' },
                    { day: 'Tuesday', start: '25:00', end: '26:00' },
                    { day: 'Tuesday', start: '17:00', end: '09:00' },
                    null,
                ])
            ).toEqual([{ day: 'Monday', start: '09:00', end: '17:00' }]);
        });

        test('groups the intervals by weekday in the Monday-first order', () => {
            const days = groupWorkingHoursByDay([
                { day: 'Wednesday', start: '10:00', end: '14:00' },
                { day: 'Monday', start: '09:00', end: '13:00' },
                { day: 'Monday', start: '14:00', end: '17:00' },
            ]);

            expect(days.map((day) => day.day)).toEqual(['Monday', 'Wednesday']);
            // Both intervals of Monday are kept — a day may carry more than one.
            expect(days[0].intervals).toHaveLength(2);
        });
    });

    describe('the legacy weekday list', () => {
        test('keeps only the weekday names the backend knows, once each', () => {
            expect(
                normaliseLegacyAvailabilityDays(['Wednesday', 'Monday', 'Funday', 'Monday'])
            ).toEqual(['Monday', 'Wednesday']);
        });

        test('is empty when the list is not an array', () => {
            expect(normaliseLegacyAvailabilityDays(undefined)).toEqual([]);
            expect(normaliseLegacyAvailabilityDays('Monday')).toEqual([]);
        });
    });

    describe('the current weekday', () => {
        test('is read in the doctor’s own time zone', () => {
            expect(currentWeekdayInTimeZone('Asia/Dhaka', TUESDAY_EVENING_UTC)).toBe('Wednesday');
            expect(currentWeekdayInTimeZone('UTC', TUESDAY_EVENING_UTC)).toBe('Tuesday');
        });

        test('is unknown for a zone the runtime does not know', () => {
            expect(currentWeekdayInTimeZone('Not/AZone', TUESDAY_EVENING_UTC)).toBe('');
            expect(currentWeekdayInTimeZone('', TUESDAY_EVENING_UTC)).toBe('');
        });

        test('falls back to the browser weekday when the zone is invalid', () => {
            expect(currentScheduleWeekday('Not/AZone', TUESDAY_EVENING_UTC)).not.toBe('');
        });
    });


    describe('describeDoctorAvailability', () => {
        test('prefers the weekly schedule over the legacy list', () => {
            const view = describeDoctorAvailability(
                {
                    weeklyWorkingHours: [{ day: 'Monday', start: '09:00', end: '17:00' }],
                    availability: ['Wednesday'],
                    timeZone: 'Asia/Dhaka',
                    slotDurationMinutes: 60,
                },
                TUESDAY_EVENING_UTC
            );

            expect(view.source).toBe(DOCTOR_AVAILABILITY_SOURCES.WEEKLY);
            expect(view.workingDays).toEqual(['Monday']);
            expect(view.timeZone).toBe('Asia/Dhaka');
            expect(view.slotDurationMinutes).toBe(60);
            expect(view.hasAvailability).toBe(true);
        });

        test('falls back to the legacy list when the weekly schedule is empty', () => {
            const view = describeDoctorAvailability(
                { availability: ['Wednesday', 'Monday'] },
                TUESDAY_EVENING_UTC
            );

            expect(view.source).toBe(DOCTOR_AVAILABILITY_SOURCES.LEGACY);
            expect(view.workingDays).toEqual(['Monday', 'Wednesday']);
            expect(view.hasAvailability).toBe(true);
        });

        test('reports no availability when neither representation is usable', () => {
            const view = describeDoctorAvailability(
                { weeklyWorkingHours: [], availability: [] },
                TUESDAY_EVENING_UTC
            );

            expect(view.source).toBe(DOCTOR_AVAILABILITY_SOURCES.NONE);
            expect(view.hasAvailability).toBe(false);
            expect(view.availableToday).toBe(false);
        });

        test('decides “available today” in the doctor’s own time zone', () => {
            const doctor = {
                weeklyWorkingHours: [{ day: 'Wednesday', start: '09:00', end: '17:00' }],
                timeZone: 'Asia/Dhaka',
            };

            expect(
                describeDoctorAvailability(doctor, TUESDAY_EVENING_UTC).availableToday
            ).toBe(true);
            // The very same schedule is not today in UTC — it is still Tuesday.
            expect(
                describeDoctorAvailability(
                    { ...doctor, timeZone: 'UTC' },
                    TUESDAY_EVENING_UTC
                ).availableToday
            ).toBe(false);
        });
    });

    describe('the labels', () => {
        test('joins the intervals of one weekday', () => {
            expect(
                formatDayWorkingHours({
                    intervals: [
                        { start: '09:00', end: '13:00' },
                        { start: '14:00', end: '17:00' },
                    ],
                })
            ).toBe('09:00–13:00, 14:00–17:00');
        });

        test('describes the slot length', () => {
            expect(formatSlotDuration(60)).toBe('60 min slots');
            expect(formatSlotDuration(null)).toBe('');
            expect(formatSlotDuration(0)).toBe('');
        });
    });
});
