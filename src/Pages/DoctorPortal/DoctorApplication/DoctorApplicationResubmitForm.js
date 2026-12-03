import React, { useState } from 'react';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    CircularProgress,
    GridLegacy as Grid,
    Paper,
    TextField,
    Typography,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import useAuth from '../../../Hooks/useAuth';
import swal from '../../../services/notification';
import CredentialUploader from './CredentialUploader';
import { doctorApplicationSchema } from '../../../validation/schemas';
import {
    describeDoctorApplicationError,
    resubmitDoctorApplication,
} from '../../../services/doctorApplicationsService';
import {
    readDoctorApplicationDraft,
    saveDoctorApplicationDraft,
} from '../../../services/doctorApplicationDraft';

/**
 * Doctor Application Resubmission Form (Module 4).
 *
 * Only reachable from the status page when the backend reports a state that
 * may be resubmitted from (`requires-changes` or `rejected`). The backend
 * enforces the same rule, so this UI guard is a convenience, not the
 * authority.
 *
 * The licence number is always sent back. The backend unsets the stored value
 * whenever the field is omitted, and it never returns the value to the
 * applicant, so the local draft of the applicant's own submission is the only
 * source. When that draft is unavailable the field stays empty and REQUIRED,
 * so the form cannot be submitted until the applicant enters it again.
 */
const DoctorApplicationResubmitForm = ({ status, onResubmitted }) => {
    const { user } = useAuth();
    const [submitError, setSubmitError] = useState('');

    const draft = readDoctorApplicationDraft();

    const {
        register,
        control,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(doctorApplicationSchema),
        mode: 'onBlur',
        defaultValues: {
            name: draft?.name || user?.displayName || '',
            licenseNumber: draft?.licenseNumber || '',
            qualifications: draft?.qualifications || '',
            specializations: draft?.specializations || '',
            experience: draft?.experience === undefined ? '' : draft.experience,
            contact: draft?.contact || '',
            hospital: draft?.hospital || '',
            location: draft?.location || '',
            credentials: [],
        },
    });

    const onSubmit = async (values) => {
        setSubmitError('');

        const application = {
            name: values.name,
            licenseNumber: values.licenseNumber,
            qualifications: values.qualifications,
            specializations: values.specializations,
            experience: values.experience,
            contact: values.contact,
            hospital: values.hospital,
            location: values.location,
        };

        try {
            await resubmitDoctorApplication(application, values.credentials || []);

            // Keep the local copy in step with what was just sent.
            saveDoctorApplicationDraft(application);

            swal.fire({
                title: 'Application resubmitted',
                text: 'Your updated application is now awaiting review by an administrator.',
                icon: 'success',
                toast: true,
                timer: 4000,
            });

            await onResubmitted?.();
        } catch (error) {
            setSubmitError(
                describeDoctorApplicationError(
                    error,
                    'We could not resubmit your application. Please try again.'
                )
            );
        }
    };

    const existingCredentials = status?.credentialCount || 0;

    return (
        <Paper
            component="form"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            aria-label="Doctor application resubmission form"
            sx={{ p: { xs: 2.5, sm: 3.5 }, borderRadius: 4, boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.14)' }}
        >
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                Update your application
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Correct the details below and send your application for review again. The
                administrator will see your updated application and the documents you attach here.
            </Typography>

            {status?.applicationNote && (
                <Alert severity="warning" sx={{ mb: 3, borderRadius: 3 }}>
                    <AlertTitle sx={{ fontWeight: 700 }}>Feedback from the administrator</AlertTitle>
                    {status.applicationNote}
                </Alert>
            )}

            {submitError && (
                <Alert severity="error" sx={{ mb: 3, borderRadius: 3 }}>
                    <AlertTitle sx={{ fontWeight: 700 }}>
                        We could not resubmit your application
                    </AlertTitle>
                    {submitError}
                </Alert>
            )}

            <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Full name"
                        required
                        {...register('name')}
                        error={!!errors.name}
                        helperText={errors.name?.message}
                    />
                </Grid>
                <Grid item xs={12} sm={6}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Medical licence number"
                        required
                        {...register('licenseNumber')}
                        error={!!errors.licenseNumber}
                        helperText={
                            errors.licenseNumber?.message ||
                            'Your licence number stays exactly as it is unless you change it.'
                        }
                    />
                </Grid>
                <Grid item xs={12}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Qualifications"
                        multiline
                        minRows={2}
                        {...register('qualifications')}
                        error={!!errors.qualifications}
                        helperText={errors.qualifications?.message}
                    />
                </Grid>
                <Grid item xs={12} sm={6}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Specialization"
                        {...register('specializations')}
                        error={!!errors.specializations}
                        helperText={errors.specializations?.message}
                    />
                </Grid>
                <Grid item xs={12} sm={6}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Years of experience"
                        type="number"
                        inputProps={{ min: 0, max: 80, step: 1 }}
                        {...register('experience')}
                        error={!!errors.experience}
                        helperText={errors.experience?.message}
                    />
                </Grid>
                <Grid item xs={12} sm={6}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Contact phone"
                        {...register('contact')}
                        error={!!errors.contact}
                        helperText={errors.contact?.message}
                    />
                </Grid>
                <Grid item xs={12} sm={6}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Hospital / clinic"
                        {...register('hospital')}
                        error={!!errors.hospital}
                        helperText={errors.hospital?.message}
                    />
                </Grid>
                <Grid item xs={12}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Location"
                        {...register('location')}
                        error={!!errors.location}
                        helperText={errors.location?.message}
                    />
                </Grid>
            </Grid>

            <Typography variant="h6" sx={{ fontWeight: 700, mt: 4, mb: 1 }}>
                Credential documents
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {existingCredentials > 0 ? (
                    <>
                        You currently have {existingCredentials} document
                        {existingCredentials === 1 ? '' : 's'} on file. Uploading new documents
                        replaces them, and the previous files are removed. Leave the upload area
                        empty to keep the documents you already submitted.
                    </>
                ) : (
                    <>
                        You have no documents on file yet. You can attach up to 5 documents — PDF,
                        JPEG, PNG or WebP, 10 MB each.
                    </>
                )}
            </Typography>

            <Controller
                name="credentials"
                control={control}
                render={({ field }) => (
                    <CredentialUploader
                        files={field.value || []}
                        onChange={field.onChange}
                        error={errors.credentials?.message}
                        disabled={isSubmitting}
                    />
                )}
            />

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 4 }}>
                <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={isSubmitting}
                    startIcon={
                        isSubmitting ? (
                            <CircularProgress size={20} color="inherit" />
                        ) : (
                            <CloudUploadIcon />
                        )
                    }
                >
                    {isSubmitting ? 'Resubmitting…' : 'Resubmit application'}
                </Button>
            </Box>
        </Paper>
    );
};

export default DoctorApplicationResubmitForm;
