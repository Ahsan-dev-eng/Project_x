import React, { useCallback, useEffect, useState } from 'react';
import { Box, Button, GridLegacy as Grid, MenuItem, TextField, Typography } from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import PersonIcon from '@mui/icons-material/Person';
import EditIcon from '@mui/icons-material/Edit';
import dayjs from 'dayjs';
import useAuth from '../../../Hooks/useAuth';
import swal from '../../../services/notification';
import HealthSectionHeader from '../../../components/healthRecords/HealthSectionHeader';
import RecordsPanel from '../../../components/healthRecords/RecordsPanel';
import RecordFormDialog from '../../../components/healthRecords/RecordFormDialog';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import SampleDataBanner from '../../../components/healthRecords/SampleDataBanner';
import {
    healthProfileSchema,
    BLOOD_GROUP_OPTIONS,
    GENDER_OPTIONS,
} from '../../../validation/schemas';
import {
    fetchHealthProfile,
    saveHealthProfile,
    describeHealthRecordError,
} from '../../../services/healthRecordsService';

const EMPTY_PROFILE = {
    fullName: '',
    dateOfBirth: '',
    bloodGroup: '',
    gender: '',
    heightCm: '',
    weightKg: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    address: '',
    chronicConditions: '',
};

/** Maps an API profile onto the string based form model. */
const toFormValues = (profile) => {
    if (!profile) return { ...EMPTY_PROFILE };
    return {
        fullName: profile.fullName || '',
        dateOfBirth: profile.dateOfBirth ? dayjs(profile.dateOfBirth).format('YYYY-MM-DD') : '',
        bloodGroup: profile.bloodGroup || '',
        gender: profile.gender || '',
        heightCm: profile.heightCm ?? '',
        weightKg: profile.weightKg ?? '',
        emergencyContactName: profile.emergencyContactName || '',
        emergencyContactPhone: profile.emergencyContactPhone || '',
        address: profile.address || '',
        chronicConditions: profile.chronicConditions || '',
    };
};

const DetailRow = ({ label, value }) => (
    <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
            {label}
        </Typography>
        <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.25, wordBreak: 'break-word' }}>
            {value || 'Not provided'}
        </Typography>
    </Box>
);

/**
 * Patient Health Profile — the patient can create and update the details that
 * make up their health record.
 */
