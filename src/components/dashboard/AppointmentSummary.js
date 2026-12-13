/**
 * ============================================================================
 *  Patient dashboard - the doctor appointment summary
 * ============================================================================
 *  The summary reads `GET /appointments/:userEmail` through the EXISTING
 *  appointment service (`fetchPatientAppointments`), so the dashboard never
 *  talks to Axios directly and never creates a second implementation of the
 *  appointment history.
 *
 *  The service resolves to the NORMALISED appointment array, so every field
 *  this component reads is the one the service guarantees:
 *    `_id`, `doctorName`, `appointmentStatus`, `paymentStatus`, `date`,
 *    `time`, `localDateKey`, `timeZone`, `total`, `currency`, `doctorFee`.
 *
 *  UPCOMING, NOT HISTORICAL
 *  ------------------------
 *  Only appointments that are still AHEAD of the patient are counted and
 *  listed, and they are listed EARLIEST FIRST so the next appointment is
 *  always the first one. A completed, cancelled or expired appointment is
 *  never reported as upcoming. The comparison happens in the APPOINTMENT'S
 *  OWN time zone, because the patient may be somewhere else entirely.
 *
 *  The component is READ ONLY. It reports the lifecycle and payment states
 *  the backend already owns and it never offers a payment action, so the
 *  Stripe-only appointment payment behaviour is untouched.
 * ============================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import useAuth from '../../Hooks/useAuth';
import AvailabilityPill from '../ui/AvailabilityPill';
import RecordsPanel from '../healthRecords/RecordsPanel';
import ErrorState from '../healthRecords/ErrorState';
import LoadingState from '../healthRecords/LoadingState';
import EmptyState from '../healthRecords/EmptyState';
import {
    appointmentLifecycleLabel,
    appointmentLifecycleTone,
    appointmentPaymentLabel,
    appointmentPaymentTone,
    describeAppointmentError,
    fetchPatientAppointments,
    formatLocalDateKey,
} from '../../services/appointmentService';

/** How many upcoming appointments the summary lists. */
export const UPCOMING_APPOINTMENT_LIMIT = 3;

/** The appointment lifecycle states that can still be ahead of the patient. */
export const UPCOMING_LIFECYCLE_STATUSES = ['Reserved', 'Confirmed'];

/** A `YYYY-MM-DD` local calendar date. */
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A 24-hour `HH:mm` wall-clock time. */
const CLOCK_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * True when the value is a usable `YYYY-MM-DD` local calendar date.
 *
 * @param {*} value the candidate date key
 * @returns {boolean} true when the date can be compared
 */
export const isValidDateKey = (value) =>
    typeof value === 'string' && DATE_KEY_PATTERN.test(value.trim());

/**
 * True when the value is a usable `HH:mm` wall-clock time.
 *
 * @param {*} value the candidate clock time
 * @returns {boolean} true when the time can be compared
 */
export const isValidClockTime = (value) =>
    typeof value === 'string' && CLOCK_TIME_PATTERN.test(value.trim());

/**
 * True when the runtime knows the time zone.
 *
 * The check is the SAME one the backend performs: building an
 * `Intl.DateTimeFormat` with the zone throws for an unknown identifier.
 *
 * @param {*} value the candidate IANA identifier
 * @returns {boolean} true when the runtime accepts the zone
 */
export const isKnownTimeZone = (value) => {
    if (typeof value !== 'string' || !value.trim()) return false;
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: value.trim() });
        return true;
    } catch (error) {
        return false;
    }
};

/**
 * The calendar date and wall-clock time of an instant IN A GIVEN ZONE.
 *
 * `Intl.DateTimeFormat` is used with the `en-CA` locale, which renders the
 * date as `YYYY-MM-DD`, and the hour is read in 24-hour form. The parts are
 * read one by one, so the result never depends on the order the runtime
 * happens to emit them in.
 *
 * @param {string} timeZone the IANA identifier
 * @param {Date} instant the moment to describe
 * @returns {{dateKey: string, clockTime: string}|null} null when the zone
 *   or the instant cannot be interpreted
 */
