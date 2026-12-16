import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Button,
    Chip,
    Container,
    FormControl,
    InputLabel,
    MenuItem,
    Pagination,
    Paper,
    Select,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from '@mui/material';
import EventNoteIcon from '@mui/icons-material/EventNote';
import ClearIcon from '@mui/icons-material/Clear';
import RefreshIcon from '@mui/icons-material/Refresh';
import VisibilityIcon from '@mui/icons-material/Visibility';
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
    DOCTOR_APPOINTMENT_PAGE_SIZE,
    DOCTOR_APPOINTMENT_SORTS,
    DOCTOR_APPOINTMENT_STATUSES,
    fetchDoctorAppointments,
} from '../../../services/doctorDashboardService';
import {
    appointmentPaymentLabel,
    appointmentPaymentTone,
} from '../../../services/appointmentService';

/**
 * The label of every sort order the backend accepts.
 *
 * The options are derived from `DOCTOR_APPOINTMENT_SORTS`, so the frontend can
 * never offer a sort order the backend would reject.
 */
const APPOINTMENT_SORT_LABELS = {
    date_asc: 'Oldest first',
    date_desc: 'Newest first',
};

/** The sort options offered to the doctor, using the backend's own values. */
export const APPOINTMENT_SORT_OPTIONS = DOCTOR_APPOINTMENT_SORTS.map((value) => ({
    value,
    label: APPOINTMENT_SORT_LABELS[value] || value,
}));

/** The status filter options: only the statuses the backend actually stores. */
export const APPOINTMENT_STATUS_OPTIONS = [
    { value: '', label: 'All statuses' },
    ...DOCTOR_APPOINTMENT_STATUSES.map((status) => ({ value: status, label: status })),
];

/**
 * The name of a patient, with a fallback for an appointment whose patient
 * account the backend could not resolve.
 */
const patientNameOf = (appointment) => appointment?.patient?.name || 'Patient details unavailable';

/**
 * The email of a patient, with a fallback to the address the appointment was
 * booked with.
 */
const patientEmailOf = (appointment) =>
    appointment?.patient?.email || appointment?.userEmail || '—';

/**
 * Doctor Dashboard — My Appointments.
 *
 * A READ-ONLY list of the appointments booked with this doctor.
 *
 * The filtering and the pagination happen on the SERVER: the backend scopes
 * every request to the doctor's own catalogue profile, so the frontend never
 * receives the appointments of another doctor and never filters them in the
 * browser.
 *
 * TWO STATES, TWO CHIPS
 * ----------------------
 * The BOOKING status and the PAYMENT status are two different things, so they
 * are shown as two separate chips. The booking chip is driven ONLY by the
 * canonical `appointmentStatus` the backend returned, through the
 * `bookingStatusLabel` the normaliser derived from it: a reserved appointment
 * reads "Pending" and a confirmed one reads "Booked". The payment chip is
 * driven ONLY by the `paymentStatus` the backend returned: a `paid`
 * appointment reads "Paid" and a `pending` one reads "Payment pending".
 *
 * Neither state is ever derived from the other - a booked appointment is not
 * a paid one, and a paid appointment is not automatically a booked one. An
 * appointment whose booking state the backend did not report reads "Unknown"
 * instead of a false "Booked", and an appointment whose payment state the
 * backend did not report reads "Unknown payment status" instead of a false
 * "Paid".
 *
 * There is deliberately NO action that changes an appointment: the doctor
 * facing endpoints are read only and no payment action is offered here.
 */
