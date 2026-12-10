import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Avatar,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Container,
    Divider,
    GridLegacy as Grid,
    LinearProgress,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import BadgeIcon from '@mui/icons-material/Badge';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import EventNoteIcon from '@mui/icons-material/EventNote';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import PaidIcon from '@mui/icons-material/Paid';
import PeopleIcon from '@mui/icons-material/People';
import ScheduleIcon from '@mui/icons-material/Schedule';
import TodayIcon from '@mui/icons-material/Today';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import useAuth from '../../../Hooks/useAuth';
import {
    applicationStatusLabel,
    applicationStatusTone,
} from '../../../services/doctorApplicationsService';
import {
    describeDoctorDashboardError,
    fetchDoctorDashboardOverview,
    fetchDoctorProfile,
} from '../../../services/doctorDashboardService';

/**
 * One metric of the dashboard summary.
 *
 * Every value comes from the `counts` of `GET /doctor/dashboard/overview`, so
 * nothing on this card is invented by the frontend.
 */
const SummaryCard = ({ label, value, icon, tone }) => (
    <Card
        sx={{
            height: '100%',
            borderRadius: 3,
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.08)',
            border: '1px solid',
            borderColor: 'divider',
        }}
    >
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
                <Avatar
                    variant="rounded"
                    sx={{ bgcolor: `${tone}.light`, color: `${tone}.dark`, width: 44, height: 44 }}
                >
                    {icon}
                </Avatar>
                {/* The metric and its label form one group, so a screen reader
                    announces the number together with its meaning. */}
                <Box role="group" aria-label={label} sx={{ minWidth: 0 }}>
                    <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.1 }}>
                        {value}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" noWrap>
                        {label}
                    </Typography>
                </Box>
            </Stack>
        </CardContent>
    </Card>
);

/**
 * One of the appointment sections of the overview.
 *
 * The detailed appointment list belongs to a later phase, so the panel shows
 * the real counter from the overview and an explicit empty/pending state
 * instead of a fabricated list.
 */
const AppointmentPanel = ({
    title,
    icon,
    count,
    emptyTitle,
    emptyDescription,
    pendingDescription,
    onOpen,
}) => (
    <Paper
        sx={{
            height: '100%',
            p: { xs: 2, sm: 2.5 },
            borderRadius: 3,
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.08)',
            border: '1px solid',
            borderColor: 'divider',
        }}
    >
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                {icon}
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {title}
                </Typography>
            </Stack>
            <Chip label={count} size="small" color="primary" sx={{ fontWeight: 700 }} />
        </Stack>
        <Divider sx={{ mb: 2 }} />
        {count === 0 ? (
            <EmptyState
                compact
                icon={icon}
                title={emptyTitle}
                description={emptyDescription}
            />
        ) : (
            <Box sx={{ textAlign: 'center', py: 3 }}>
                <Typography variant="body2" color="text.secondary">
                    {pendingDescription}
                </Typography>
                <Button variant="outlined" size="small" sx={{ mt: 2 }} onClick={onOpen}>
                    Open My Appointments
                </Button>
            </Box>
        )}
    </Paper>
);

/**
 * A shortcut to another section of the Doctor Dashboard.
 */
const QuickAction = ({ title, description, icon, actionLabel, onClick }) => (
    <Card
        role="group"
        aria-label={title}
        sx={{
            height: '100%',
            p: 2.5,
            borderRadius: 3,
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.08)',
            border: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
        }}
    >
        <Stack direction="row" spacing={1.25} alignItems="center">
            <Avatar variant="rounded" sx={{ bgcolor: 'primary.light', color: 'primary.dark' }}>
                {icon}
            </Avatar>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
                {title}
            </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ flexGrow: 1 }}>
            {description}
        </Typography>
        <Button variant="outlined" onClick={onClick} sx={{ alignSelf: 'flex-start' }}>
            {actionLabel}
        </Button>
    </Card>
);

/**
 * Doctor Dashboard — the overview.
 *
 * It shows the doctor's own professional profile, the verification state, how
 * complete the professional profile is and the appointment counters that the
 * backend aggregates for this doctor.
 *
 * The profile and the overview are two SEPARATE requests, so each of them has
 * its own loading and error state: a failure of one never hides the other.
 */
