/**
 * ============================================================================
 *  Patient - Stripe Checkout return
 * ============================================================================
 *  Stripe returns the patient to a FIXED success/cancel URL that is
 *  configured on the server, so the return URL carries no appointment id of
 *  its own. The appointment of the return is therefore remembered in the
 *  browser for the moment between the redirect and the return.
 *
 *  WHAT THIS PAGE DOES
 *  -------------------
 *  - It reads the appointment id from the browser (NEVER from the URL).
 *  - It asks the BACKEND for the real appointment and payment status.
 *  - It shows "paid" and "confirmed" ONLY when the backend reports them.
 *  - It never assumes a payment just because the patient came back.
 *
 *  WHAT THIS PAGE NEVER DOES
 *  --------------------------
 *  - It never marks an appointment as paid or cancelled on its own.
 *  - It never trusts an identifier from the URL as proof of ownership. The
 *    backend enforces the ownership of every appointment request.
 *  - It never cancels the reservation on a Stripe cancellation - the
 *    reservation is released by the backend, or it simply expires.
 * ============================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    Container,
    Divider,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import Navigations from '../../Shared/Navigations/Navigations';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import AvailabilityPill from '../../../components/ui/AvailabilityPill';
import {
    appointmentLifecycleLabel,
    appointmentLifecycleTone,
    appointmentPaymentLabel,
    appointmentPaymentTone,
    describeAppointmentError,
    fetchAppointmentById,
    forgetPendingAppointment,
    formatLocalDateKey,
    isCanonicalAppointment,
    readPendingAppointment,
} from '../../../services/appointmentService';

/**
 * The patient returns from Stripe.
 *
 * @param {{outcome: 'success' | 'cancel'}} props the outcome of the checkout
 */
