import React, { useState } from 'react';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    CircularProgress,
    Container,
    GridLegacy as Grid,
    Paper,
    TextField,
    Typography,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import MedicalInformationIcon from '@mui/icons-material/MedicalInformation';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import useAuth from '../../../Hooks/useAuth';
import swal from '../../../services/notification';
import CredentialUploader from './CredentialUploader';
import Navigations from '../../Shared/Navigations/Navigations';
import { doctorApplicationSchema } from '../../../validation/schemas';
import {
    describeDoctorApplicationError,
    submitDoctorApplication,
} from '../../../services/doctorApplicationsService';
import { saveDoctorApplicationDraft } from '../../../services/doctorApplicationDraft';

/**
 * Doctor Application Form (Module 4).
 *
 * An authenticated MediMart User can apply to join the doctor directory.
 *
 * Submitting an application does NOT make anybody a doctor: the backend keeps
 * the account role as `User` and only an administrator can approve the
 * application. The confirmation below therefore states that the application is
 * awaiting review.
 */
const DoctorApplicationForm = () => {
    const { user } = useAuth();
    const [submitError, setSubmitError] = useState('');
    const [submitted, setSubmitted] = useState(false);

    const {
        register,
        control,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(doctorApplicationSchema),
        mode: 'onBlur',
        defaultValues: {
            name: user?.displayName || '',
            licenseNumber: '',
            qualifications: '',
            specializations: '',
            experience: '',
            contact: '',
            hospital: '',
            location: '',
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
            const result = await submitDoctorApplication(application, values.credentials || []);

            // The backend never returns the licence number to the applicant, so
            // a local copy of what was submitted is kept. It is what lets the
            // status page resend the current licence number on a resubmission
            // instead of letting the backend erase it.
            saveDoctorApplicationDraft(application);

            setSubmitted(true);
            reset();

            swal.fire({
                title: 'Application received',
                text: 'Your doctor application is now awaiting review by an administrator.',
                icon: 'success',
                toast: true,
                timer: 4000,
            });

            return result;
        } catch (error) {
            const message = describeDoctorApplicationError(
                error,
                'We could not submit your application. Please try again.'
            );
            setSubmitError(message);
        }
    };

    return (
        <>
            <Navigations />
            <Box sx={{ backgroundColor: 'background.default', py: { xs: 3, md: 6 } }}>
                <Container maxWidth="md">
                    <Box sx={{ textAlign: 'center', mb: 4 }}>
                        <Box
                            sx={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: 64,
                                height: 64,
                                borderRadius: '50%',
                                bgcolor: 'rgba(15, 118, 110, 0.1)',
                                color: 'primary.main',
                                mb: 1.5,
                            }}
                        >
                            <MedicalInformationIcon sx={{ fontSize: 34 }} />
                        </Box>
                        <Typography
                            variant="h4"
                            sx={{
                                fontWeight: 800,
                                color: 'primary.main',
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                            }}
                        >
                            Apply as a Doctor
                        </Typography>
                        <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ mt: 1, maxWidth: 560, mx: 'auto' }}
                        >
                            Join the MediMart doctor directory. Fill in your professional details and
                            attach your credentials — an administrator reviews every application
                            before it is approved.
                        </Typography>
                    </Box>

                    {submitted && (
                        <Alert severity="success" sx={{ mb: 3, borderRadius: 3 }}>
                            <AlertTitle sx={{ fontWeight: 700 }}>
                                Your application has been submitted
                            </AlertTitle>
                            Your application is now pending Admin review. You will be able to use
                            the doctor features once an administrator approves it.
                        </Alert>
                    )}

                    {submitError && (
                        <Alert severity="error" sx={{ mb: 3, borderRadius: 3 }}>
                            <AlertTitle sx={{ fontWeight: 700 }}>
                                We could not submit your application
                            </AlertTitle>
                            {submitError}
                        </Alert>
                    )}

                    <Paper
                        component="form"
                        onSubmit={handleSubmit(onSubmit)}
                        noValidate
                        aria-label="Doctor application form"
                        sx={{ p: { xs: 2.5, sm: 4 }, borderRadius: 4, boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.14)' }}
                    >
                        <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                            Professional details
                        </Typography>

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
                                    helperText={errors.licenseNumber?.message}
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label="Qualifications"
                                    multiline
                                    minRows={2}
                                    placeholder="e.g. MBBS, FCPS (Medicine)"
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
                                    placeholder="e.g. Cardiology"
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
                                    placeholder="e.g. +15550104242"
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
                                    placeholder="e.g. Dhaka, Bangladesh"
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
                            Upload your medical licence and any degree certificates. Every file is
                            stored privately and is only visible to MediMart administrators.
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

                        <Box
                            sx={{
                                display: 'flex',
                                justifyContent: 'flex-end',
                                mt: 4,
                                gap: 2,
                                flexDirection: { xs: 'column-reverse', sm: 'row' },
                            }}
                        >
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
                                sx={{ minWidth: 220 }}
                            >
                                {isSubmitting ? 'Submitting…' : 'Submit application'}
                            </Button>
                        </Box>
                    </Paper>
                </Container>
            </Box>
        </>
    );
};

export default DoctorApplicationForm;
