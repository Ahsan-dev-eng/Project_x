/**
 * ============================================================================
 *  Patient - Book an appointment
 * ============================================================================
 *  The page drives the WHOLE patient booking journey:
 *
 *    1. The public profile of the doctor is shown.
 *    2. The AVAILABLE DATES and SLOTS are read from
 *       `GET /appointments/availability/:doctorId`.
 *    3. The patient picks one date and one slot that the backend returned.
 *    4. `POST /appointments` reserves the slot and creates the Stripe
 *       Checkout Session.
 *    5. The patient is redirected to the Checkout URL the BACKEND returned.
 *
 *  WHAT THE PAGE NEVER DOES
 *  ------------------------
 *  - It never generates a slot of its own. Only the slots the backend
 *    returned can be picked.
 *  - It never converts the doctor's local date or time into the browser's
 *    time zone. The values are displayed and submitted exactly as they were
 *    received.
 *  - It never sends a price. The backend resolves the fee.
 *  - It never marks an appointment as paid. Only the Stripe webhook can do
 *    that, and the status is always read back from the backend.
 *
 *  DUPLICATE SUBMISSION
 *  --------------------
 *  The confirm button is disabled while the request is in flight, and the
 *  request carries an idempotency key that is REUSED for a retry of the
 *  same logical request. A lost response therefore can never produce a
 *  second booking.
 * ============================================================================
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    Card,
    CardContent,
    CardMedia,
    CircularProgress,
    Container,
    Divider,
    GridLegacy as Grid,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import PublicIcon from '@mui/icons-material/Public';
import RefreshIcon from '@mui/icons-material/Refresh';
import StarIcon from '@mui/icons-material/Star';
import useAuth from '../../../Hooks/useAuth';
import Navigations from '../../Shared/Navigations/Navigations';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import AvailabilityPill from '../../../components/ui/AvailabilityPill';
import DoctorAvailabilitySummary from '../../../components/ui/DoctorAvailabilitySummary';
import {
    clearBookingAttempt,
    createAppointment,
    describeAppointmentError,
    fetchDoctorAvailability,
    formatLocalDateKey,
    formatSlotTime,
    isAmbiguousBookingError,
    rememberPendingAppointment,
    resolveBookingIdempotencyKey,
} from '../../../services/appointmentService';
import {
    describeDoctorProfileError,
    fetchDoctorProfile,
} from '../../../services/doctorService';
import { describeDoctorAvailability } from '../../../services/doctorAvailabilityView';

/**
 * The number of days the availability request asks for.
 *
 * The backend caps the range at 90 days and defaults to 30, so the patient
 * always sees a full, usable calendar without an unbounded request.
 */
const AVAILABILITY_DAYS = 30;

/**
 * Book an appointment with a doctor.
 */
