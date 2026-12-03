import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Button,
    GridLegacy as Grid,
    LinearProgress,
    Typography,
} from '@mui/material';
import PersonIcon from '@mui/icons-material/Person';
import HistoryIcon from '@mui/icons-material/History';
import WarningIcon from '@mui/icons-material/Warning';
import DescriptionIcon from '@mui/icons-material/Description';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import EventNoteIcon from '@mui/icons-material/EventNote';
import LockPersonIcon from '@mui/icons-material/LockPerson';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import dayjs from 'dayjs';
import HealthSectionHeader from '../../../components/healthRecords/HealthSectionHeader';
import HealthRecordCard from '../../../components/healthRecords/HealthRecordCard';
import RecordsPanel from '../../../components/healthRecords/RecordsPanel';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import SampleDataBanner from '../../../components/healthRecords/SampleDataBanner';
import {
    fetchHealthRecordsOverview,
    describeHealthRecordError,
} from '../../../services/healthRecordsService';

const QUICK_ACTIONS = [
    {
        label: 'Health profile',
        description: 'Keep your personal and emergency details current.',
        path: '/dashboard/records/profile',
        icon: <PersonIcon />,
    },
    {
        label: 'Medical history',
        description: 'Record conditions, diagnoses and past treatment.',
        path: '/dashboard/records/history',
        icon: <HistoryIcon />,
    },
    {
        label: 'Allergies',
        description: 'Flag allergens and reactions for your care team.',
        path: '/dashboard/records/allergies',
        icon: <WarningIcon />,
    },
    {
        label: 'Medical documents',
        description: 'Upload and review reports, imaging and discharge notes.',
        path: '/dashboard/records/documents',
        icon: <DescriptionIcon />,
    },
    {
        label: 'Prescriptions',
        description: 'Review the medicines you have been prescribed.',
        path: '/dashboard/records/prescriptions',
        icon: <ReceiptLongIcon />,
    },
    {
        label: 'Consultations',
        description: 'See your consultation history and notes.',
        path: '/dashboard/records/consultations',
        icon: <EventNoteIcon />,
    },
    {
        label: 'Access & consent',
        description: 'Control which doctors can view your records.',
        path: '/dashboard/records/access',
        icon: <LockPersonIcon />,
    },
];

/**
 * Health Records Overview — a read-only snapshot of everything the patient
 * has stored, plus quick links into each section.
 */
