/**
 * ============================================================================
 *  Patient - My appointments
 * ============================================================================
 *  The appointment history of the signed-in patient.
 *
 *  The page reads `GET /appointments/:userEmail`, which the backend answers
 *  for the OWNING patient only, so the history of another patient is never
 *  readable.
 *
 *  TWO STATES, TWO LABELS
 *  ----------------------
 *  The backend keeps the LIFECYCLE of an appointment (`Reserved`,
 *  `Confirmed`, `Completed`, `Cancelled`, `Expired`) and its PAYMENT
 *  (`pending`, `paid`, `failed`, `refunded`, `refund_pending`) apart. The
 *  page therefore shows them as two separate chips - a paid appointment is
 *  `Confirmed`, and a `Paid` legacy status is NOT a confirmation.
 *
 *  CANCELLATION
 *  ------------
 *  A canonical appointment is cancelled through
 *  `PUT /appointments/:id/cancel`. The backend releases the reserved
 *  capacity exactly once and REFUSES a paid appointment - a refund has to
 *  be requested separately, so no refund is ever promised here.
 * ============================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
    Box,
    Container,
    Typography,
    GridLegacy as Grid,
    Card,
    CardContent,
    Button,
    Alert,
    Stack,
    Divider,
} from '@mui/material';
import dayjs from 'dayjs';
import swal from '../../../services/notification';
import useAuth from '../../../Hooks/useAuth';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import AvailabilityPill from '../../../components/ui/AvailabilityPill';
import {
    appointmentLifecycleLabel,
    appointmentLifecycleTone,
    appointmentPaymentLabel,
    appointmentPaymentTone,
    cancelAppointment,
    describeAppointmentError,
    fetchPatientAppointments,
    formatLocalDateKey,
    isCanonicalAppointment,
} from '../../../services/appointmentService';

const MyAppointment = () => {
    const { user, profile, token } = useAuth();
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    /** The id of the appointment that is being cancelled right now. */
    const [cancellingId, setCancellingId] = useState('');

    /**
     * The email the backend knows the patient by.
     *
     * The backend compares the email in the path with ITS OWN stored email,
     * and that stored email is lower-cased and trimmed. The database profile
     * is therefore preferred, and the Firebase address is normalised the
     * same way as a fallback.
     */
    const patientEmail =
        profile?.email || (typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '');

    const loadAppointments = useCallback(async () => {
        if (!patientEmail) {
            setLoading(false);
            return;
        }
        try {
            const result = await fetchPatientAppointments(patientEmail);
            setAppointments(result);
            setError('');
        } catch (err) {
            console.error('Error fetching appointments:', err.response?.data || err.message);
            setAppointments([]);
            setError(describeAppointmentError(err));
        } finally {
            setLoading(false);
        }
    }, [patientEmail]);

    useEffect(() => {
        setLoading(true);
        loadAppointments();
    }, [loadAppointments, token]);

    /**
     * Cancels an appointment that is still reserved and still unpaid.
     *
     * The backend releases the reserved capacity exactly once and refuses a
     * paid appointment, so the real answer of the backend is shown.
     */
    const handleCancel = async (appointment) => {
        const confirmed = await swal.fire({
            title: 'Cancel this appointment?',
            text: 'The reserved slot will be released for other patients. This cannot be undone.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Yes, cancel it',
        });

        if (!confirmed?.isConfirmed) return;

        setCancellingId(appointment._id);
        try {
            const result = await cancelAppointment(appointment._id, appointment);
            if (result.cancelled) {
                swal.fire({
                    title: 'Cancelled',
                    text: 'Your appointment has been cancelled and the slot was released.',
                    icon: 'success',
                    timer: 2500,
                    showConfirmButton: false,
                });
            } else {
                swal.fire({
                    title: 'Not cancelled',
                    text: 'The backend did not cancel this appointment. Please try again.',
                    icon: 'warning',
                    timer: 2500,
                    showConfirmButton: false,
                });
            }
            await loadAppointments();
        } catch (err) {
            console.error('Error cancelling appointment:', err.response?.data || err.message);
            swal.fire({
                title: 'Error!',
                text: describeAppointmentError(err),
                icon: 'error',
                timer: 3000,
                showConfirmButton: false,
            });
        } finally {
            setCancellingId('');
        }
    };

    /**
     * True when the appointment may still be cancelled by the patient.
     *
     * Only a reserved, still unpaid appointment can be cancelled - the
     * backend refuses every other state.
     */
    const canCancel = (appointment) =>
        isCanonicalAppointment(appointment) &&
        appointment.appointmentStatus === 'Reserved' &&
        appointment.paymentStatus === 'pending';

    /**
     * The date of the appointment, as the doctor sees it.
     */
    const appointmentDateLabel = (appointment) => {
        if (appointment.localDateKey) {
            return formatLocalDateKey(appointment.localDateKey);
        }
        return appointment.date ? dayjs(appointment.date).format('D MMM YYYY') : 'N/A';
    };

    /**
     * The amount the backend charged for the appointment.
     */
    const appointmentAmountLabel = (appointment) => {
        if (appointment.total !== null) {
            return `$${appointment.total} ${String(appointment.currency || 'usd').toUpperCase()}`;
        }
        if (typeof appointment.doctorFee === 'number') {
            return `$${appointment.doctorFee.toFixed(2)}`;
        }
        return 'N/A';
    };

    return (
        <Box sx={{ backgroundColor: '#f5f5f5', py: 6, minHeight: '100vh' }}>
            <Container maxWidth="lg">
                <Typography
                    variant="h4"
                    align="center"
                    sx={{
                        fontWeight: 'bold',
                        mb: 4,
                        color: '#0066cc',
                        textTransform: 'uppercase',
                        letterSpacing: 1.2,
                    }}
                >
                    My Appointments
                </Typography>

                {loading ? (
                    <LoadingState label="Loading your appointments…" minHeight={220} />
                ) : error ? (
                    <ErrorState message={error} onRetry={loadAppointments} retryLabel="Try again" />
                ) : appointments.length === 0 ? (
                    <Alert severity="info" sx={{ my: 2, mx: 'auto', maxWidth: '600px' }}>
                        No appointments found.
                    </Alert>
                ) : (
                    <Grid container spacing={3}>
                        {appointments.map((appointment) => (
                            <Grid item xs={12} sm={6} md={4} key={appointment._id}>
                                <Card
                                    sx={{
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                                        borderRadius: 2,
                                        height: '100%',
                                        display: 'flex',
                                        flexDirection: 'column',
                                    }}
                                >
                                    <CardContent sx={{ bgcolor: '#fff', p: 3, flexGrow: 1 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#333' }}>
                                            {appointment.doctorName || 'Unknown Doctor'}
                                        </Typography>

                                        <Typography variant="body2" sx={{ color: '#666', mb: 1 }}>
                                            Date: {appointmentDateLabel(appointment)}
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: '#666', mb: 1 }}>
                                            Time: {appointment.time || 'N/A'}
                                            {appointment.timeZone
                                                ? ` (${appointment.timeZone})`
                                                : ''}
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: '#666', mb: 2 }}>
                                            Fee: {appointmentAmountLabel(appointment)}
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

                                        {appointment.paymentStatus === 'pending' && (
                                            <Alert severity="info" sx={{ mb: 2 }}>
                                                The payment has not been confirmed yet, so this appointment is
                                                still reserved.
                                            </Alert>
                                        )}

                                        <Divider sx={{ mb: 2 }} />

                                        <Stack spacing={1}>
                                            {canCancel(appointment) && (
                                                <Button
                                                    variant="outlined"
                                                    color="error"
                                                    size="small"
                                                    onClick={() => handleCancel(appointment)}
                                                    disabled={cancellingId === appointment._id}
                                                >
                                                    {cancellingId === appointment._id
                                                        ? 'Cancelling…'
                                                        : 'Cancel appointment'}
                                                </Button>
                                            )}
                                            {!canCancel(appointment) &&
                                                isCanonicalAppointment(appointment) && (
                                                    <Typography variant="caption" color="text.secondary">
                                                        This appointment can no longer be cancelled online.
                                                    </Typography>
                                                )}
                                        </Stack>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Container>
        </Box>
    );
};

export default MyAppointment;

