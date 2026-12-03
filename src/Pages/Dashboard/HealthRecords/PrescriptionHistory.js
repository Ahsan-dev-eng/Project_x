import React, { useCallback, useEffect, useState } from 'react';
import { Box, Button, GridLegacy as Grid, Typography } from '@mui/material';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import DownloadIcon from '@mui/icons-material/Download';
import dayjs from 'dayjs';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import HealthSectionHeader from '../../../components/healthRecords/HealthSectionHeader';
import RecordsPanel from '../../../components/healthRecords/RecordsPanel';
import HealthStatusChip from '../../../components/healthRecords/HealthStatusChip';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import SampleDataBanner from '../../../components/healthRecords/SampleDataBanner';
import {
    fetchPrescriptions,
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
 * Prescription History — read-only. Prescriptions are authored by a clinician,
 * so the patient can review them but not edit them.
 */
const PrescriptionHistory = () => {
    const [prescriptions, setPrescriptions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [isFixture, setIsFixture] = useState(false);

    const loadPrescriptions = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await fetchPrescriptions();
            setPrescriptions(Array.isArray(result.data) ? result.data : []);
            setIsFixture(result.fixture);
        } catch (err) {
            setError(describeHealthRecordError(err, 'We could not load your prescription history.'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadPrescriptions();
    }, [loadPrescriptions]);

    const handleExport = () => {
        try {
            const doc = new jsPDF({ putOnlyUsedFonts: true, compress: true });
            doc.setFillColor(15, 118, 110);
            doc.rect(0, 0, 210, 26, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(18);
            doc.text('MediMart Prescription History', 14, 17);

            autoTable(doc, {
                startY: 34,
                head: [['Medicine', 'Dosage', 'Frequency', 'Duration', 'Prescribed by', 'Date']],
                body: prescriptions.map((item) => [
                    item.medicine || '-',
                    item.dosage || '-',
                    item.frequency || '-',
                    item.duration || '-',
                    item.prescribedBy || '-',
                    item.prescribedOn ? dayjs(item.prescribedOn).format('DD MMM YYYY') : '-',
                ]),
                theme: 'grid',
                headStyles: { fillColor: [15, 118, 110], textColor: [255, 255, 255], fontStyle: 'bold' },
                styles: { cellPadding: 3, font: 'helvetica', fontSize: 9 },
                margin: { left: 14, right: 14 },
            });

            doc.save('MediMart_Prescription_History.pdf');
        } catch (error) {
            console.error('Unable to export prescription history:', error);
        }
    };

    return (
        <Box>
            <HealthSectionHeader
                title="Prescription History"
                description="A record of the medicines that have been prescribed to you. Prescriptions are written by your clinician and cannot be edited here."
                icon={<ReceiptLongIcon color="primary" />}
                action={
                    prescriptions.length > 0 ? (
                        <Button
                            variant="outlined"
                            startIcon={<DownloadIcon />}
                            onClick={handleExport}
                        >
                            Export as PDF
                        </Button>
                    ) : null
                }
            />

            {isFixture && <SampleDataBanner />}

            {loading && <LoadingState label="Loading your prescription history…" />}

            {!loading && error && <ErrorState message={error} onRetry={loadPrescriptions} />}

            {!loading && !error && prescriptions.length === 0 && (
                <EmptyState
                    icon={<ReceiptLongIcon />}
                    title="No prescriptions recorded"
                    description="Once a doctor prescribes you medication it will appear here so you can keep track of your treatment."
                />
            )}

            {!loading && !error && prescriptions.length > 0 && (
                <RecordsPanel
                    title="Your prescriptions"
                    subtitle="Most recent prescriptions appear first."
                    icon={<ReceiptLongIcon />}
                    count={prescriptions.length}
                    countLabel="prescriptions"
                >
                    <Grid container spacing={2}>
                        {prescriptions.map((prescription) => (
                            <Grid item xs={12} md={6} key={prescription._id}>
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
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            justifyContent: 'space-between',
                                            gap: 1.5,
                                        }}
                                    >
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                            {prescription.medicine || 'Unnamed medicine'}
                                        </Typography>
                                        <HealthStatusChip label={prescription.status} />
                                    </Box>

                                    <Grid container spacing={2}>
                                        <Grid item xs={6}>
                                            <DetailRow label="Dosage" value={prescription.dosage} />
                                        </Grid>
                                        <Grid item xs={6}>
                                            <DetailRow label="Frequency" value={prescription.frequency} />
                                        </Grid>
                                        <Grid item xs={6}>
                                            <DetailRow label="Duration" value={prescription.duration} />
                                        </Grid>
                                        <Grid item xs={6}>
                                            <DetailRow
                                                label="Prescribed"
                                                value={
                                                    prescription.prescribedOn
                                                        ? dayjs(prescription.prescribedOn).format('D MMM YYYY')
                                                        : ''
                                                }
                                            />
                                        </Grid>
                                    </Grid>

                                    <Typography variant="caption" color="text.secondary">
                                        Prescribed by {prescription.prescribedBy || 'an unnamed clinician'}
                                    </Typography>

                                    {prescription.notes && (
                                        <Typography variant="body2" color="text.secondary">
                                            {prescription.notes}
                                        </Typography>
                                    )}
                                </Box>
                            </Grid>
                        ))}
                    </Grid>
                </RecordsPanel>
            )}
        </Box>
    );
};

export default PrescriptionHistory;