const PatientHealthProfile = () => {
    const { user } = useAuth();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [formError, setFormError] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [isFixture, setIsFixture] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(healthProfileSchema),
        mode: 'onBlur',
        defaultValues: { ...EMPTY_PROFILE, fullName: user?.displayName || '' },
    });

    const loadProfile = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await fetchHealthProfile();
            setProfile(result.data || null);
            setIsFixture(result.fixture);
            reset(toFormValues(result.data));
            return result.data || null;
        } catch (err) {
            setError(describeHealthRecordError(err, 'We could not load your health profile.'));
            return null;
        } finally {
            setLoading(false);
        }
    }, [reset]);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    const handleOpenDialog = () => {
        reset(toFormValues(profile));
        setFormError('');
        setDialogOpen(true);
    };

    const onSubmit = async (values) => {
        setFormError('');
        const isCreating = !profile;

        try {
            const payload = {
                ...values,
                heightCm: values.heightCm === '' ? null : Number(values.heightCm),
                weightKg: values.weightKg === '' ? null : Number(values.weightKg),
            };
            const result = await saveHealthProfile(payload);
            setIsFixture(result.fixture);
            setDialogOpen(false);

            // Always read the profile back after an upsert so the page displays
            // the server's saved representation rather than the submitted form.
            const refreshedProfile = await loadProfile();
            if (!refreshedProfile) return;

            swal.fire({
                title: result.fixture
                    ? 'Sample profile updated'
                    : isCreating
                      ? 'Health profile created'
                      : 'Health profile saved',
                text: result.fixture
                    ? 'This change was applied to the sample session only and was not saved to any server.'
                    : isCreating
                      ? 'Your health profile has been created.'
                      : 'Your health profile has been updated.',
                icon: 'success',
                toast: true,
                timer: 3200,
            });
        } catch (err) {
            setFormError(describeHealthRecordError(err, 'We could not save your health profile.'));
        }
    };

    return (
        <Box>
            <HealthSectionHeader
                title="Patient Health Profile"
                description="These details help your care team treat you accurately. Only you can see them unless you grant access to a doctor."
                icon={<PersonIcon color="primary" />}
                action={
                    profile ? (
                        <Button variant="contained" startIcon={<EditIcon />} onClick={handleOpenDialog}>
                            Edit profile
                        </Button>
                    ) : null
                }
            />

            {isFixture && <SampleDataBanner />}

            {loading && <LoadingState label="Loading your health profile…" />}

            {!loading && error && <ErrorState message={error} onRetry={loadProfile} />}

            {!loading && !error && !profile && (
                <EmptyState
                    icon={<PersonIcon />}
                    title="No health profile yet"
                    description="Create your health profile so that doctors treating you have the right information to hand."
                    actionLabel="Create Health Profile"
                    onAction={handleOpenDialog}
                />
            )}

            {!loading && !error && profile && (
                <RecordsPanel
                    title="Personal details"
                    subtitle={
                        profile.updatedAt
                            ? `Last updated ${dayjs(profile.updatedAt).format('D MMM YYYY')}`
                            : undefined
                    }
                    icon={<PersonIcon />}
                >
                    <Grid container spacing={3}>
                        <Grid item xs={12} sm={6} md={4}>
                            <DetailRow label="Full name" value={profile.fullName} />
                        </Grid>
                        <Grid item xs={12} sm={6} md={4}>
                            <DetailRow
                                label="Date of birth"
                                value={
                                    profile.dateOfBirth
                                        ? dayjs(profile.dateOfBirth).format('D MMM YYYY')
                                        : ''
                                }
                            />
                        </Grid>
                        <Grid item xs={12} sm={6} md={4}>
                            <DetailRow label="Blood group" value={profile.bloodGroup} />
                        </Grid>
                        <Grid item xs={12} sm={6} md={4}>
                            <DetailRow label="Gender" value={profile.gender} />
                        </Grid>
                        <Grid item xs={12} sm={6} md={4}>
                            <DetailRow
                                label="Height"
                                value={profile.heightCm ? `${profile.heightCm} cm` : ''}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6} md={4}>
                            <DetailRow
                                label="Weight"
                                value={profile.weightKg ? `${profile.weightKg} kg` : ''}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6} md={4}>
                            <DetailRow
                                label="Emergency contact"
                                value={profile.emergencyContactName}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6} md={4}>
                            <DetailRow
                                label="Emergency phone"
                                value={profile.emergencyContactPhone}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6} md={4}>
                            <DetailRow label="Address" value={profile.address} />
                        </Grid>
                        <Grid item xs={12}>
                            <DetailRow
                                label="Ongoing conditions and notes"
                                value={profile.chronicConditions}
                            />
                        </Grid>
                    </Grid>
                </RecordsPanel>
            )}

            <RecordFormDialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                title={profile ? 'Edit health profile' : 'Create Health Profile'}
                description="Only the details you enter here are stored. MediMart never shares them without your consent."
                submitLabel={profile ? 'Save changes' : 'Create profile'}
                onSubmit={handleSubmit(onSubmit)}
                isSubmitting={isSubmitting}
                error={formError}
            >
                <Grid container spacing={2}>
                    <Grid item xs={12}>
                        <TextField
                            fullWidth
                            label="Full name"
                            size="small"
                            {...register('fullName')}
                            error={!!errors.fullName}
                            helperText={errors.fullName?.message}
                            required
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Date of birth"
                            type="date"
                            size="small"
                            InputLabelProps={{ shrink: true }}
                            {...register('dateOfBirth')}
                            error={!!errors.dateOfBirth}
                            helperText={errors.dateOfBirth?.message}
                            required
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <Controller
                            name="bloodGroup"
                            control={control}
                            render={({ field }) => (
                                <TextField
                                    fullWidth
                                    select
                                    label="Blood group"
                                    size="small"
                                    {...field}
                                    error={!!errors.bloodGroup}
                                    helperText={errors.bloodGroup?.message}
                                >
                                    <MenuItem value="">Not specified</MenuItem>
                                    {BLOOD_GROUP_OPTIONS.map((group) => (
                                        <MenuItem key={group} value={group}>
                                            {group}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            )}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <Controller
                            name="gender"
                            control={control}
                            render={({ field }) => (
                                <TextField
                                    fullWidth
                                    select
                                    label="Gender"
                                    size="small"
                                    {...field}
                                    error={!!errors.gender}
                                    helperText={errors.gender?.message}
                                >
                                    <MenuItem value="">Not specified</MenuItem>
                                    {GENDER_OPTIONS.map((option) => (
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
                            label="Height (cm)"
                            type="number"
                            size="small"
                            {...register('heightCm')}
                            error={!!errors.heightCm}
                            helperText={errors.heightCm?.message}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Weight (kg)"
                            type="number"
                            size="small"
                            {...register('weightKg')}
                            error={!!errors.weightKg}
                            helperText={errors.weightKg?.message}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Emergency contact name"
                            size="small"
                            {...register('emergencyContactName')}
                            error={!!errors.emergencyContactName}
                            helperText={errors.emergencyContactName?.message}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                        <TextField
                            fullWidth
                            label="Emergency contact phone"
                            size="small"
                            {...register('emergencyContactPhone')}
                            error={!!errors.emergencyContactPhone}
                            helperText={errors.emergencyContactPhone?.message}
                        />
                    </Grid>
                    <Grid item xs={12}>
                        <TextField
                            fullWidth
                            label="Address"
                            multiline
                            minRows={2}
                            size="small"
                            {...register('address')}
                            error={!!errors.address}
                            helperText={errors.address?.message}
                        />
                    </Grid>
                    <Grid item xs={12}>
                        <TextField
                            fullWidth
                            label="Ongoing conditions and notes"
                            multiline
                            minRows={3}
                            size="small"
                            {...register('chronicConditions')}
                            error={!!errors.chronicConditions}
                            helperText={errors.chronicConditions?.message}
                        />
                    </Grid>
                </Grid>
            </RecordFormDialog>
        </Box>
    );
};

export default PatientHealthProfile;

