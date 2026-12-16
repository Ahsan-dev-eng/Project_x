import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
    Box,
    Button,
    Container,
    Divider,
    GridLegacy as Grid,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EventNoteIcon from '@mui/icons-material/EventNote';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import AvailabilityPill from '../../../components/ui/AvailabilityPill';
import DoctorAppointmentStatusChip from './DoctorAppointmentStatusChip';
import {
    formatAppointmentDate,
    formatAppointmentTime,
} from './doctorDashboardFormatting';
import {
    describeDoctorDashboardError,
    fetchDoctorAppointment,
} from '../../../services/doctorDashboardService';
import {
    appointmentPaymentLabel,
    appointmentPaymentTone,
} from '../../../services/appointmentService';

/**
 * One labelled value of the appointment.
 */
const DetailField = ({ label, value }) => (
    <Box role="group" aria-label={label} sx={{ minWidth: 0 }}>
        <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
        >
            {label}
        </Typography>
        <Typography
            role="definition"
            variant="body2"
            sx={{ fontWeight: 600, mt: 0.25, wordBreak: 'break-word' }}
        >
            {value || '—'}
        </Typography>
    </Box>
);

/**
 * Doctor Dashboard — Appointment Details.
 *
 * A READ-ONLY view of ONE of the authenticated doctor's appointments.
 *
 * The backend scopes the lookup to the doctor's own appointments, so an
 * appointment of another doctor answers with the SAME 404 as an id that does
 * not exist. The frontend therefore never offers a way to look up somebody
 * else's appointment.
 *
 * When the doctor opens an appointment from the list, the list already holds
 * every displayed field, so it is reused and no second request is made. A
 * direct visit to the URL always loads the appointment from the backend.
 *
 * TWO STATES, TWO DISPLAYS
 * ------------------------
 * The BOOKING status and the PAYMENT status are shown separately. The booking
 * status comes from the canonical `appointmentStatus` through the
 * `bookingStatusLabel` the normaliser derived from it, and the payment status
 * comes from the canonical `paymentStatus`. Neither one is ever derived from
 * the other, and a record without a canonical booking status reads "Unknown"
 * instead of a false "Booked".
 */
const DoctorAppointmentDetails = () => {
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();

    /** The appointment handed over by the list, when there is one. */
    const seeded = location.state?.appointment || null;

    const [appointment, setAppointment] = useState(seeded);
    const [loading, setLoading] = useState(!seeded);
    const [error, setError] = useState('');
    const [notFound, setNotFound] = useState(false);

    /** A late response must never write into an unmounted component. */
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const loadAppointment = useCallback(async () => {
        setLoading(true);
        setError('');
        setNotFound(false);
        try {
            const result = await fetchDoctorAppointment(id);
            if (!mountedRef.current) return;
            setAppointment(result);
        } catch (err) {
            if (!mountedRef.current) return;
            setAppointment(null);
            // A 404 means the appointment does not exist OR belongs to another
            // doctor. The backend answers both the same way on purpose.
            if (err?.response?.status === 404) {
                setNotFound(true);
            } else {
                setError(
                    describeDoctorDashboardError(
                        err,
                        'We could not load this appointment. Please try again.'
                    )
                );
            }
        } finally {
            if (mountedRef.current) setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        // The list already carries every displayed field, so it is reused and
        // the backend is not asked for the very same appointment again.
        if (seeded) return undefined;
        loadAppointment();
        return undefined;
    }, [seeded, loadAppointment]);

    const goBack = useCallback(() => {
        navigate('/doctor/dashboard/appointments');
    }, [navigate]);

    if (loading) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <LoadingState label="Loading the appointment…" minHeight={280} />
            </Container>
        );
    }

    if (notFound) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <Button startIcon={<ArrowBackIcon />} onClick={goBack} sx={{ mb: 2 }}>
                    Back to My Appointments
                </Button>
                <EmptyState
                    icon={<EventNoteIcon />}
                    title="Appointment not found"
                    description="This appointment does not exist, or it belongs to another doctor."
                    actionLabel="Back to My Appointments"
                    onAction={goBack}
                />
            </Container>
        );
    }

    if (error) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <Button startIcon={<ArrowBackIcon />} onClick={goBack} sx={{ mb: 2 }}>
                    Back to My Appointments
                </Button>
                <ErrorState message={error} onRetry={loadAppointment} retryLabel="Try again" />
            </Container>
        );
    }

    if (!appointment) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <EmptyState
                    icon={<EventNoteIcon />}
                    title="Appointment not found"
                    description="This appointment could not be loaded."
                    actionLabel="Back to My Appointments"
                    onAction={goBack}
                />
            </Container>
        );
    }

    const patientName = appointment.patient?.name || 'Patient details unavailable';
    const patientEmail = appointment.patient?.email || appointment.userEmail || '—';

    return (
        <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
            <Button startIcon={<ArrowBackIcon />} onClick={goBack} sx={{ mb: 2 }}>
                Back to My Appointments
            </Button>

            <Paper
                sx={{
                    p: { xs: 2.5, sm: 3.5 },
                    borderRadius: 3,
                    boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.14)',
                    border: '1px solid',
                    borderColor: 'divider',
                }}
            >
                <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={2}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                >
                    <Stack direction="row" spacing={1.5} alignItems="flex-start">
                        <EventNoteIcon color="primary" sx={{ mt: 0.5 }} />
                        <Box sx={{ minWidth: 0 }}>
                            <Typography variant="h4" sx={{ fontWeight: 800 }}>
                                Appointment Details
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                The appointment booked with you.
                            </Typography>
                        </Box>
                    </Stack>
                    <Stack
                        direction="row"
                        spacing={1}
                        sx={{ flexWrap: 'wrap', gap: 0.5 }}
                    >
                        <DoctorAppointmentStatusChip status={appointment.bookingStatusLabel} />
                        <AvailabilityPill
                            label={appointmentPaymentLabel(appointment.paymentStatus)}
                            tone={appointmentPaymentTone(appointment.paymentStatus)}
                        />
                    </Stack>
                </Stack>

                <Divider sx={{ my: 2.5 }} />

                <Grid container spacing={3}>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailField label="Patient" value={patientName} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailField label="Patient email" value={patientEmail} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailField label="Appointment ID" value={appointment._id} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailField
                            label="Appointment date"
                            value={formatAppointmentDate(appointment.date)}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailField
                            label="Appointment time"
                            value={formatAppointmentTime(appointment.time)}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailField label="Status" value={appointment.bookingStatusLabel} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailField
                            label="Payment status"
                            value={appointmentPaymentLabel(appointment.paymentStatus)}
                        />
                    </Grid>
                </Grid>

                <Divider sx={{ my: 2.5 }} />

                <Typography variant="body2" color="text.secondary">
                    This view is read only. The booking status and the payment status are
                    reported separately by the backend: "Booked" means the appointment was
                    confirmed, and "Paid" means the patient has paid for it - a paid
                    appointment is not a booked one. "Payment pending" means the payment
                    has not been confirmed yet.
                </Typography>
            </Paper>
        </Container>
    );
};

export default DoctorAppointmentDetails;
