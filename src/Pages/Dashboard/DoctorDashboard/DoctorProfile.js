import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Container,
    Divider,
    GridLegacy as Grid,
    Paper,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import BadgeIcon from '@mui/icons-material/Badge';
import EditIcon from '@mui/icons-material/Edit';
import SaveIcon from '@mui/icons-material/Save';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import dayjs from 'dayjs';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import ProfileImageUploader from './ProfileImageUploader';
import {
    applicationStatusLabel,
    applicationStatusTone,
} from '../../../services/doctorApplicationsService';
import {
    describeDoctorDashboardError,
    fetchDoctorProfile,
    toProfileUpdatePayload,
    updateDoctorProfile,
} from '../../../services/doctorDashboardService';
import { doctorProfileSchema } from '../../../validation/schemas';

/**
 * One labelled value of the professional profile.
 *
 * A value the backend did not send is shown as a dash instead of an empty
 * space, so the profile never looks broken.
 */
const ProfileField = ({ label, value }) => (
    <Box role="group" aria-label={label} sx={{ minWidth: 0 }}>
        <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
        >
            {label}
        </Typography>
        <Typography role="definition" variant="body2" sx={{ fontWeight: 600, mt: 0.25 }}>
            {value || '—'}
        </Typography>
    </Box>
);

/**
 * The values the editor form is opened with.
 *
 * The NUMERIC fields stay TEXT in the form, because a number input would
 * silently round a value the backend refuses (for example `45.999`). The
 * service layer converts them to numbers when it builds the request body.
 *
 * @param {object} profile the loaded profile
 * @returns {object} the form values
 */
const profileFormValues = (profile) => ({
    name: profile?.name || '',
    qualifications: profile?.qualifications || '',
    specializations: profile?.specializations || '',
    contact: profile?.contact || '',
    hospital: profile?.hospital || '',
    location: profile?.location || '',
    department: profile?.department || '',
    experience:
        profile?.experience === null || profile?.experience === undefined
            ? ''
            : String(profile.experience),
    // A fee of 0 is not a valid fee, so it is shown as an empty field
    // instead of a misleading `$0.00`.
    consultation_fee: profile?.consultation_fee ? String(profile.consultation_fee) : '',
});

/**
 * Doctor Dashboard — My Profile.
 *
 * Shows the doctor's own professional profile, taken from `GET /doctor/profile`.
 * The backend resolves the profile from the verified token, so there is no
 * doctor id anywhere in the request.
 *
 * The licence NUMBER is never part of the response — only whether one is on
 * file — so it can never be displayed here.
 *
 * An approved doctor can EDIT the permitted professional fields, upload or
 * replace the profile photograph and change the consultation fee. Everything
 * else — the verification state, the licence number, the account linkage and
 * the availability schedule — stays read-only.
 */
