import React, { useCallback, useEffect, useState } from 'react';
import { Box, GridLegacy as Grid, Typography } from '@mui/material';
import EventNoteIcon from '@mui/icons-material/EventNote';
import dayjs from 'dayjs';
import HealthSectionHeader from '../../../components/healthRecords/HealthSectionHeader';
import RecordsPanel from '../../../components/healthRecords/RecordsPanel';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import SampleDataBanner from '../../../components/healthRecords/SampleDataBanner';
import {
    fetchConsultations,
    describeHealthRecordError,
} from '../../../services/healthRecordsService';

const DetailRow = ({ label, value }) => (
    <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
            {label}
        </Typography>
        <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.25, wordBreak: 'break-word' }}>
            {value || 'Not recorded'}
        </Typography>
    </Box>
);

/**
 * Consultation History — read-only record of past consultations, including the
 * clinician you saw and the notes they shared with you.
 */
const ConsultationHistory = () => {
    const [consultations, setConsultations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [isFixture, setIsFixture] = useState(false);

    const loadConsultations = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await fetchConsultations();
            setConsultations(Array.isArray(result.data) ? result.data : []);
            setIsFixture(result.fixture);
        } catch (err) {
            setError(describeHealthRecordError(err, 'We could not load your consultation history.'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadConsultations();
    }, [loadConsultations]);

    return (
        <Box>
            <HealthSectionHeader
                title="Consultation History"
                description="A record of the consultations you have had, who you saw and what was discussed."
                icon={<EventNoteIcon color="primary" />}
            />

            {isFixture && <SampleDataBanner />}

            {loading && <LoadingState label="Loading your consultation history…" />}

            {!loading && error && <ErrorState message={error} onRetry={loadConsultations} />}

            {!loading && !error && consultations.length === 0 && (
                <EmptyState
                    icon={<EventNoteIcon />}
                    title="No consultations recorded"
                    description="Once you have completed a consultation with one of our doctors, the details will appear here."
                />
            )}

            {!loading && !error && consultations.length > 0 && (
                <RecordsPanel
                    title="Your consultations"
                    subtitle="Most recent consultations appear first."
                    icon={<EventNoteIcon />}
                    count={consultations.length}
                    countLabel="consultations"
                >
                    <Grid container spacing={2}>
                        {consultations.map((consultation) => (
                            <Grid item xs={12} md={6} key={consultation._id}>
                                <Box
                                    sx={{
                                        height: '100%',
                                        p: 2.5,
                                        borderRadius: 3,
                                        border: '1px solid',
                                        borderColor: 'divider',
                                        bgcolor: 'background.paper',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 1.5,
                                    }}
                                >
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                            {consultation.doctor || 'Unnamed clinician'}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {consultation.specialty || 'General Medicine'} ·{' '}
                                            {consultation.consultationDate
                                                ? dayjs(consultation.consultationDate).format('D MMM YYYY')
                                                : 'date not recorded'}
                                        </Typography>
                                    </Box>

                                    <Grid container spacing={2}>
                                        <Grid item xs={12}>
                                            <DetailRow label="Reason for visit" value={consultation.reason} />
                                        </Grid>
                                        <Grid item xs={12}>
                                            <DetailRow label="Diagnosis" value={consultation.diagnosis} />
                                        </Grid>
                                        <Grid item xs={12}>
                                            <DetailRow label="Consultation notes" value={consultation.notes} />
                                        </Grid>
                                        <Grid item xs={12}>
                                            <DetailRow
                                                label="Next appointment"
                                                value={
                                                    consultation.nextAppointment
                                                        ? dayjs(consultation.nextAppointment).format('D MMM YYYY')
                                                        : ''
                                                }
                                            />
                                        </Grid>
                                    </Grid>
                                </Box>
                            </Grid>
                        ))}
                    </Grid>
                </RecordsPanel>
            )}
        </Box>
    );
};

export default ConsultationHistory;