export const getZonedDateTime = (timeZone, instant) => {
    if (!isKnownTimeZone(timeZone)) return null;
    if (!(instant instanceof Date) || Number.isNaN(instant.getTime())) return null;

    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: timeZone.trim(),
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        }).formatToParts(instant);

        const value = (type) => (parts.find((part) => part.type === type) || {}).value || '';
        // Some runtimes report midnight as hour "24"; the wall-clock form of
        // midnight is "00".
        const hour = value('hour') === '24' ? '00' : value('hour');
        const dateKey = `${value('year')}-${value('month')}-${value('day')}`;
        const clockTime = `${hour}:${value('minute')}`;

        if (!isValidDateKey(dateKey) || !isValidClockTime(clockTime)) return null;
        return { dateKey, clockTime };
    } catch (error) {
        return null;
    }
};

/**
 * True when the appointment is still AHEAD of the given moment.
 *
 * The appointment qualifies only when ALL of the following hold:
 *   1. its lifecycle is `Reserved` or `Confirmed` - `Completed`, `Cancelled`
 *      and `Expired` are terminal and are never upcoming;
 *   2. its `localDateKey` and `time` are usable values;
 *   3. its `timeZone` is a zone the runtime knows;
 *   4. the appointment's own local date is TODAY in its own zone or LATER,
 *      and, when it is today, its start time has not passed yet.
 *
 * An appointment that cannot be interpreted is NEVER reported as upcoming.
 *
 * @param {object} appointment the normalised appointment
 * @param {Date} instant the moment to compare against
 * @returns {boolean} true when the appointment is still ahead
 */
export const isUpcomingAppointment = (appointment, instant) => {
    if (!appointment) return false;

    const lifecycle = appointment.appointmentStatus;
    if (!UPCOMING_LIFECYCLE_STATUSES.includes(lifecycle)) return false;

    const dateKey = appointment.localDateKey;
    const clockTime = appointment.time;
    if (!isValidDateKey(dateKey) || !isValidClockTime(clockTime)) return false;

    const zoned = getZonedDateTime(appointment.timeZone, instant);
    if (!zoned) return false;

    if (dateKey.trim() > zoned.dateKey) return true;
    if (dateKey.trim() < zoned.dateKey) return false;

    // The appointment is on TODAY in its own zone, so its own start time
    // decides whether it is still ahead of the patient.
    return clockTime.trim() >= zoned.clockTime;
};

/**
 * The appointments that are still ahead of the given moment, EARLIEST FIRST.
 *
 * The order is the appointment's own local date, then its own start time, so
 * the next appointment is always the first one. The original values are never
 * changed.
 *
 * @param {Array<object>} appointments the normalised appointments
 * @param {Date} instant the moment to compare against
 * @returns {Array<object>} the upcoming appointments, earliest first
 */
export const selectUpcomingAppointments = (appointments = [], instant) => {
    const now = instant instanceof Date && !Number.isNaN(instant.getTime())
        ? instant
        : new Date();

    return appointments
        .filter((appointment) => isUpcomingAppointment(appointment, now))
        .sort((a, b) => {
            const leftDate = a.localDateKey.trim();
            const rightDate = b.localDateKey.trim();
            if (leftDate !== rightDate) return leftDate < rightDate ? -1 : 1;

            const leftTime = a.time.trim();
            const rightTime = b.time.trim();
            if (leftTime !== rightTime) return leftTime < rightTime ? -1 : 1;
            return 0;
        });
};

/** The readable appointment date, in the doctor's own local calendar. */
const appointmentDateLabel = (appointment) => {
    const label = formatLocalDateKey(appointment.localDateKey);
    return label || 'Date not recorded';
};

/** The amount the backend charged for the appointment. */
const appointmentAmountLabel = (appointment) => {
    if (typeof appointment.total === 'string' && appointment.total) {
        return `$${appointment.total} ${String(appointment.currency || 'usd').toUpperCase()}`;
    }
    if (typeof appointment.doctorFee === 'number') return `$${appointment.doctorFee.toFixed(2)}`;
    return 'Amount not recorded';
};