const DoctorDashboardHome = () => {
    const navigate = useNavigate();
    const { user } = useAuth();

    const [profile, setProfile] = useState(null);
    const [overview, setOverview] = useState(null);
    const [profileLoading, setProfileLoading] = useState(true);
    const [overviewLoading, setOverviewLoading] = useState(true);
    const [profileError, setProfileError] = useState('');
    const [overviewError, setOverviewError] = useState('');

    /**
     * A response that arrives after the component was unmounted must never
     * write into the React state.
     */
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const loadProfile = useCallback(async () => {
        setProfileLoading(true);
        setProfileError('');
        try {
            const result = await fetchDoctorProfile();
            if (!mountedRef.current) return;
            setProfile(result);
        } catch (err) {
            if (!mountedRef.current) return;
            setProfile(null);
            setProfileError(
                describeDoctorDashboardError(
                    err,
                    'We could not load your doctor profile. Please try again.'
                )
            );
        } finally {
            if (mountedRef.current) setProfileLoading(false);
        }
    }, []);

    const loadOverview = useCallback(async () => {
        setOverviewLoading(true);
        setOverviewError('');
        try {
            const result = await fetchDoctorDashboardOverview();
            if (!mountedRef.current) return;
            setOverview(result);
        } catch (err) {
            if (!mountedRef.current) return;
            setOverview(null);
            setOverviewError(
                describeDoctorDashboardError(
                    err,
                    'We could not load your dashboard summary. Please try again.'
                )
            );
        } finally {
            if (mountedRef.current) setOverviewLoading(false);
        }
    }, []);

    useEffect(() => {
        loadProfile();
        loadOverview();
    }, [loadProfile, loadOverview]);

    /** The professional name, falling back to the signed-in account name. */
    const doctorName = profile?.name || user?.displayName || 'Doctor';

    const counts = overview?.counts || {};

    /** The verification state, preferring the overview because it is fresher. */
    const verificationStatus =
        overview?.verificationStatus || profile?.verificationStatus || '';

    const profileCompletion = overview?.profileCompletion ?? profile?.profileCompletion ?? 0;
    const profileComplete = overview?.profileComplete ?? profile?.profileComplete ?? false;

    if (profileLoading && overviewLoading) {
        return (
            <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 } }}>
                <LoadingState label="Loading your doctor dashboard…" minHeight={320} />
            </Container>
        );
    }

    const summaryCards = [
        {
            label: 'Total appointments',
            value: counts.appointments ?? 0,
            icon: <EventNoteIcon fontSize="small" />,
            tone: 'primary',
        },
        {
            label: 'Appointments today',
            value: counts.appointmentsToday ?? 0,
            icon: <TodayIcon fontSize="small" />,
            tone: 'info',
        },
        {
            label: 'Upcoming appointments',
            value: counts.appointmentsUpcoming ?? 0,
            icon: <ScheduleIcon fontSize="small" />,
            tone: 'success',
        },
        {
            label: 'Pending appointments',
            value: counts.appointmentsPending ?? 0,
            icon: <HourglassEmptyIcon fontSize="small" />,
            tone: 'warning',
        },
        {
            label: 'Paid appointments',
            value: counts.appointmentsPaid ?? 0,
            icon: <PaidIcon fontSize="small" />,
            tone: 'success',
        },
        {
            label: 'Consenting patients',
            value: counts.consentingPatients ?? 0,
            icon: <PeopleIcon fontSize="small" />,
            tone: 'secondary',
        },
    ];

    const quickActions = [
        {
            title: 'My Profile',
            description:
                'Review the professional information patients see in the MediMart doctor directory.',
            icon: <BadgeIcon fontSize="small" />,
            actionLabel: 'Open My Profile',
            onClick: () => navigate('/doctor/dashboard/profile'),
        },
        {
            title: 'Availability',
            description:
                'Set the weekdays and working hours patients can book an appointment with you.',
            icon: <EventAvailableIcon fontSize="small" />,
            actionLabel: 'Open Availability',
            onClick: () => navigate('/doctor/dashboard/availability'),
        },
        {
            title: 'My Appointments',
            description: 'See the appointments patients have booked with you.',
            icon: <EventNoteIcon fontSize="small" />,
            actionLabel: 'Open My Appointments',
            onClick: () => navigate('/doctor/dashboard/appointments'),
        },
        {
            title: 'My Patients',
            description: 'Find the patients who look after your care.',
            icon: <PeopleIcon fontSize="small" />,
            actionLabel: 'Open My Patients',
            onClick: () => navigate('/doctor/dashboard/patients'),
        },
    ];



    return (
        <Container maxWidth="xl" sx={{ py: { xs: 2, md: 3 } }}>
            {/* Welcome, verification state and profile completion. */}
            <Paper
                sx={{
                    p: { xs: 2.5, sm: 3.5 },
                    mb: 3,
                    borderRadius: 3,
                    boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.14)',
                    border: '1px solid',
                    borderColor: 'divider',
                }}
            >
                <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    spacing={3}
                    justifyContent="space-between"
                    alignItems={{ xs: 'stretch', md: 'center' }}
                >
                    <Box sx={{ minWidth: 0 }}>
                        <Typography
                            variant="overline"
                            color="primary"
                            sx={{ fontWeight: 700, letterSpacing: 1 }}
                        >
                            Doctor Dashboard
                        </Typography>
                        <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5 }}>
                            Welcome, {doctorName}
                        </Typography>
                        <Stack
                            direction="row"
                            spacing={1}
                            alignItems="center"
                            sx={{ mt: 1.5, flexWrap: 'wrap', gap: 1 }}
                        >
                            <Chip
                                icon={<VerifiedUserIcon />}
                                label={applicationStatusLabel(verificationStatus)}
                                color={applicationStatusTone(verificationStatus)}
                                size="small"
                                sx={{ fontWeight: 700 }}
                            />
                            <Chip
                                label={profileComplete ? 'Profile complete' : 'Profile incomplete'}
                                color={profileComplete ? 'success' : 'warning'}
                                size="small"
                                variant="outlined"
                                sx={{ fontWeight: 600 }}
                            />
                        </Stack>
                    </Box>

                    <Box sx={{ minWidth: { xs: '100%', md: 260 } }}>
                        <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            sx={{ mb: 1 }}
                        >
                            <Typography variant="body2" color="text.secondary">
                                Profile completion
                            </Typography>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                {profileCompletion}%
                            </Typography>
                        </Stack>
                        <LinearProgress
                            variant="determinate"
                            value={profileCompletion}
                            color={profileComplete ? 'success' : 'warning'}
                            sx={{ height: 8, borderRadius: 4, bgcolor: 'action.hover' }}
                        />
                        {!profileComplete && (
                            <Typography
                                variant="caption"
                                color="text.secondary"
                                sx={{ display: 'block', mt: 1 }}
                            >
                                Complete your professional profile so patients find you in the
                                MediMart doctor directory.
                            </Typography>
                        )}
                    </Box>
                </Stack>
            </Paper>

            {/* A failure of one request never hides the other one. */}
            {profileError && (
                <Box sx={{ mb: 3 }}>
                    <ErrorState message={profileError} onRetry={loadProfile} retryLabel="Try again" />
                </Box>
            )}

            {overviewError && (
                <Box sx={{ mb: 3 }}>
                    <ErrorState
                        message={overviewError}
                        onRetry={loadOverview}
                        retryLabel="Try again"
                    />
                </Box>
            )}

            {/* The appointment counters of the backend overview. */}
            {!overviewError && (
                <Grid container spacing={2.5} sx={{ mb: 3 }}>
                    {summaryCards.map((card) => (
                        <Grid item xs={12} sm={6} md={4} lg={2} key={card.label}>
                            <SummaryCard {...card} />
                        </Grid>
                    ))}
                </Grid>
            )}


            {/* The upcoming and the recent appointment sections. */}
            {!overviewError && (
                <Grid container spacing={3} sx={{ mb: 3 }}>
                    <Grid item xs={12} md={6}>
                        <AppointmentPanel
                            title="Upcoming appointments"
                            icon={<ScheduleIcon color="primary" />}
                            count={counts.appointmentsUpcoming ?? 0}
                            emptyTitle="No upcoming appointments"
                            emptyDescription="You have no appointments scheduled from today onwards."
                            pendingDescription="Your upcoming appointments are listed in full in My Appointments."
                            onOpen={() => navigate('/doctor/dashboard/appointments')}
                        />
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <AppointmentPanel
                            title="Recent appointments"
                            icon={<EventAvailableIcon color="primary" />}
                            count={counts.appointments ?? 0}
                            emptyTitle="No appointments yet"
                            emptyDescription="When a patient books an appointment with you it will appear here."
                            pendingDescription="Your appointment history is listed in full in My Appointments."
                            onOpen={() => navigate('/doctor/dashboard/appointments')}
                        />
                    </Grid>
                </Grid>
            )}

            {/* Quick navigation to the other Doctor Dashboard sections. */}
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                Quick navigation
            </Typography>
            <Grid container spacing={2.5}>
                {quickActions.map((action) => (
                    <Grid item xs={12} sm={6} md={4} key={action.title}>
                        <QuickAction {...action} />
                    </Grid>
                ))}
            </Grid>
        </Container>
    );
};

export default DoctorDashboardHome;

