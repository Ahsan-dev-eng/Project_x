import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Button,
    Chip,
    Container,
    GridLegacy as Grid,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import PeopleIcon from '@mui/icons-material/People';
import LockIcon from '@mui/icons-material/Lock';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import {
    consentScopeLabel,
    consentStatusLabel,
} from './doctorDashboardFormatting';
import {
    describeDoctorDashboardError,
    fetchDoctorConsentingPatients,
} from '../../../services/doctorDashboardService';

/**
 * Doctor Dashboard — My Patients.
 *
 * The patients who have granted THIS doctor access to their health records.
 *
 * The list comes from `GET /health-records/doctor/patients`, which the backend
 * scopes to the authenticated doctor and which returns ONLY the patients with
 * an active, unexpired consent grant. The frontend never fetches all patients
 * and filters them in the browser, and it never shows a patient the backend
 * did not return.
 *
 * The backend returns the PATIENT NAME only. It never returns the patient's
 * email address, so no email is displayed here.
 *
 * There is deliberately NO link to the patient's records: the doctor facing
 * record endpoints exist on the backend, but no frontend route consumes them
 * yet, and the consent scopes are shown instead.
 */
const DoctorPatients = () => {
    const navigate = useNavigate();
    const [patients, setPatients] = useState([]);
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

    const loadPatients = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await fetchDoctorConsentingPatients();
            if (!mountedRef.current) return;
            setPatients(result);
        } catch (err) {
            if (!mountedRef.current) return;
            setPatients([]);
            setError(
                describeDoctorDashboardError(
                    err,
                    'We could not load your patients. Please try again.'
                )
            );
        } finally {
            if (mountedRef.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadPatients();
    }, [loadPatients]);

    /**
     * Opens the records of one patient.
     *
     * The PATIENT id is used, never the id of the consent grant, and no
     * medical record travels through the router state: the records page loads
     * the consent and the records from the backend itself.
     */
    const openRecords = useCallback(
        (patient) => {
            if (!patient?.patientId) return;
            navigate(`/doctor/dashboard/patients/${patient.patientId}/records`);
        },
        [navigate]
    );

    return (
        <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
            <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ mb: 3 }}>
                <PeopleIcon color="primary" sx={{ mt: 0.5 }} />
                <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h4" sx={{ fontWeight: 800 }}>
                        My Patients
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        The patients who have granted you access to their health records.
                    </Typography>
                </Box>
            </Stack>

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
                <Stack direction="row" spacing={1.5} alignItems="flex-start">
                    <LockIcon color="primary" sx={{ mt: 0.25 }} />
                    <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                            Consent aware list
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            Only patients who gave you access appear here. A patient can revoke
                            the access at any time, and the access disappears from this list
                            as soon as it is revoked or expires.
                        </Typography>
                    </Box>
                </Stack>
            </Paper>

            {loading && <LoadingState label="Loading your patients…" minHeight={280} />}

            {!loading && error && (
                <ErrorState message={error} onRetry={loadPatients} retryLabel="Try again" />
            )}

            {!loading && !error && patients.length === 0 && (
                <EmptyState
                    icon={<PeopleIcon />}
                    title="No patients have granted you access"
                    description="A patient appears here after they share their health records with you from their own health records page."
                />
            )}

            {!loading && !error && patients.length > 0 && (
                <Grid container spacing={2.5}>
                    {patients.map((patient) => (
                        <Grid item xs={12} md={6} key={patient._id}>
                            <Paper
                                sx={{
                                    p: 2.5,
                                    height: '100%',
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
                                        <Typography variant="h6" sx={{ fontWeight: 700 }} noWrap>
                                            {patient.patientName || 'Unnamed patient'}
                                        </Typography>
                                        {patient.specialty && (
                                            <Typography
                                                variant="body2"
                                                color="text.secondary"
                                                noWrap
                                            >
                                                {patient.specialty}
                                            </Typography>
                                        )}
                                    </Box>
                                    <Chip
                                        label={consentStatusLabel(patient.status)}
                                        color={
                                            patient.status === 'Active' ? 'success' : 'default'
                                        }
                                        size="small"
                                        variant="outlined"
                                        sx={{ fontWeight: 600, flexShrink: 0 }}
                                    />
                                </Stack>

                                <Box sx={{ mt: 2 }}>
                                    <Typography
                                        variant="caption"
                                        color="text.secondary"
                                        sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
                                    >
                                        Shared records
                                    </Typography>
                                    {patient.recordScopes.length === 0 ? (
                                        <Typography variant="body2" sx={{ mt: 0.25 }}>
                                            No record category was shared.
                                        </Typography>
                                    ) : (
                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            flexWrap="wrap"
                                            useFlexGap
                                            sx={{ mt: 0.75 }}
                                        >
                                            {patient.recordScopes.map((scope) => (
                                                <Chip
                                                    key={scope}
                                                    label={consentScopeLabel(scope)}
                                                    size="small"
                                                    sx={{ fontWeight: 500 }}
                                                />
                                            ))}
                                        </Stack>
                                    )}
                                </Box>

                                <Stack
                                    direction="row"
                                    spacing={3}
                                    sx={{ mt: 2 }}
                                    flexWrap="wrap"
                                    useFlexGap
                                >
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography
                                            variant="caption"
                                            color="text.secondary"
                                            sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
                                        >
                                            Granted on
                                        </Typography>
                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                            {patient.grantedAt
                                                ? new Date(patient.grantedAt)
                                                    .toISOString()
                                                    .slice(0, 10)
                                                : 'Not recorded'}
                                        </Typography>
                                    </Box>
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography
                                            variant="caption"
                                            color="text.secondary"
                                            sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
                                        >
                                            Expires on
                                        </Typography>
                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                            {patient.expiresOn || 'Never'}
                                        </Typography>
                                    </Box>
                                </Stack>

                                {/* The records of the patient. The PATIENT id is
                                    used, never the id of the consent grant. */}
                                <Button
                                    variant="outlined"
                                    startIcon={<VisibilityIcon />}
                                    onClick={() => openRecords(patient)}
                                    disabled={!patient.patientId}
                                    sx={{ mt: 2 }}
                                >
                                    View Records
                                </Button>
                            </Paper>
                        </Grid>
                    ))}
                </Grid>
            )}
        </Container>
    );
};

export default DoctorPatients;