/**
 * The doctor appointment summary of the patient dashboard.
 *
 * It owns its own loading, error and retry state, so a failing appointment
 * request never hides the order or the health record summary.
 */
const AppointmentSummary = () => {
    const { user, profile } = useAuth();
    const navigate = useNavigate();
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    /**
     * The email the backend knows the patient by.
     *
     * The database profile is preferred and the Firebase address is
     * normalised the same way, exactly like the appointment history does.
     */
    const patientEmail =
        profile?.email || (typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '');

    const loadAppointments = useCallback(async () => {
        if (!patientEmail) {
            setAppointments([]);
            setError('Your account address is unavailable, so your appointments cannot be loaded.');
            setLoading(false);
            return;
        }
        setLoading(true);
        setError('');
        try {
            const result = await fetchPatientAppointments(patientEmail);
            setAppointments(Array.isArray(result) ? result : []);
        } catch (err) {
            console.error('Error fetching the appointment summary:', err);
            setAppointments([]);
            setError(describeAppointmentError(err, 'We could not load your appointments.'));
        } finally {
            setLoading(false);
        }
    }, [patientEmail]);

    useEffect(() => {
        loadAppointments();
    }, [loadAppointments]);

    const upcoming = selectUpcomingAppointments(appointments, new Date());
    const visibleAppointments = upcoming.slice(0, UPCOMING_APPOINTMENT_LIMIT);

    return (
        <Box data-testid="dashboard-appointment-summary">
            <RecordsPanel
                title="Doctor appointments"
                subtitle="Your upcoming consultations."
                icon={<EventAvailableIcon />}
                count={upcoming.length}
                countLabel="upcoming"
                action={
                    <Button size="small" onClick={() => navigate('/dashboard/myappointments')}>
                        View all
                    </Button>
                }
            >
                {loading && <LoadingState label="Loading your appointments…" minHeight={160} />}

                {!loading && error && <ErrorState message={error} onRetry={loadAppointments} />}

                {!loading && !error && visibleAppointments.length === 0 && (
                    <EmptyState
                        icon={<EventAvailableIcon />}
                        title="No upcoming appointments"
                        description="Your booked consultations will appear here, starting with the next one."
                        actionLabel="Find a doctor"
                        onAction={() => navigate('/doctors')}
                        compact
                    />
                )}

                {!loading && !error && visibleAppointments.length > 0 && (
                    <Stack spacing={2}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                            Next appointments
                        </Typography>
                        {visibleAppointments.map((appointment) => (
                            <Box
                                key={appointment._id}
                                data-testid="dashboard-appointment-row"
                                sx={{
                                    p: 2,
                                    borderRadius: 2.5,
                                    border: '1px solid',
                                    borderColor: 'divider',
                                }}
                            >
                                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                    {appointment.doctorName || 'Unknown doctor'}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" display="block">
                                    {appointmentDateLabel(appointment)}
                                    {appointment.time ? ` at ${appointment.time}` : ''}
                                    {appointment.timeZone ? ` (${appointment.timeZone})` : ''}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" display="block">
                                    {appointmentAmountLabel(appointment)}
                                </Typography>
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    sx={{ mt: 1, flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
                                >
                                    <AvailabilityPill
                                        label={appointmentLifecycleLabel(appointment.appointmentStatus)}
                                        tone={appointmentLifecycleTone(appointment.appointmentStatus)}
                                    />
                                    <AvailabilityPill
                                        label={appointmentPaymentLabel(appointment.paymentStatus)}
                                        tone={appointmentPaymentTone(appointment.paymentStatus)}
                                    />
                                </Stack>
                                {appointment.paymentStatus === 'pending' && (
                                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                                        The payment has not been confirmed yet, so this appointment is still reserved.
                                    </Typography>
                                )}
                            </Box>
                        ))}
                    </Stack>
                )}
            </RecordsPanel>
        </Box>
    );
};

export default AppointmentSummary;
