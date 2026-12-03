import React, { useCallback, useEffect, useState } from 'react';
import {
    Box,
    Button,
    GridLegacy as Grid,
    IconButton,
    MenuItem,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import HistoryIcon from '@mui/icons-material/History';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import dayjs from 'dayjs';
import swal from '../../../services/notification';
import HealthSectionHeader from '../../../components/healthRecords/HealthSectionHeader';
import RecordsPanel from '../../../components/healthRecords/RecordsPanel';
import RecordFormDialog from '../../../components/healthRecords/RecordFormDialog';
import HealthStatusChip from '../../../components/healthRecords/HealthStatusChip';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import SampleDataBanner from '../../../components/healthRecords/SampleDataBanner';
import {
    medicalHistorySchema,
    MEDICAL_HISTORY_STATUS_OPTIONS,
} from '../../../validation/schemas';
import {
    fetchMedicalHistory,
    createMedicalHistoryEntry,
    updateMedicalHistoryEntry,
    deleteMedicalHistoryEntry,
    describeHealthRecordError,
} from '../../../services/healthRecordsService';

const EMPTY_ENTRY = {
    condition: '',
    diagnosedOn: '',
    status: 'Active',
    treatingDoctor: '',
    notes: '',
};

const toFormValues = (entry) => {
    if (!entry) return { ...EMPTY_ENTRY };
    return {
        condition: entry.condition || '',
        diagnosedOn: entry.diagnosedOn ? dayjs(entry.diagnosedOn).format('YYYY-MM-DD') : '',
        status: entry.status || 'Active',
        treatingDoctor: entry.treatingDoctor || '',
        notes: entry.notes || '',
    };
};

/**
 * Medical History — the patient can add, edit and remove conditions,
 * diagnoses and past treatment.
 */
const MedicalHistory = () => {
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [formError, setFormError] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingEntry, setEditingEntry] = useState(null);
    const [isFixture, setIsFixture] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(medicalHistorySchema),
        mode: 'onBlur',
        defaultValues: EMPTY_ENTRY,
    });

    const loadEntries = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await fetchMedicalHistory();
            setEntries(Array.isArray(result.data) ? result.data : []);
            setIsFixture(result.fixture);
        } catch (err) {
            setError(describeHealthRecordError(err, 'We could not load your medical history.'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadEntries();
    }, [loadEntries]);

    const openCreateDialog = () => {
        setEditingEntry(null);
        reset(EMPTY_ENTRY);
        setFormError('');
        setDialogOpen(true);
    };

    const openEditDialog = (entry) => {
        setEditingEntry(entry);
        reset(toFormValues(entry));
        setFormError('');
        setDialogOpen(true);
    };

    const onSubmit = async (values) => {
        setFormError('');
        try {
            const result = editingEntry
                ? await updateMedicalHistoryEntry(editingEntry._id, values)
                : await createMedicalHistoryEntry(values);

            setIsFixture(result.fixture);
            setDialogOpen(false);
            swal.fire({
                title: result.fixture
                    ? 'Sample entry updated'
                    : editingEntry
                      ? 'Medical history updated'
                      : 'Medical history added',
                text: result.fixture
                    ? 'This change was applied to the sample session only and was not saved to any server.'
                    : 'Your medical history has been updated.',
                icon: 'success',
                toast: true,
                timer: 3200,
            });
            await loadEntries();
        } catch (err) {
            setFormError(
                describeHealthRecordError(err, 'We could not save this medical history entry.')
            );
        }
    };

    const handleDelete = async (entry) => {
        const confirmed = await swal.fire({
            title: 'Delete this entry?',
            text: `"${entry.condition}" will be removed from your medical history. This cannot be undone.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Delete entry',
            cancelButtonText: 'Keep entry',
            confirmButtonColor: '#B91C1C',
        });

        if (!confirmed?.isConfirmed) return;

        try {
            const result = await deleteMedicalHistoryEntry(entry._id);
            setIsFixture(result.fixture);
            swal.fire({
                title: 'Entry deleted',
                text: result.fixture
                    ? 'The sample entry was removed from this session only.'
                    : 'The entry was removed from your medical history.',
                icon: 'success',
                toast: true,
                timer: 2800,
            });
            await loadEntries();
        } catch (err) {
            swal.fire({
                title: 'Could not delete entry',
                text: describeHealthRecordError(err, 'Please try again.'),
                icon: 'error',
            });
        }
    };

    return (
        <Box>
            <HealthSectionHeader
                title="Medical History"
                description="Record the conditions you have been diagnosed with, when they were diagnosed and who treated you."
                icon={<HistoryIcon color="primary" />}
                action={
                    <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateDialog}>
                        Add entry
                    </Button>
                }
            />

            {isFixture && <SampleDataBanner />}

            {loading && <LoadingState label="Loading your medical history…" />}

            {!loading && error && <ErrorState message={error} onRetry={loadEntries} />}

            {!loading && !error && entries.length === 0 && (
                <EmptyState
                    icon={<HistoryIcon />}
                    title="No medical history recorded"
                    description="Add your conditions, diagnoses and past treatment so your care team has a complete picture."
                    actionLabel="Add your first entry"
                    onAction={openCreateDialog}
                />
            )}

            {!loading && !error && entries.length > 0 && (
                <RecordsPanel
                    title="Recorded history"
                    subtitle="Most recently added entries appear first."
                    icon={<HistoryIcon />}
                    count={entries.length}
                    countLabel="entries"
                >
                    <Grid container spacing={2}>
                        {entries.map((entry) => (
                            <Grid item xs={12} md={6} key={entry._id}>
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
                                        gap: 1.25,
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
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                                {entry.condition}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                Diagnosed{' '}
                                                {entry.diagnosedOn
                                                    ? dayjs(entry.diagnosedOn).format('D MMM YYYY')
                                                    : 'on an unknown date'}
                                            </Typography>
                                        </Box>
                                        <HealthStatusChip label={entry.status} />
                                    </Box>

                                    {entry.treatingDoctor && (
                                        <Typography variant="body2" color="text.secondary">
                                            Treated by {entry.treatingDoctor}
                                        </Typography>
                                    )}
                                    {entry.notes && (
                                        <Typography variant="body2" color="text.secondary">
                                            {entry.notes}
                                        </Typography>
                                    )}

                                    <Box
                                        sx={{
                                            display: 'flex',
                                            justifyContent: 'flex-end',
                                            gap: 0.5,
                                            mt: 'auto',
                                        }}
                                    >
                                        <Tooltip title="Edit entry">
                                            <IconButton
                                                size="small"
                                                aria-label={`Edit ${entry.condition}`}
                                                onClick={() => openEditDialog(entry)}
                                            >
                                                <EditIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip title="Delete entry">
                                            <IconButton
                                                size="small"
                                                color="error"
                                                aria-label={`Delete ${entry.condition}`}
                                                onClick={() => handleDelete(entry)}
                                            >
                                                <DeleteIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                    </Box>
                                </Box>
                            </Grid>
                        ))}
                    </Grid>
                </RecordsPanel>
            )}

            <RecordFormDialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                title={editingEntry ? 'Edit medical history entry' : 'Add medical history entry'}
                description="Describe the condition, when it was diagnosed and who treated you."
                submitLabel={editingEntry ? 'Save changes' : 'Add entry'}
                onSubmit={handleSubmit(onSubmit)}
                isSubmitting={isSubmitting}
                error={formError}
            >
                <Grid container spacing={2}>
                    <Grid item xs={12}>
                        <TextField
                            fullWidth
                            label="Condition or procedure"
                            size="small"
                            {...register('condition')}
                            error={!!errors.condition}
                            helperText={errors.condition?.message}
                            required
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Date diagnosed"
                            type="date"
                            size="small"
                            InputLabelProps={{ shrink: true }}
                            {...register('diagnosedOn')}
                            error={!!errors.diagnosedOn}
                            helperText={errors.diagnosedOn?.message}
                            required
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <Controller
                            name="status"
                            control={control}
                            render={({ field }) => (
                                <TextField
                                    fullWidth
                                    select
                                    label="Status"
                                    size="small"
                                    {...field}
                                    error={!!errors.status}
                                    helperText={errors.status?.message}
                                >
                                    {MEDICAL_HISTORY_STATUS_OPTIONS.map((option) => (
                                        <MenuItem key={option} value={option}>
                                            {option}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            )}
                        />
                    </Grid>
                    <Grid item xs={12}>
                        <TextField
                            fullWidth
                            label="Treating doctor or clinic"
                            size="small"
                            {...register('treatingDoctor')}
                            error={!!errors.treatingDoctor}
                            helperText={errors.treatingDoctor?.message}
                        />
                    </Grid>
                    <Grid item xs={12}>
                        <TextField
                            fullWidth
                            label="Notes"
                            multiline
                            minRows={3}
                            size="small"
                            {...register('notes')}
                            error={!!errors.notes}
                            helperText={errors.notes?.message}
                        />
                    </Grid>
                </Grid>
            </RecordFormDialog>
        </Box>
    );
};

export default MedicalHistory;