const HealthRecordsOverview = () => {
    const navigate = useNavigate();
    const [overview, setOverview] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [isFixture, setIsFixture] = useState(false);

    const loadOverview = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await fetchHealthRecordsOverview();
            setOverview(result.data);
            setIsFixture(result.fixture);
        } catch (err) {
            setError(
                describeHealthRecordError(err, 'We could not load your health records overview.')
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadOverview();
    }, [loadOverview]);

    const counts = overview?.counts || {};
    const hasAnyRecord =
        (counts.medicalHistory || 0) +
            (counts.allergies || 0) +
            (counts.documents || 0) +
            (counts.prescriptions || 0) +
            (counts.consultations || 0) >
        0;

    return (
        <Box>
            <HealthSectionHeader
                title="Health Records Overview"
                description="A snapshot of the health information you have stored with MediMart. Everything here is private to you unless you grant a doctor access."
                icon={<PersonIcon color="primary" />}
            />

            {isFixture && <SampleDataBanner />}

            {loading && <LoadingState label="Loading your health records…" />}

            {!loading && error && <ErrorState message={error} onRetry={loadOverview} />}

            {!loading && !error && overview && (
                <>
                    <RecordsPanel
                        title="Profile completeness"
                        subtitle={
                            overview.lastUpdatedAt
                                ? `Last updated ${dayjs(overview.lastUpdatedAt).format('D MMM YYYY')}`
                                : 'Complete your profile so your care team has the right details.'
                        }
                        icon={<PersonIcon />}
                        sx={{ mb: 3 }}
                    >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <LinearProgress
                                variant="determinate"
                                value={Math.min(100, Math.max(0, overview.profileCompletion || 0))}
                                sx={{ flexGrow: 1, height: 8, borderRadius: 999 }}
                            />
                            <Typography
                                variant="subtitle2"
                                sx={{ fontWeight: 700, minWidth: 48, textAlign: 'right' }}
                            >
                                {overview.profileCompletion || 0}%
                            </Typography>
                        </Box>
                        {!overview.profileComplete && (
                            <Button
                                variant="contained"
                                onClick={() => navigate('/dashboard/records/profile')}
                                sx={{ mt: 2 }}
                            >
                                Create your health profile
                            </Button>
                        )}
                    </RecordsPanel>

                    {hasAnyRecord ? (
                        <Grid container spacing={2.5} sx={{ mb: 3 }}>
                            <Grid item xs={12} sm={6} md={4}>
                                <HealthRecordCard
                                    icon={<HistoryIcon />}
                                    label="Medical history entries"
                                    value={counts.medicalHistory || 0}
                                    tone="primary"
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={4}>
                                <HealthRecordCard
                                    icon={<WarningIcon />}
                                    label="Recorded allergies"
                                    value={counts.allergies || 0}
                                    tone={counts.allergies ? 'error' : 'neutral'}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={4}>
                                <HealthRecordCard
                                    icon={<DescriptionIcon />}
                                    label="Medical documents"
                                    value={counts.documents || 0}
                                    tone="info"
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={4}>
                                <HealthRecordCard
                                    icon={<ReceiptLongIcon />}
                                    label="Prescriptions"
                                    value={counts.prescriptions || 0}
                                    tone="success"
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={4}>
                                <HealthRecordCard
                                    icon={<EventNoteIcon />}
                                    label="Consultations"
                                    value={counts.consultations || 0}
                                    tone="primary"
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={4}>
                                <HealthRecordCard
                                    icon={<LockPersonIcon />}
                                    label="Doctors with access"
                                    value={counts.activeAccessGrants || 0}
                                    tone="warning"
                                    caption="Active consent grants"
                                />
                            </Grid>
                        </Grid>
                    ) : (
                        <Box sx={{ mb: 3 }}>
                            <EmptyState
                                icon={<HistoryIcon />}
                                title="No health records yet"
                                description="Start by completing your health profile. You can then add medical history, allergies and upload your medical documents."
                                actionLabel="Create your health profile"
                                onAction={() => navigate('/dashboard/records/profile')}
                            />
                        </Box>
                    )}

                    <RecordsPanel
                        title="Quick actions"
                        subtitle="Jump straight to the section you need."
                        icon={<ArrowForwardIcon />}
                    >
                        <Grid container spacing={2}>
                            {QUICK_ACTIONS.map((action) => (
                                <Grid item xs={12} sm={6} md={4} key={action.path}>
                                    <Box
                                        component="button"
                                        type="button"
                                        onClick={() => navigate(action.path)}
                                        sx={{
                                            width: '100%',
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            gap: 1.5,
                                            textAlign: 'left',
                                            p: 2,
                                            borderRadius: 3,
                                            border: '1px solid',
                                            borderColor: 'divider',
                                            bgcolor: 'background.paper',
                                            cursor: 'pointer',
                                            font: 'inherit',
                                            transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                                            '&:hover': {
                                                borderColor: 'primary.main',
                                                boxShadow: '0 8px 20px -12px rgba(15, 118, 110, 0.45)',
                                            },
                                        }}
                                    >
                                        <Box sx={{ color: 'primary.main', display: 'flex', mt: 0.25 }}>
                                            {action.icon}
                                        </Box>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                                {action.label}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                {action.description}
                                            </Typography>
                                        </Box>
                                    </Box>
                                </Grid>
                            ))}
                        </Grid>
                    </RecordsPanel>
                </>
            )}
        </Box>
    );
};

export default HealthRecordsOverview;