const DoctorProfile = () => {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    /** True while the editor is open. */
    const [isEditing, setIsEditing] = useState(false);
    /** The message of the last failed save. */
    const [saveError, setSaveError] = useState('');
    /** True once a change was confirmed by the backend. */
    const [saved, setSaved] = useState(false);

    /** A late response must never write into an unmounted component. */
    const mountedRef = useRef(true);
    /** Guards against a second submit while one is already in flight. */
    const submittingRef = useRef(false);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const {
        control,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(doctorProfileSchema),
        mode: 'onBlur',
        defaultValues: profileFormValues(null),
    });

    const loadProfile = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await fetchDoctorProfile();
            if (!mountedRef.current) return;
            setProfile(result);
            reset(profileFormValues(result));
        } catch (err) {
            if (!mountedRef.current) return;
            setProfile(null);
            setError(
                describeDoctorDashboardError(
                    err,
                    'We could not load your doctor profile. Please try again.'
                )
            );
        } finally {
            if (mountedRef.current) setLoading(false);
        }
    }, [reset]);

    /**
     * Reads the profile back after a change, so the page always shows the
     * server's saved representation instead of the submitted form.
     *
     * The failure is handed to the caller, because the page must keep the
     * editor open when the refresh fails.
     */
    const refreshProfile = useCallback(async () => {
        const result = await fetchDoctorProfile();
        if (!mountedRef.current) return null;
        setProfile(result);
        reset(profileFormValues(result));
        return result;
    }, [reset]);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    /** Opens the editor with the values that are currently saved. */
    const startEditing = () => {
        reset(profileFormValues(profile));
        setSaveError('');
        setSaved(false);
        setIsEditing(true);
    };

    /** Closes the editor and restores the values that were loaded. */
    const cancelEditing = () => {
        reset(profileFormValues(profile));
        setSaveError('');
        setSaved(false);
        setIsEditing(false);
    };

    /**
     * Saves the professional information.
     *
     * ONLY the fields the doctor actually changed are sent, so a field that
     * was not touched can never be cleared by accident.
     */
    const onSubmit = handleSubmit(async (values) => {
        if (submittingRef.current) return;
        submittingRef.current = true;
        setSaveError('');
        setSaved(false);

        try {
            const payload = toProfileUpdatePayload(values, profile);
            if (Object.keys(payload).length) {
                await updateDoctorProfile(payload);
            }
        } catch (err) {
            if (!mountedRef.current) return;
            // The entered values are preserved, so the doctor can retry.
            setSaveError(
                describeDoctorDashboardError(
                    err,
                    'We could not save your profile. Please try again.'
                )
            );
            return;
        } finally {
            submittingRef.current = false;
        }

        setSaved(true);
        try {
            await refreshProfile();
        } catch (err) {
            if (!mountedRef.current) return;
            setSaveError(
                describeDoctorDashboardError(
                    err,
                    'Your profile was saved, but we could not refresh it. Please try again.'
                )
            );
            return;
        }
        if (!mountedRef.current) return;
        setIsEditing(false);
    });

    /**
     * Reads the profile back after a photograph was uploaded or removed.
     */
    const handleImageChange = async () => {
        await refreshProfile();
    };

    if (loading) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <LoadingState label="Loading your profile…" minHeight={280} />
            </Container>
        );
    }

    if (error) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <ErrorState message={error} onRetry={loadProfile} retryLabel="Try again" />
            </Container>
        );
    }

    if (!profile) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <EmptyState
                    icon={<BadgeIcon />}
                    title="No doctor profile found"
                    description="Your MediMart account is not linked to a doctor profile yet."
                />
            </Container>
        );
    }


    const availability =
        Array.isArray(profile.availability) && profile.availability.length
            ? profile.availability.join(', ')
            : '';

    const experience =
        typeof profile.experience === 'number'
            ? `${profile.experience} ${profile.experience === 1 ? 'year' : 'years'}`
            : '';

    return (
        <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
            <Stack
                direction="row"
                spacing={1.5}
                alignItems="center"
                justifyContent="space-between"
                sx={{ mb: 3, flexWrap: 'wrap', gap: 1.5 }}
            >
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                    <BadgeIcon color="primary" />
                    <Box sx={{ minWidth: 0 }}>
                        <Typography variant="h4" sx={{ fontWeight: 800 }}>
                            My Profile
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            The professional information patients see in the MediMart doctor directory.
                        </Typography>
                    </Box>
                </Stack>
                {!isEditing && (
                    <Button
                        variant="contained"
                        startIcon={<EditIcon />}
                        onClick={startEditing}
                    >
                        Edit Profile
                    </Button>
                )}
            </Stack>

            {saved && !isEditing && (
                <Alert severity="success" sx={{ mb: 3, borderRadius: 3 }}>
                    Your profile has been updated.
                </Alert>
            )}

            {isEditing && (
                <Paper
                    sx={{
                        p: { xs: 2.5, sm: 3.5 },
                        mb: 3,
                        borderRadius: 3,
                        boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.14)',
                        border: '1px solid',
                        borderColor: 'divider',
                    }}
                >
                    <Stack
                        direction="row"
                        spacing={1.5}
                        alignItems="center"
                        justifyContent="space-between"
                        sx={{ flexWrap: 'wrap', gap: 1.5 }}
                    >
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                            Edit professional information
                        </Typography>
                        <Chip
                            icon={<VerifiedUserIcon />}
                            label={applicationStatusLabel(profile.verificationStatus)}
                            color={applicationStatusTone(profile.verificationStatus)}
                            size="small"
                            sx={{ fontWeight: 700 }}
                        />
                    </Stack>

                    <Divider sx={{ my: 2.5 }} />

                    <ProfileImageUploader
                        image={profile.image}
                        onImageChange={handleImageChange}
                        disabled={isSubmitting}
                    />

                    <Divider sx={{ my: 2.5 }} />

                    <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
                        Professional information
                    </Typography>

                    <Grid container spacing={2.5}>
                        <Grid item xs={12} sm={6}>
                            <Controller
                                name="name"
                                control={control}
                                render={({ field }) => (
                                    <TextField
                                        label="Full name"
                                        fullWidth
                                        value={field.value}
                                        onChange={field.onChange}
                                        onBlur={field.onBlur}
                                        error={!!errors.name}
                                        helperText={errors.name?.message}
                                    />
                                )}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <Controller
                                name="specializations"
                                control={control}
                                render={({ field }) => (
                                    <TextField
                                        label="Specialization"
                                        fullWidth
                                        value={field.value}
                                        onChange={field.onChange}
                                        onBlur={field.onBlur}
                                        error={!!errors.specializations}
                                        helperText={errors.specializations?.message}
                                    />
                                )}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <Controller
                                name="department"
                                control={control}
                                render={({ field }) => (
                                    <TextField
                                        label="Department"
                                        fullWidth
                                        value={field.value}
                                        onChange={field.onChange}
                                        onBlur={field.onBlur}
                                        error={!!errors.department}
                                        helperText={errors.department?.message}
                                    />
                                )}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <Controller
                                name="qualifications"
                                control={control}
                                render={({ field }) => (
                                    <TextField
                                        label="Qualifications"
                                        fullWidth
                                        multiline
                                        minRows={2}
                                        value={field.value}
                                        onChange={field.onChange}
                                        onBlur={field.onBlur}
                                        error={!!errors.qualifications}
                                        helperText={errors.qualifications?.message}
                                    />
                                )}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <Controller
                                name="experience"
                                control={control}
                                render={({ field }) => (
                                    <TextField
                                        label="Years of experience"
                                        fullWidth
                                        type="number"
                                        value={field.value}
                                        onChange={field.onChange}
                                        onBlur={field.onBlur}
                                        error={!!errors.experience}
                                        helperText={
                                            errors.experience?.message ||
                                            'A whole number between 0 and 80 years'
                                        }
                                    />
                                )}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <Controller
                                name="consultation_fee"
                                control={control}
                                render={({ field }) => (
                                    <TextField
                                        label="Consultation fee (USD)"
                                        fullWidth
                                        type="number"
                                        value={field.value}
                                        onChange={field.onChange}
                                        onBlur={field.onBlur}
                                        error={!!errors.consultation_fee}
                                        helperText={
                                            errors.consultation_fee?.message ||
                                            'Between $1 and $1000, with up to two decimal places'
                                        }
                                    />
                                )}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <Controller
                                name="hospital"
                                control={control}
                                render={({ field }) => (
                                    <TextField
                                        label="Hospital"
                                        fullWidth
                                        value={field.value}
                                        onChange={field.onChange}
                                        onBlur={field.onBlur}
                                        error={!!errors.hospital}
                                        helperText={errors.hospital?.message}
                                    />
                                )}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <Controller
                                name="location"
                                control={control}
                                render={({ field }) => (
                                    <TextField
                                        label="Location"
                                        fullWidth
                                        value={field.value}
                                        onChange={field.onChange}
                                        onBlur={field.onBlur}
                                        error={!!errors.location}
                                        helperText={errors.location?.message}
                                    />
                                )}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <Controller
                                name="contact"
                                control={control}
                                render={({ field }) => (
                                    <TextField
                                        label="Contact"
                                        fullWidth
                                        value={field.value}
                                        onChange={field.onChange}
                                        onBlur={field.onBlur}
                                        error={!!errors.contact}
                                        helperText={errors.contact?.message}
                                    />
                                )}
                            />
                        </Grid>
                    </Grid>

                    <Alert severity="info" sx={{ mt: 2.5, borderRadius: 3 }}>
                        Your availability schedule, verification status and licence number are
                        managed separately and are never changed here.
                    </Alert>

                    {saveError && (
                        <Alert severity="error" sx={{ mt: 2.5, borderRadius: 3 }}>
                            {saveError}
                        </Alert>
                    )}

                    <Stack
                        direction="row"
                        spacing={1.5}
                        justifyContent="flex-end"
                        sx={{ mt: 3 }}
                    >
                        <Button
                            variant="outlined"
                            onClick={cancelEditing}
                            disabled={isSubmitting}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="contained"
                            onClick={onSubmit}
                            disabled={isSubmitting}
                            startIcon={
                                isSubmitting ? (
                                    <CircularProgress size={16} color="inherit" />
                                ) : (
                                    <SaveIcon />
                                )
                            }
                        >
                            {isSubmitting ? 'Saving…' : 'Save changes'}
                        </Button>
                    </Stack>
                </Paper>
            )}

            {!isEditing && (
                <Paper
                    sx={{
                        p: { xs: 2.5, sm: 3.5 },
                        mb: 3,
                        borderRadius: 3,
                        boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.14)',
                        border: '1px solid',
                        borderColor: 'divider',
                    }}
                >
                <Stack
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ flexWrap: 'wrap', gap: 1.5 }}
                >
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {profile.name || 'Unnamed doctor'}
                    </Typography>
                    <Chip
                        icon={<VerifiedUserIcon />}
                        label={applicationStatusLabel(profile.verificationStatus)}
                        color={applicationStatusTone(profile.verificationStatus)}
                        size="small"
                        sx={{ fontWeight: 700 }}
                    />
                </Stack>

                <Divider sx={{ my: 2.5 }} />

                <Grid container spacing={3}>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Full name" value={profile.name} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Account email" value={profile.email} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Specialization" value={profile.specializations} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Department" value={profile.department} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Qualifications" value={profile.qualifications} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Experience" value={experience} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Hospital" value={profile.hospital} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Location" value={profile.location} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Contact" value={profile.contact} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Availability" value={availability} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField
                            label="Consultation fee"
                            value={
                                profile.consultation_fee
                                    ? `$${profile.consultation_fee.toFixed(2)}`
                                    : ''
                            }
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField
                            label="Patient rating"
                            value={profile.rating ? `${profile.rating.toFixed(1)} / 5` : ''}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField
                            label="Licence on file"
                            value={profile.licenseNumberOnFile ? 'Yes' : 'Not on file'}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField
                            label="Approved on"
                            value={
                                profile.verifiedAt
                                    ? dayjs(profile.verifiedAt).format('D MMM YYYY')
                                    : ''
                            }
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField
                            label="Profile completion"
                            value={`${profile.profileCompletion}%`}
                        />
                    </Grid>
                </Grid>
                </Paper>
            )}
        </Container>
    );
};

export default DoctorProfile;