const BookAppointment = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [doctor, setDoctor] = useState(null);
    const [doctorError, setDoctorError] = useState('');
    /**
     * A photograph that cannot be loaded falls back to the placeholder instead
     * of showing a broken image.
     */
    const [doctorImageFailed, setDoctorImageFailed] = useState(false);

    const [availability, setAvailability] = useState(null);
    const [availabilityError, setAvailabilityError] = useState('');
    const [availabilityLoading, setAvailabilityLoading] = useState(true);

    const [selectedDate, setSelectedDate] = useState('');
    const [selectedTime, setSelectedTime] = useState('');

    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');
    /** True when the last attempt failed with an unknown outcome. */
    const [submitAmbiguous, setSubmitAmbiguous] = useState(false);

    /** A late response must never write into an unmounted component. */
    const mountedRef = useRef(true);
    /** Guards against a second submit while one is already in flight. */
    const submittingRef = useRef(false);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    /**
     * Loads the public profile of the doctor.
     */
    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            try {
                const profile = await fetchDoctorProfile(id);
                if (cancelled) return;
                setDoctor(profile);
                setDoctorImageFailed(false);
                setDoctorError('');
            } catch (error) {
                if (cancelled) return;
                setDoctor(null);
                setDoctorError(describeDoctorProfileError(error));
            }
        };
        load();
        return () => {
            cancelled = true;
        };
    }, [id]);

    /**
     * Loads the available dates and slots of the doctor.
     */
    const loadAvailability = useCallback(async () => {
        setAvailabilityLoading(true);
        setAvailabilityError('');
        try {
            const result = await fetchDoctorAvailability(id, { days: AVAILABILITY_DAYS });
            if (!mountedRef.current) return;
            setAvailability(result);
        } catch (error) {
            if (!mountedRef.current) return;
            setAvailability(null);
            setAvailabilityError(describeAppointmentError(error));
        } finally {
            if (mountedRef.current) setAvailabilityLoading(false);
        }
    }, [id]);

    useEffect(() => {
        loadAvailability();
    }, [loadAvailability]);

    /**
     * The days that still have at least one free slot.
     */
    const bookableDays = useMemo(
        () => (availability?.days || []).filter((day) => day.availableSlotCount > 0),
        [availability]
    );

    /**
     * The availability the doctor configured.
     *
     * The configured weekly schedule has the PRIORITY, the legacy weekday list
     * is the FALLBACK. This is the doctor's WORKING HOURS - the bookable slots
     * below are generated by the backend and are never derived here.
     */
    const availabilityView = useMemo(
        () => describeDoctorAvailability(doctor || {}),
        [doctor]
    );

    /**
     * The selected day, as the backend described it.
     */
    const selectedDay = useMemo(
        () => (availability?.days || []).find((entry) => entry.date === selectedDate) || null,
        [availability, selectedDate]
    );

    /**
     * The slots of the selected date.
     */
    const slots = useMemo(() => (selectedDay ? selectedDay.slots : []), [selectedDay]);

    /**
     * Chooses a date and clears the time, because a time belongs to exactly
     * one date.
     */
    const handleDateChange = (dateKey) => {
        setSelectedDate(dateKey);
        setSelectedTime('');
    };

    /**
     * Chooses a time of the selected date.
     */
    const handleTimeChange = (time) => {
        setSelectedTime(time);
    };

    /**
     * Books the selected slot and redirects to Stripe Checkout.
     */
    const handleSubmit = async () => {
        if (!selectedDate || !selectedTime) return;
        // The ref guards the request itself, so a double click cannot start
        // a second one even before React re-renders the disabled button.
        if (submittingRef.current) return;

        submittingRef.current = true;
        setSubmitting(true);
        setSubmitError('');
        setSubmitAmbiguous(false);

        try {
            // The SAME key is reused for a retry of the same slot, so the
            // backend returns the original booking instead of creating a
            // second one.
            const idempotencyKey = resolveBookingIdempotencyKey({
                doctorId: id,
                localDate: selectedDate,
                time: selectedTime,
            });

            const booking = await createAppointment({
                doctorId: id,
                localDate: selectedDate,
                time: selectedTime,
                idempotencyKey,
            });

            if (!mountedRef.current) return;

            if (!booking.checkoutUrl) {
                throw new Error('The payment session could not be created.');
            }

            // The appointment of this checkout is remembered so the return
            // page can ask the backend for its REAL status.
            rememberPendingAppointment({
                appointmentId: booking.appointmentId,
                stripeSessionId: booking.stripeSessionId,
            });

            // The attempt succeeded, so the next booking starts from scratch.
            clearBookingAttempt();

            // The Checkout URL is used exactly as the backend returned it. It
            // is never constructed here.
            window.location.assign(booking.checkoutUrl);
        } catch (error) {
            if (!mountedRef.current) return;
            setSubmitError(describeAppointmentError(error));
            setSubmitAmbiguous(isAmbiguousBookingError(error));

            // A slot that was taken in the meantime means the availability on
            // screen is out of date, so it is refreshed for the patient.
            const code = error?.response?.data?.code;
            if (
                code === 'appointment/slot-not-available' ||
                code === 'appointment/day-full'
            ) {
                setSelectedTime('');
                loadAvailability();
            }
        } finally {
            submittingRef.current = false;
            if (mountedRef.current) setSubmitting(false);
        }
    };

    if (doctorError) {
        return (
            <>
                <Navigations />
                <Container maxWidth="md" sx={{ py: 6 }}>
                    <ErrorState message={doctorError} />
                    <Box sx={{ mt: 3, textAlign: 'center' }}>
                        <Button variant="outlined" onClick={() => navigate('/doctors')}>
                            Back to our doctors
                        </Button>
                    </Box>
                </Container>
            </>
        );
    }

    return (
        <>
            <Navigations />
            <Box sx={{ backgroundColor: '#f5f5f5', py: 6, minHeight: '100vh' }}>
                <Container maxWidth="lg">
                    <Typography
                        variant="h4"
                        align="center"
                        sx={{
                            fontWeight: 'bold',
                            mb: 1,
                            color: 'primary.main',
                            textTransform: 'uppercase',
                            letterSpacing: 1.2,
                        }}
                    >
                        Book an Appointment
                    </Typography>
                    <Typography variant="body2" align="center" color="text.secondary" sx={{ mb: 4 }}>
                        Appointments are confirmed after a secure card payment.
                    </Typography>

                    <Grid container spacing={4}>
                        <Grid item xs={12} md={4}>
                            <Card
                                sx={{
                                    boxShadow: 3,
                                    borderRadius: 2,
                                    position: { md: 'sticky' },
                                    top: { md: 90 },
                                }}
                            >
                                {!doctor ? (
                                    <Box sx={{ p: 3 }}>
                                        <LoadingState label="Loading the doctor…" minHeight={180} />
                                    </Box>
                                ) : (
                                    <>
                                        <CardMedia
                                            /*
                                             * The key makes the browser load a NEW
                                             * photograph when the doctor replaced
                                             * it, instead of the cached one.
                                             */
                                            key={doctor.image || 'no-image'}
                                            component="img"
                                            height="200"
                                            image={
                                                doctorImageFailed || !doctor.image
                                                    ? 'https://via.placeholder.com/200?text=No+Image'
                                                    : doctor.image
                                            }
                                            alt={doctor.name}
                                            onError={() => setDoctorImageFailed(true)}
                                            sx={{ objectFit: 'cover', borderRadius: '4px 4px 0 0' }}
                                        />
                                        <CardContent>
                                            <Typography variant="h5" sx={{ fontWeight: 'bold' }}>
                                                Dr. {doctor.name}
                                            </Typography>
                                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                                {doctor.specializations || 'N/A'}
                                            </Typography>
                                            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mb: 1 }}>
                                                <StarIcon color="warning" fontSize="small" />
                                                <Typography variant="body2">{doctor.rating || 0}/5</Typography>
                                            </Stack>
                                            <Typography variant="body2" color="text.secondary">
                                                <strong>Department:</strong> {doctor.department || 'N/A'}
                                            </Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                <strong>Hospital:</strong> {doctor.hospital || 'N/A'}
                                            </Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                <strong>Qualifications:</strong> {doctor.qualifications || 'N/A'}
                                            </Typography>
                                            <Box sx={{ mt: 1.5 }}>
                                                <DoctorAvailabilitySummary view={availabilityView} />
                                            </Box>
                                            {doctor.consultationFee !== null && (
                                                <Typography
                                                    variant="h6"
                                                    sx={{ mt: 1.5, color: 'primary.main', fontWeight: 700 }}
                                                >
                                                    ${doctor.consultationFee.toFixed(2)}
                                                </Typography>
                                            )}
                                        </CardContent>
                                    </>
                                )}
                            </Card>
                        </Grid>

                        <Grid item xs={12} md={8}>
                            <Paper sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, boxShadow: 2 }}>
                                <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 1 }}>
                                    Choose a date and time
                                </Typography>

                                {availability?.timeZone && (
                                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 2 }}>
                                        <PublicIcon fontSize="small" color="action" />
                                        <Typography variant="caption" color="text.secondary">
                                            All times are shown in the doctor’s time zone ({availability.timeZone}).
                                        </Typography>
                                    </Stack>
                                )}

                                {availabilityLoading ? (
                                    <LoadingState label="Loading available times…" minHeight={200} />
                                ) : availabilityError ? (
                                    <ErrorState
                                        message={availabilityError}
                                        onRetry={loadAvailability}
                                        retryLabel="Refresh availability"
                                    />
                                ) : (
                                    <>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                                            Available dates
                                        </Typography>
                                        {bookableDays.length === 0 ? (
                                            <Alert severity="info" sx={{ mb: 3 }}>
                                                This doctor has no open appointment slots in the coming weeks.
                                            </Alert>
                                        ) : (
                                            <Stack
                                                direction="row"
                                                spacing={1}
                                                useFlexGap
                                                flexWrap="wrap"
                                                sx={{ mb: 3 }}
                                            >
                                                {bookableDays.map((day) => (
                                                    <Button
                                                        key={day.date}
                                                        onClick={() => handleDateChange(day.date)}
                                                        variant={selectedDate === day.date ? 'contained' : 'outlined'}
                                                        size="small"
                                                        aria-pressed={selectedDate === day.date}
                                                        sx={{ minWidth: 128, flexDirection: 'column', py: 1 }}
                                                    >
                                                        <span>{day.weekday || formatLocalDateKey(day.date)}</span>
                                                        <span style={{ fontSize: '0.72rem', opacity: 0.8 }}>
                                                            {formatLocalDateKey(day.date)}
                                                        </span>
                                                    </Button>
                                                ))}
                                            </Stack>
                                        )}

                                        {selectedDate && (
                                            <>
                                                <Stack
                                                    direction="row"
                                                    spacing={1}
                                                    alignItems="center"
                                                    justifyContent="space-between"
                                                    sx={{ mb: 1 }}
                                                >
                                                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                                        Available times on{' '}
                                                        {formatLocalDateKey(selectedDate, selectedDay?.weekday)}
                                                    </Typography>
                                                    <Button
                                                        size="small"
                                                        startIcon={<RefreshIcon />}
                                                        onClick={loadAvailability}
                                                        disabled={availabilityLoading}
                                                    >
                                                        Refresh
                                                    </Button>
                                                </Stack>

                                                {slots.length === 0 ? (
                                                    <Alert severity="info" sx={{ mb: 3 }}>
                                                        No times are free on this date. Please choose another date.
                                                    </Alert>
                                                ) : (
                                                    <Stack
                                                        direction="row"
                                                        spacing={1}
                                                        useFlexGap
                                                        flexWrap="wrap"
                                                        sx={{ mb: 3 }}
                                                    >
                                                        {slots.map((slot) => (
                                                            <Button
                                                                key={slot.time}
                                                                onClick={() => handleTimeChange(slot.time)}
                                                                variant={selectedTime === slot.time ? 'contained' : 'outlined'}
                                                                size="small"
                                                                aria-pressed={selectedTime === slot.time}
                                                            >
                                                                {formatSlotTime(slot)}
                                                            </Button>
                                                        ))}
                                                    </Stack>
                                                )}

                                                {selectedDay && selectedDay.remaining > 0 && (
                                                    <Typography variant="caption" color="text.secondary">
                                                        {selectedDay.remaining} of {selectedDay.capacity} daily places
                                                        still available.
                                                    </Typography>
                                                )}
                                            </>
                                        )}
                                    </>
                                )}

                                <Divider sx={{ my: 3 }} />

                                {selectedDate && selectedTime && (
                                    <Stack
                                        direction="row"
                                        spacing={1}
                                        alignItems="center"
                                        sx={{ mb: 2, flexWrap: 'wrap', gap: 1 }}
                                    >
                                        <AvailabilityPill
                                            label={formatLocalDateKey(selectedDate, selectedDay?.weekday)}
                                            tone="primary"
                                        />
                                        <AvailabilityPill
                                            label={formatSlotTime({ time: selectedTime })}
                                            tone="primary"
                                        />
                                        <AvailabilityPill label="Paid by card (Stripe)" tone="neutral" />
                                    </Stack>
                                )}

                                {submitError && (
                                    <Alert severity={submitAmbiguous ? 'warning' : 'error'} sx={{ mb: 2 }}>
                                        <AlertTitle sx={{ fontWeight: 700 }}>
                                            {submitAmbiguous
                                                ? 'We could not confirm your booking'
                                                : 'Your booking could not be completed'}
                                        </AlertTitle>
                                        {submitError}
                                        {submitAmbiguous && (
                                            <Typography variant="body2" sx={{ mt: 1 }}>
                                                Your slot may still have been reserved. Pressing confirm again is
                                                safe - the same request is reused, so you cannot end up with two
                                                appointments.
                                            </Typography>
                                        )}
                                    </Alert>
                                )}

                                {!user?.email ? (
                                    <Alert severity="info">
                                        Please sign in to book an appointment.
                                    </Alert>
                                ) : (
                                    <Button
                                        variant="contained"
                                        color="primary"
                                        size="large"
                                        fullWidth
                                        onClick={handleSubmit}
                                        disabled={!selectedDate || !selectedTime || submitting}
                                        startIcon={
                                            submitting ? (
                                                <CircularProgress size={20} color="inherit" />
                                            ) : (
                                                <EventAvailableIcon />
                                            )
                                        }
                                        sx={{ py: 1.5 }}
                                    >
                                        {submitting
                                            ? 'Preparing your booking…'
                                            : 'Confirm and pay securely'}
                                    </Button>
                                )}

                                <Stack
                                    direction="row"
                                    spacing={1}
                                    alignItems="center"
                                    justifyContent="center"
                                    sx={{ mt: 2 }}
                                >
                                    <CreditCardIcon fontSize="small" color="action" />
                                    <Typography variant="caption" color="text.secondary">
                                        Payment is taken on Stripe’s secure checkout page. The final price is
                                        confirmed by MediMart when your booking is created.
                                    </Typography>
                                </Stack>
                            </Paper>
                        </Grid>
                    </Grid>
                </Container>
            </Box>
        </>
    );
};

export default BookAppointment;

