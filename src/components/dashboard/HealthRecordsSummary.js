/**
 * ============================================================================
 *  Patient dashboard - the health record summary
 * ============================================================================
 *  The summary reads `GET /health-records/overview` through the EXISTING
 *  health record service (`fetchHealthRecordsOverview`), so the dashboard
 *  never talks to Axios directly and it never asks the backend for the
 *  individual record collections a second time.
 *
 *  The service resolves to the standard `{ data, fixture }` envelope, so the
 *  counts and the profile completion are read from EXACTLY these paths:
 *    data.counts.medicalHistory
 *    data.counts.allergies
 *    data.counts.documents
 *    data.counts.prescriptions
 *    data.profileCompletion   (a percentage between 0 and 100)
 *    data.lastUpdatedAt
 *
 *  SAMPLE DATA
 *  -----------
 *  The service reports `fixture: true` while the module runs on its temporary
 *  development fixtures. The banner below keeps that visible, so example
 *  numbers are never mistaken for a real patient record.
 * ============================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Box, Button, GridLegacy as Grid, LinearProgress, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import PersonIcon from '@mui/icons-material/Person';
import HistoryIcon from '@mui/icons-material/History';
import WarningIcon from '@mui/icons-material/Warning';
import DescriptionIcon from '@mui/icons-material/Description';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import RecordsPanel from '../healthRecords/RecordsPanel';
import HealthRecordCard from '../healthRecords/HealthRecordCard';
import ErrorState from '../healthRecords/ErrorState';
import LoadingState from '../healthRecords/LoadingState';
import SampleDataBanner from '../healthRecords/SampleDataBanner';
import {
    describeHealthRecordError,
    fetchHealthRecordsOverview,
} from '../../services/healthRecordsService';

/**
 * The health record summary of the patient dashboard.
 *
 * It owns its own loading, error and retry state, so a failing health record
 * request never hides the order or the appointment summary.
 */
const HealthRecordsSummary = () => {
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
            setOverview(result?.data || null);
            setIsFixture(result?.fixture === true);
        } catch (err) {
            console.error('Error fetching the health record summary:', err);
            setOverview(null);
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
    const completion = Math.min(100, Math.max(0, Number(overview?.profileCompletion) || 0));
    const lastUpdatedAt = overview?.lastUpdatedAt;

    return (
        <Box data-testid="dashboard-health-records-summary">
            <RecordsPanel
                title="Health records"
                subtitle="The health information you have stored with MediMart."
                icon={<PersonIcon color="primary" />}
                action={
                    <Button size="small" onClick={() => navigate('/dashboard/records')}>
                        Open records
                    </Button>
                }
            >
                {isFixture && (
                    <SampleDataBanner message="You are viewing example records, not your real medical history. The numbers below are sample data and are not saved to any server." />
                )}

                {loading && <LoadingState label="Loading your health records…" minHeight={160} />}

                {!loading && error && <ErrorState message={error} onRetry={loadOverview} />}

                {!loading && !error && overview && (
                    <Stack spacing={2.5}>
                        <Box>
                            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                    Profile completeness
                                </Typography>
                                <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                                    {completion}%
                                </Typography>
                            </Stack>
                            <LinearProgress
                                variant="determinate"
                                value={completion}
                                sx={{ height: 8, borderRadius: 999 }}
                            />
                            {lastUpdatedAt && (
                                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.75 }}>
                                    Last updated {new Date(lastUpdatedAt).toLocaleDateString()}
                                </Typography>
                            )}
                        </Box>

                        <Grid container spacing={2}>
                            <Grid item xs={12} sm={6} md={3}>
                                <HealthRecordCard
                                    icon={<HistoryIcon />}
                                    label="Medical history entries"
                                    value={counts.medicalHistory || 0}
                                    tone="primary"
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <HealthRecordCard
                                    icon={<WarningIcon />}
                                    label="Recorded allergies"
                                    value={counts.allergies || 0}
                                    tone={counts.allergies ? 'error' : 'neutral'}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <HealthRecordCard
                                    icon={<DescriptionIcon />}
                                    label="Medical documents"
                                    value={counts.documents || 0}
                                    tone="info"
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <HealthRecordCard
                                    icon={<ReceiptLongIcon />}
                                    label="Prescriptions"
                                    value={counts.prescriptions || 0}
                                    tone="success"
                                />
                            </Grid>
                        </Grid>
                    </Stack>
                )}
            </RecordsPanel>
        </Box>
    );
};

export default HealthRecordsSummary;
