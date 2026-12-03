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
import WarningIcon from '@mui/icons-material/Warning';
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
import { allergySchema, ALLERGY_SEVERITY_OPTIONS } from '../../../validation/schemas';
import {
    fetchAllergies,
    createAllergy,
    updateAllergy,
    deleteAllergy,
    describeHealthRecordError,
} from '../../../services/healthRecordsService';

const EMPTY_ALLERGY = {
    allergen: '',
    reaction: '',
    severity: 'Mild',
    reportedOn: '',
    notes: '',
};

const toFormValues = (allergy) => {
    if (!allergy) return { ...EMPTY_ALLERGY };
    return {
        allergen: allergy.allergen || '',
        reaction: allergy.reaction || '',
        severity: allergy.severity || 'Mild',
        reportedOn: allergy.reportedOn ? dayjs(allergy.reportedOn).format('YYYY-MM-DD') : '',
        notes: allergy.notes || '',
    };
};

/**
 * Allergy Management — the patient can add, edit and remove allergies so that
 * they are visible to any doctor they grant access to.
 */
const AllergyManagement = () => {
    const [allergies, setAllergies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [formError, setFormError] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingAllergy, setEditingAllergy] = useState(null);
    const [isFixture, setIsFixture] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(allergySchema),
        mode: 'onBlur',
        defaultValues: EMPTY_ALLERGY,
    });

    const loadAllergies = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await fetchAllergies();
            setAllergies(Array.isArray(result.data) ? result.data : []);
            setIsFixture(result.fixture);
        } catch (err) {
            setError(describeHealthRecordError(err, 'We could not load your allergy records.'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAllergies();
    }, [loadAllergies]);

    const openCreateDialog = () => {
        setEditingAllergy(null);
        reset(EMPTY_ALLERGY);
        setFormError('');
        setDialogOpen(true);
    };

    const openEditDialog = (allergy) => {
        setEditingAllergy(allergy);
        reset(toFormValues(allergy));
        setFormError('');
        setDialogOpen(true);
    };

    const onSubmit = async (values) => {
        setFormError('');
        try {
            const result = editingAllergy
                ? await updateAllergy(editingAllergy._id, values)
                : await createAllergy(values);

            setIsFixture(result.fixture);
            setDialogOpen(false);
            swal.fire({
                title: result.fixture
                    ? 'Sample allergy updated'
                    : editingAllergy
                      ? 'Allergy updated'
                      : 'Allergy added',
                text: result.fixture
                    ? 'This change was applied to the sample session only and was not saved to any server.'
                    : 'Your allergy list has been updated.',
                icon: 'success',
                toast: true,
                timer: 3200,
            });
            await loadAllergies();
        } catch (err) {
            setFormError(describeHealthRecordError(err, 'We could not save this allergy.'));
        }
    };

    const handleDelete = async (allergy) => {
        const confirmed = await swal.fire({
            title: 'Delete this allergy?',
            text: `"${allergy.allergen}" will be removed from your allergy list. This cannot be undone.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Delete allergy',
            cancelButtonText: 'Keep allergy',
            confirmButtonColor: '#B91C1C',
        });

        if (!confirmed?.isConfirmed) return;

        try {
            const result = await deleteAllergy(allergy._id);
            setIsFixture(result.fixture);
            swal.fire({
                title: 'Allergy deleted',
                text: result.fixture
                    ? 'The sample allergy was removed from this session only.'
                    : 'The allergy was removed from your list.',
                icon: 'success',
                toast: true,
                timer: 2800,
            });
            await loadAllergies();
        } catch (err) {
            swal.fire({
                title: 'Could not delete allergy',
                text: describeHealthRecordError(err, 'Please try again.'),
                icon: 'error',
            });
        }
    };

    return (
        <Box>
            <HealthSectionHeader
                title="Allergy Management"
                description="Record any allergies, the reaction they cause and how severe it is. Severe allergies are highlighted for your care team."
                icon={<WarningIcon color="primary" />}
                action={
                    <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateDialog}>
                        Add allergy
                    </Button>
                }
            />

            {isFixture && <SampleDataBanner />}

            {loading && <LoadingState label="Loading your allergy records…" />}

            {!loading && error && <ErrorState message={error} onRetry={loadAllergies} />}

            {!loading && !error && allergies.length === 0 && (
                <EmptyState
                    icon={<WarningIcon />}
                    title="No allergies recorded"
                    description="Add any allergies so that doctors treating you are warned before prescribing medication."
                    actionLabel="Add your first allergy"
                    onAction={openCreateDialog}
                />
            )}

            {!loading && !error && allergies.length > 0 && (
                <RecordsPanel
                    title="Recorded allergies"
                    subtitle="Allergies are shared with any doctor you grant access to."
                    icon={<WarningIcon />}
                    count={allergies.length}
                    countLabel="allergies"
                >
                    <Grid container spacing={2}>
                        {allergies.map((allergy) => (
                            <Grid item xs={12} md={6} key={allergy._id}>
                                <Box
                                    sx={{
                                        height: '100%',
                                        p: 2.5,
                                        borderRadius: 3,
                                        border: '1px solid',
                                        borderColor: allergy.severity === 'Severe' ? 'error.main' : 'divider',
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
                                                {allergy.allergen}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                Reaction: {allergy.reaction || 'Not recorded'}
                                            </Typography>
                                        </Box>
                                        <HealthStatusChip label={allergy.severity} />
                                    </Box>

                                    <Typography variant="caption" color="text.secondary">
                                        Reported{' '}
                                        {allergy.reportedOn
                                            ? dayjs(allergy.reportedOn).format('D MMM YYYY')
                                            : 'on an unknown date'}
                                    </Typography>

                                    {allergy.notes && (
                                        <Typography variant="body2" color="text.secondary">
                                            {allergy.notes}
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
                                        <Tooltip title="Edit allergy">
                                            <IconButton
                                                size="small"
                                                aria-label={`Edit ${allergy.allergen}`}
                                                onClick={() => openEditDialog(allergy)}
                                            >
                                                <EditIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip title="Delete allergy">
                                            <IconButton
                                                size="small"
                                                color="error"
                                                aria-label={`Delete ${allergy.allergen}`}
                                                onClick={() => handleDelete(allergy)}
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
                title={editingAllergy ? 'Edit allergy' : 'Add allergy'}
                description="Tell us what you are allergic to and how your body reacts."
                submitLabel={editingAllergy ? 'Save changes' : 'Add allergy'}
                onSubmit={handleSubmit(onSubmit)}
                isSubmitting={isSubmitting}
                error={formError}
            >
                <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Allergen"
                            size="small"
                            {...register('allergen')}
                            error={!!errors.allergen}
                            helperText={errors.allergen?.message}
                            required
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Reaction"
                            size="small"
                            {...register('reaction')}
                            error={!!errors.reaction}
                            helperText={errors.reaction?.message}
                            required
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <Controller
                            name="severity"
                            control={control}
                            render={({ field }) => (
                                <TextField
                                    fullWidth
                                    select
                                    label="Severity"
                                    size="small"
                                    {...field}
                                    error={!!errors.severity}
                                    helperText={errors.severity?.message}
                                >
                                    {ALLERGY_SEVERITY_OPTIONS.map((option) => (
                                        <MenuItem key={option} value={option}>
                                            {option}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            )}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Date reported"
                            type="date"
                            size="small"
                            InputLabelProps={{ shrink: true }}
                            {...register('reportedOn')}
                            error={!!errors.reportedOn}
                            helperText={errors.reportedOn?.message}
                            required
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

export default AllergyManagement;