const DoctorAppointments = () => {
    const navigate = useNavigate();

    /** The request parameters. Every change of them triggers exactly one call. */
    const [query, setQuery] = useState({
        page: 1,
        limit: DOCTOR_APPOINTMENT_PAGE_SIZE,
        status: '',
        startDate: '',
        endDate: '',
        sort: 'date_asc',
    });

    /** The local mirror of the date inputs, so an invalid range can be shown. */
    const [startDateInput, setStartDateInput] = useState('');
    const [endDateInput, setEndDateInput] = useState('');

    const [rangeError, setRangeError] = useState('');
    const [appointments, setAppointments] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: DOCTOR_APPOINTMENT_PAGE_SIZE,
        total: 0,
        totalPages: 0,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    /** A late response must never write into an unmounted component. */
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        let isActive = true;

        const load = async () => {
            setLoading(true);
            setError('');
            try {
                const result = await fetchDoctorAppointments(query);
                if (!isActive) return;
                setAppointments(result.appointments);
                setPagination(result.pagination);
            } catch (err) {
                if (!isActive) return;
                setAppointments([]);
                setError(
                    describeDoctorDashboardError(
                        err,
                        'We could not load your appointments. Please try again.'
                    )
                );
            } finally {
                if (isActive) setLoading(false);
            }
        };

        load();

        return () => {
            isActive = false;
        };
    }, [query]);

    /** Changes a filter and returns to the first page. */
    const applyFilter = useCallback((changes) => {
        setQuery((current) => ({ ...current, ...changes, page: 1 }));
    }, []);

    /**
     * Applies a date to the range.
     *
     * An inverted range is refused BEFORE it reaches the query, so an invalid
     * range is never sent to the backend.
     */
    const applyDate = useCallback(
        (field, value) => {
            if (field === 'startDate') setStartDateInput(value);
            else setEndDateInput(value);

            const nextStart = field === 'startDate' ? value : startDateInput;
            const nextEnd = field === 'endDate' ? value : endDateInput;

            if (nextStart && nextEnd && nextStart > nextEnd) {
                setRangeError('The start date must not be after the end date.');
                return;
            }

            setRangeError('');
            applyFilter(field === 'startDate' ? { startDate: value } : { endDate: value });
        },
        [applyFilter, startDateInput, endDateInput]
    );

    /** Clears every filter and returns to the first page. */
    const clearFilters = useCallback(() => {
        setStartDateInput('');
        setEndDateInput('');
        setRangeError('');
        setQuery((current) => ({
            ...current,
            page: 1,
            status: '',
            startDate: '',
            endDate: '',
            sort: 'date_asc',
        }));
    }, []);

    const openDetails = useCallback(
        (appointment) => {
            // The appointment is passed along so the detail view can reuse it
            // instead of asking the backend for the very same data again.
            navigate(`/doctor/dashboard/appointments/${appointment._id}`, {
                state: { appointment },
            });
        },
        [navigate]
    );

    const hasFilters = useMemo(
        () =>
            Boolean(query.status || query.startDate || query.endDate) ||
            query.sort !== 'date_asc',
        [query]
    );

    return (
        <Container maxWidth="xl" sx={{ py: { xs: 2, md: 3 } }}>
            <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={2}
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                justifyContent="space-between"
                sx={{ mb: 3 }}
            >
                <Stack direction="row" spacing={1.5} alignItems="flex-start">
                    <EventNoteIcon color="primary" sx={{ mt: 0.5 }} />
                    <Box sx={{ minWidth: 0 }}>
                        <Typography variant="h4" sx={{ fontWeight: 800 }}>
                            My Appointments
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            The appointments patients have booked with you.
                        </Typography>
                    </Box>
                </Stack>
                <Chip
                    label={`${pagination.total} appointment${pagination.total === 1 ? '' : 's'}`}
                    color="primary"
                    variant="outlined"
                    sx={{ fontWeight: 700, flexShrink: 0 }}
                />
            </Stack>

            {/* The filters. Everything is applied on the server. */}
            <Paper
                sx={{
                    p: { xs: 2, sm: 2.5 },
                    mb: 3,
                    borderRadius: 3,
                    boxShadow: '0 6px 20px rgba(0, 0, 0, 0.08)',
                    border: '1px solid',
                    borderColor: 'divider',
                }}
            >
                <Box
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: {
                            xs: '1fr',
                            sm: 'repeat(2, minmax(0, 1fr))',
                            lg: 'repeat(4, minmax(0, 1fr)) auto',
                        },
                        gap: 2,
                        alignItems: 'start',
                    }}
                >
                    <FormControl size="small" fullWidth>
                        <InputLabel id="doctor-appointment-status-label">Status</InputLabel>
                        <Select
                            labelId="doctor-appointment-status-label"
                            id="doctor-appointment-status"
                            label="Status"
                            value={query.status}
                            onChange={(event) => applyFilter({ status: event.target.value })}
                        >
                            {APPOINTMENT_STATUS_OPTIONS.map((option) => (
                                <MenuItem key={option.value} value={option.value}>
                                    {option.label}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <TextField
                        size="small"
                        type="date"
                        label="Start date"
                        value={startDateInput}
                        onChange={(event) => applyDate('startDate', event.target.value)}
                        InputLabelProps={{ shrink: true }}
                        inputProps={{ 'aria-label': 'Start date' }}
                    />

                    <TextField
                        size="small"
                        type="date"
                        label="End date"
                        value={endDateInput}
                        onChange={(event) => applyDate('endDate', event.target.value)}
                        InputLabelProps={{ shrink: true }}
                        inputProps={{ 'aria-label': 'End date' }}
                        error={Boolean(rangeError)}
                        helperText={rangeError || ' '}
                    />

                    <FormControl size="small" fullWidth>
                        <InputLabel id="doctor-appointment-sort-label">Sort</InputLabel>
                        <Select
                            labelId="doctor-appointment-sort-label"
                            id="doctor-appointment-sort"
                            label="Sort"
                            value={query.sort}
                            onChange={(event) => applyFilter({ sort: event.target.value })}
                        >
                            {APPOINTMENT_SORT_OPTIONS.map((option) => (
                                <MenuItem key={option.value} value={option.value}>
                                    {option.label}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <Stack direction="row" spacing={1} sx={{ alignSelf: 'center' }}>
                        <Button
                            variant="outlined"
                            startIcon={<ClearIcon />}
                            onClick={clearFilters}
                            disabled={!hasFilters}
                        >
                            Clear
                        </Button>
                        <Button
                            variant="outlined"
                            startIcon={<RefreshIcon />}
                            onClick={() => setQuery((current) => ({ ...current }))}
                            disabled={loading}
                            aria-label="Refresh appointments"
                        >
                            Refresh
                        </Button>
                    </Stack>
                </Box>
            </Paper>

            {/* The list itself. */}
            {loading && appointments.length === 0 && (
                <LoadingState label="Loading your appointments…" minHeight={280} />
            )}

            {!loading && error && (
                <ErrorState
                    message={error}
                    onRetry={() => setQuery((current) => ({ ...current }))}
                    retryLabel="Try again"
                />
            )}

            {!loading && !error && appointments.length === 0 && (
                <EmptyState
                    icon={<EventNoteIcon />}
                    title="No appointments found"
                    description={
                        hasFilters
                            ? 'No appointment matches the selected filters. Try clearing them.'
                            : 'No patient has booked an appointment with you yet.'
                    }
                    actionLabel={hasFilters ? 'Clear filters' : undefined}
                    onAction={hasFilters ? clearFilters : undefined}
                />
            )}

            {!error && appointments.length > 0 && (
                <>
                    {/* The table on wide screens. */}
                    <Box sx={{ display: { xs: 'none', lg: 'block' } }}>
                        <TableContainer
                            component={Paper}
                            sx={{
                                borderRadius: 3,
                                boxShadow: '0 6px 20px rgba(0, 0, 0, 0.08)',
                                border: '1px solid',
                                borderColor: 'divider',
                            }}
                        >
                            <Table sx={{ minWidth: 900 }} aria-label="doctor appointments table">
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Appointment ID</TableCell>
                                        <TableCell>Patient</TableCell>
                                        <TableCell>Patient email</TableCell>
                                        <TableCell>Date</TableCell>
                                        <TableCell>Time</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell align="right">Details</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {appointments.map((appointment) => (
                                        <TableRow key={appointment._id} hover>
                                            <TableCell>
                                                <Typography
                                                    variant="body2"
                                                    sx={{ fontFamily: 'monospace' }}
                                                    noWrap
                                                    title={appointment._id}
                                                >
                                                    {appointment._id}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography
                                                    variant="body2"
                                                    sx={{ fontWeight: 600 }}
                                                >
                                                    {patientNameOf(appointment)}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2" noWrap>
                                                    {patientEmailOf(appointment)}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2" noWrap>
                                                    {formatAppointmentDate(appointment.date)}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2" noWrap>
                                                    {formatAppointmentTime(appointment.time)}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Stack
                                                    direction="row"
                                                    spacing={1}
                                                    sx={{ flexWrap: 'wrap', gap: 0.5 }}
                                                >
                                                    <DoctorAppointmentStatusChip
                                                        status={appointment.bookingStatusLabel}
                                                    />
                                                    <AvailabilityPill
                                                        label={appointmentPaymentLabel(
                                                            appointment.paymentStatus
                                                        )}
                                                        tone={appointmentPaymentTone(
                                                            appointment.paymentStatus
                                                        )}
                                                    />
                                                </Stack>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    startIcon={<VisibilityIcon />}
                                                    onClick={() => openDetails(appointment)}
                                                    aria-label={`View appointment ${appointment._id}`}
                                                >
                                                    View
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Box>

                    {/* The card list on small screens, so nothing scrolls sideways. */}
                    <Stack spacing={2} sx={{ display: { xs: 'flex', lg: 'none' } }}>
                        {appointments.map((appointment) => (
                            <Paper
                                key={appointment._id}
                                sx={{
                                    p: 2,
                                    borderRadius: 3,
                                    boxShadow: '0 6px 20px rgba(0, 0, 0, 0.08)',
                                    border: '1px solid',
                                    borderColor: 'divider',
                                }}
                            >
                                <Stack
                                    direction="row"
                                    justifyContent="space-between"
                                    alignItems="flex-start"
                                    spacing={1}
                                >
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                            {patientNameOf(appointment)}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary" noWrap>
                                            {patientEmailOf(appointment)}
                                        </Typography>
                                    </Box>
                                    <Stack
                                        direction="row"
                                        spacing={1}
                                        sx={{ flexWrap: 'wrap', gap: 0.5, justifyContent: 'flex-end' }}
                                    >
                                        <DoctorAppointmentStatusChip
                                            status={appointment.bookingStatusLabel}
                                        />
                                        <AvailabilityPill
                                            label={appointmentPaymentLabel(appointment.paymentStatus)}
                                            tone={appointmentPaymentTone(appointment.paymentStatus)}
                                        />
                                    </Stack>
                                </Stack>


                                <Box
                                    sx={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                                        gap: 1.5,
                                        mt: 2,
                                    }}
                                >
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography variant="caption" color="text.secondary">
                                            Date
                                        </Typography>
                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                            {formatAppointmentDate(appointment.date)}
                                        </Typography>
                                    </Box>
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography variant="caption" color="text.secondary">
                                            Time
                                        </Typography>
                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                            {formatAppointmentTime(appointment.time)}
                                        </Typography>
                                    </Box>
                                    <Box sx={{ minWidth: 0, gridColumn: '1 / -1' }}>
                                        <Typography variant="caption" color="text.secondary">
                                            Appointment ID
                                        </Typography>
                                        <Typography
                                            variant="body2"
                                            sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}
                                        >
                                            {appointment._id}
                                        </Typography>
                                    </Box>
                                </Box>

                                <Button
                                    fullWidth
                                    variant="outlined"
                                    startIcon={<VisibilityIcon />}
                                    onClick={() => openDetails(appointment)}
                                    sx={{ mt: 2 }}
                                >
                                    View details
                                </Button>
                            </Paper>
                        ))}
                    </Stack>

                    {/* The pagination. */}
                    {pagination.totalPages > 1 && (
                        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                            <Pagination
                                count={pagination.totalPages}
                                page={pagination.page}
                                onChange={(event, value) =>
                                    setQuery((current) => ({ ...current, page: value }))
                                }
                                color="primary"
                                shape="rounded"
                                size="large"
                            />
                        </Box>
                    )}
                </>
            )}
        </Container>
    );
};

export default DoctorAppointments;
