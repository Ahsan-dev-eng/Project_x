import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { styled } from '@mui/material/styles';
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Container,
    FormControl,
    InputAdornment,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
    tableCellClasses,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import RefreshIcon from '@mui/icons-material/Refresh';
import PersonSearchIcon from '@mui/icons-material/PersonSearch';
import { useLocation, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import useAuth from '../../../../Hooks/useAuth';
import {
    applicationStatusLabel,
    applicationStatusTone,
    describeDoctorApplicationError,
    DOCTOR_APPLICATION_STATUSES,
    getAdminDoctorApplications,
} from '../../../../services/doctorApplicationsService';

const StyledTableCell = styled(TableCell)(({ theme }) => ({
    [`&.${tableCellClasses.head}`]: {
        backgroundColor: theme.palette.primary.main,
        color: theme.palette.common.white,
        fontWeight: 'bold',
    },
    [`&.${tableCellClasses.body}`]: {
        fontSize: 14,
    },
}));

const StyledTableRow = styled(TableRow)(({ theme }) => ({
    '&:nth-of-type(odd)': {
        backgroundColor: theme.palette.action.hover,
    },
    '&:last-child td, &:last-child th': {
        border: 0,
    },
}));

/** The status filter options: every supported status plus "All". */
export const STATUS_FILTER_OPTIONS = [
    { value: 'all', label: 'All' },
    ...DOCTOR_APPLICATION_STATUSES.map((status) => ({
        value: status,
        label: applicationStatusLabel(status),
    })),
];

/**
 * Admin — Doctor Application List (Module 4).
 *
 * A READ-ONLY overview of the doctor applications and the catalogue profiles
 * linked to a MediMart account. The backend answers `GET /admin/doctors` with
 * a bare JSON array, so the filtering and the search happen in the browser.
 *
 * No review action and no credential download is offered here: those belong
 * to the later phases.
 */
const ManageDoctors = () => {
    const { admin, isLoading } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [applications, setApplications] = useState([]);
    // The filters are restored when the Admin comes back from the detail view.
    const [statusFilter, setStatusFilter] = useState(location.state?.statusFilter || 'all');
    const [searchQuery, setSearchQuery] = useState(location.state?.searchQuery || '');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const loadApplications = useCallback(async ({ isRefresh = false } = {}) => {
        if (isRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }
        setError('');

        try {
            const result = await getAdminDoctorApplications();
            setApplications(Array.isArray(result) ? result : []);
            return result;
        } catch (err) {
            setError(
                describeDoctorApplicationError(
                    err,
                    'We could not load the doctor applications. Please try again.'
                )
            );
            setApplications([]);
            return [];
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        if (admin) {
            loadApplications();
        } else {
            setLoading(false);
        }
    }, [admin, loadApplications]);

    /**
     * The visible rows: the status filter and the search are applied to the
     * already-fetched list, because the backend returns every profile at once.
     */
    const visibleApplications = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return applications.filter((application) => {
            if (statusFilter !== 'all' && application.verificationStatus !== statusFilter) {
                return false;
            }
            if (!query) return true;

            const haystack = [
                application.name,
                application.accountEmail,
                application.licenseNumber,
                application.specializations,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return haystack.includes(query);
        });
    }, [applications, statusFilter, searchQuery]);

    /**
     * Opens the read-only detail view of one application. The current filters
     * travel along so the Admin returns to the same list.
     */
    const openDetails = (doctorId) => {
        navigate(`/dashboard/managedoctors/${doctorId}`, {
            state: { statusFilter, searchQuery },
        });
    };

    if (isLoading || loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
                <CircularProgress color="primary" size={60} />
            </Box>
        );
    }

    if (!admin) {
        return null;
    }

    return (
        <Container sx={{ my: 4, py: 2, maxWidth: 'xl' }}>
            <Paper
                sx={{
                    p: { xs: 2, sm: 3 },
                    borderRadius: 3,
                    boxShadow: '0 6px 20px rgba(0, 0, 0, 0.1)',
                    bgcolor: 'background.paper',
                }}
            >
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 2,
                        mb: 3,
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                        <PersonSearchIcon color="primary" />
                        <Typography variant="h5" sx={{ fontWeight: 800 }}>
                            Manage Doctors ({applications.length})
                        </Typography>
                    </Box>
                    <Button
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={() => loadApplications({ isRefresh: true })}
                        disabled={refreshing}
                    >
                        {refreshing ? 'Refreshing…' : 'Refresh'}
                    </Button>
                </Box>

                {error && (
                    <Alert severity="error" sx={{ mb: 3, borderRadius: 3 }}>
                        {error}
                    </Alert>
                )}

                {/* Filters: the status filter and the free-text search. */}
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: { xs: 'column', sm: 'row' },
                        gap: 2,
                        mb: 2,
                    }}
                >
                    <TextField
                        label="Search doctors"
                        variant="outlined"
                        size="small"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" />
                                </InputAdornment>
                            ),
                            endAdornment: searchQuery ? (
                                <InputAdornment position="end">
                                    <Button
                                        size="small"
                                        onClick={() => setSearchQuery('')}
                                        aria-label="clear search"
                                    >
                                        <ClearIcon fontSize="small" />
                                    </Button>
                                </InputAdornment>
                            ) : null,
                        }}
                        sx={{ flex: { xs: '1 1 auto', sm: '1 1 320px' } }}
                    />
                    <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 200 } }}>
                        <InputLabel id="doctor-status-filter-label">Status</InputLabel>
                        <Select
                            labelId="doctor-status-filter-label"
                            label="Status"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            {STATUS_FILTER_OPTIONS.map((option) => (
                                <MenuItem key={option.value} value={option.value}>
                                    {option.label}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </Box>

                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    Showing {visibleApplications.length} of {applications.length} doctor
                    {applications.length === 1 ? '' : 's'}
                </Typography>

                {visibleApplications.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 6 }}>
                        <Typography variant="h6" color="text.secondary">
                            {applications.length === 0
                                ? 'No doctor applications found'
                                : 'No doctor applications match your filters'}
                        </Typography>
                    </Box>
                ) : (
                    <TableContainer
                        component={Paper}
                        sx={{ borderRadius: 3, overflowX: 'auto', boxShadow: 'none' }}
                    >
                        <Table sx={{ minWidth: 1000 }} aria-label="doctor applications table">
                            <TableHead>
                                <TableRow>
                                    <StyledTableCell>Applicant</StyledTableCell>
                                    <StyledTableCell>Account email</StyledTableCell>
                                    <StyledTableCell>Specialization</StyledTableCell>
                                    <StyledTableCell>Licence number</StyledTableCell>
                                    <StyledTableCell>Submitted</StyledTableCell>
                                    <StyledTableCell>Status</StyledTableCell>
                                    <StyledTableCell align="right">Documents</StyledTableCell>
                                    <StyledTableCell align="right">Actions</StyledTableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {visibleApplications.map((application) => (
                                    <StyledTableRow key={application._id}>
                                        <StyledTableCell component="th" scope="row">
                                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                {application.name || 'Unnamed doctor'}
                                            </Typography>
                                            {application.isSelfRegistration && (
                                                <Chip
                                                    label="Self-registered"
                                                    size="small"
                                                    variant="outlined"
                                                    sx={{
                                                        mt: 0.5,
                                                        height: 20,
                                                        fontSize: '0.65rem',
                                                    }}
                                                />
                                            )}
                                            {application.verificationNote && (
                                                <Typography
                                                    variant="caption"
                                                    color="text.secondary"
                                                    sx={{ display: 'block', mt: 0.5, maxWidth: 220 }}
                                                    noWrap
                                                    title={application.verificationNote}
                                                >
                                                    {application.verificationNote}
                                                </Typography>
                                            )}
                                        </StyledTableCell>
                                        <StyledTableCell>
                                            {application.accountEmail || '—'}
                                        </StyledTableCell>
                                        <StyledTableCell>
                                            {application.specializations || '—'}
                                        </StyledTableCell>
                                        <StyledTableCell>
                                            {application.licenseNumber || '—'}
                                        </StyledTableCell>
                                        <StyledTableCell>
                                            {application.applicationSubmittedAt
                                                ? dayjs(application.applicationSubmittedAt).format('D MMM YYYY')
                                                : '—'}
                                        </StyledTableCell>
                                        <StyledTableCell>
                                            <Chip
                                                label={applicationStatusLabel(
                                                    application.verificationStatus
                                                )}
                                                color={applicationStatusTone(
                                                    application.verificationStatus
                                                )}
                                                size="small"
                                                sx={{ fontWeight: 600 }}
                                            />
                                        </StyledTableCell>
                                        <StyledTableCell align="right">
                                            {application.credentialCount || 0}
                                        </StyledTableCell>
                                        <StyledTableCell align="right">
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                onClick={() => openDetails(application._id)}
                                                aria-label={`View details for ${application.name || 'doctor'}`}
                                            >
                                                Details
                                            </Button>
                                        </StyledTableCell>
                                    </StyledTableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                )}
            </Paper>
        </Container>
    );
};

export default ManageDoctors;