const AppointmentPaymentReturn = ({ outcome }) => {
    const navigate = useNavigate();
    const isSuccess = outcome === 'success';

    const [appointment, setAppointment] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    /**
     * Reads the REAL status of the appointment from the backend.
     */
    const loadStatus = useCallback(async () => {
        const pending = readPendingAppointment();
        if (!pending?.appointmentId) {
            setLoading(false);
            setError(
                'We could not identify the appointment of this payment. Please open your appointment list to see its current status.'
            );
            return;
        }

        setLoading(true);
        setError('');
        try {
            const result = await fetchAppointmentById(pending.appointmentId);
            setAppointment(result);
        } catch (requestError) {
            setAppointment(null);
            setError(describeAppointmentError(requestError));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadStatus();
    }, [loadStatus]);

    // The pending record has served its purpose once the status was read.
    useEffect(() => {
        forgetPendingAppointment();
    }, []);

    /**
     * The message of the successful return.
     *
     * The wording depends ONLY on what the backend reported. A payment that
     * is still pending is shown as pending, never as paid.
     */
    const successMessage = () => {
        if (!appointment) return null;

        const isPaid = appointment.paymentStatus === 'paid';
        const isConfirmed = appointment.appointmentStatus === 'Confirmed';

        if (isPaid && isConfirmed) {
            return {
                severity: 'success',
                icon: <CheckCircleOutlineIcon color="success" />,
                title: 'Your appointment is confirmed',
                text: 'The payment was received and your appointment is confirmed.',
            };
        }
        if (appointment.paymentStatus === 'pending') {
            return {
                severity: 'info',
                icon: <HourglassEmptyIcon color="info" />,
                title: 'Your payment is still being processed',
                text: 'Stripe has not confirmed the payment yet. Your appointment stays reserved while this happens - refresh the status in a moment.',
            };
        }
        if (appointment.paymentStatus === 'failed') {
            return {
                severity: 'error',
                icon: <CreditCardIcon color="error" />,
                title: 'The payment could not be completed',
                text: 'The payment was not completed, so this appointment was not confirmed. You can book the slot again if it is still free.',
            };
        }
        if (appointment.appointmentStatus === 'Expired') {
            return {
                severity: 'warning',
                icon: <HourglassEmptyIcon color="warning" />,
                title: 'The reservation has expired',
                text: 'The payment window of this reservation has passed, so the appointment was released. You can book the slot again.',
            };
        }
        if (appointment.appointmentStatus === 'Cancelled') {
            return {
                severity: 'warning',
                icon: <HourglassEmptyIcon color="warning" />,
                title: 'This appointment was cancelled',
                text: 'The appointment is no longer active.',
            };
        }
        return {
            severity: 'info',
            icon: <HourglassEmptyIcon color="info" />,
            title: 'Your booking is recorded',
            text: 'The payment status is still being confirmed by Stripe. Refresh the status in a moment to see the final result.',
        };
    };

    const message = isSuccess ? successMessage() : null;

    return (
        <>
            <Navigations />
            <Box sx={{ backgroundColor: '#f5f5f5', py: 6, minHeight: '100vh' }}>
                <Container maxWidth="sm">
                    <Paper sx={{ p: { xs: 2, sm: 4 }, borderRadius: 3, boxShadow: 2 }}>
                        <Stack alignItems="center" spacing={1} sx={{ mb: 3, textAlign: 'center' }}>
                            <EventAvailableIcon color="primary" sx={{ fontSize: 48 }} />
                            <Typography variant="h5" sx={{ fontWeight: 700 }}>
                                {isSuccess ? 'Payment received' : 'Checkout cancelled'}
                            </Typography>
                        </Stack>

                        {loading ? (
                            <LoadingState label="Checking your appointment status…" minHeight={180} />
                        ) : error ? (
                            <>
                                <ErrorState message={error} onRetry={loadStatus} retryLabel="Check again" />
                                <Stack spacing={1.5} sx={{ mt: 3 }}>
                                    <Button
                                        variant="contained"
                                        component={RouterLink}
                                        to="/dashboard/myappointments"
                                        fullWidth
                                    >
                                        Go to my appointments
                                    </Button>
                                    <Button variant="outlined" onClick={() => navigate('/doctors')} fullWidth>
                                        Find another doctor
                                    </Button>
                                </Stack>
                            </>
                        ) : (
                            <>
                                {isSuccess && message && (
                                    <Alert severity={message.severity} icon={message.icon} sx={{ mb: 3 }}>
                                        <AlertTitle sx={{ fontWeight: 700 }}>{message.title}</AlertTitle>
                                        {message.text}
                                    </Alert>
                                )}

                                {!isSuccess && (
                                    <Alert severity="warning" sx={{ mb: 3 }}>
                                        <AlertTitle sx={{ fontWeight: 700 }}>
                                            The Stripe checkout was cancelled
                                        </AlertTitle>
                                        You were not charged. The reserved slot has not been released yet - it
                                        stays reserved until the payment window passes, and you can cancel it from
                                        your appointment list at any time.
                                    </Alert>
                                )}

                                {appointment && (
                                    <>
                                        <Divider sx={{ my: 2 }} />
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                                            Your appointment
                                        </Typography>
                                        <Typography variant="body2" sx={{ mb: 0.5 }}>
                                            <strong>Doctor:</strong>{' '}
                                            {appointment.doctorName || 'Your doctor'}
                                        </Typography>
                                        <Typography variant="body2" sx={{ mb: 0.5 }}>
                                            <strong>Date:</strong>{' '}
                                            {formatLocalDateKey(appointment.localDateKey) || appointment.time}
                                        </Typography>
                                        <Typography variant="body2" sx={{ mb: 1.5 }}>
                                            <strong>Time:</strong> {appointment.time}
                                            {appointment.timeZone ? ` (${appointment.timeZone})` : ''}
                                        </Typography>

                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            sx={{ mb: 2, flexWrap: 'wrap', gap: 1 }}
                                        >
                                            {isCanonicalAppointment(appointment) ? (
                                                <>
                                                    <AvailabilityPill
                                                        label={appointmentLifecycleLabel(
                                                            appointment.appointmentStatus
                                                        )}
                                                        tone={appointmentLifecycleTone(
                                                            appointment.appointmentStatus
                                                        )}
                                                    />
                                                    <AvailabilityPill
                                                        label={appointmentPaymentLabel(
                                                            appointment.paymentStatus
                                                        )}
                                                        tone={appointmentPaymentTone(
                                                            appointment.paymentStatus
                                                        )}
                                                    />
                                                </>
                                            ) : (
                                                <AvailabilityPill label={appointment.status} tone="neutral" />
                                            )}
                                        </Stack>
                                    </>
                                )}

                                <Stack spacing={1.5}>
                                    <Button
                                        variant="contained"
                                        component={RouterLink}
                                        to="/dashboard/myappointments"
                                        fullWidth
                                    >
                                        Go to my appointments
                                    </Button>
                                    <Button
                                        variant="outlined"
                                        onClick={loadStatus}
                                        disabled={loading}
                                        fullWidth
                                    >
                                        Refresh status
                                    </Button>
                                    <Button variant="text" onClick={() => navigate('/doctors')} fullWidth>
                                        Find another doctor
                                    </Button>
                                </Stack>
                            </>
                        )}
                    </Paper>
                </Container>
            </Box>
        </>
    );
};

export default AppointmentPaymentReturn;

