import React from 'react';
import { Container, TextField, Typography, Button, CircularProgress, Alert, Box, Link } from '@mui/material';
import { NavLink } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { emailSchema } from '../../../validation/schemas';
import useAuth from '../../../Hooks/useAuth';

/**
 * The password reset form.
 *
 * The address rule is the shared `emailSchema`, so this form validates an
 * email address in exactly the same way as the sign in and the registration
 * forms.
 */
const forgotPasswordSchema = z.object({ email: emailSchema });

const ForgotPassword = () => {
    const { resetPassword, resetMessage, resetError, resetSending } = useAuth();

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(forgotPasswordSchema),
        mode: 'onBlur',
        defaultValues: { email: '' },
    });

    const onSubmit = async (values) => {
        // The page never navigates on its own: the user stays here to read
        // the outcome of the request.
        await resetPassword(values.email);
    };

    // A request is in flight while the hook says so, or while the form is
    // still handing the values over to the hook.
    const sending = Boolean(resetSending || isSubmitting);

    return (
        <Container
            sx={{
                mt: { xs: 10, md: 14 },
                mb: { xs: 10, md: 6 },
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                maxWidth: 'sm',
            }}
        >
            <Typography variant="h4" sx={{ fontWeight: 800, color: 'primary.main', mb: 1 }}>
                Forgot password
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3, textAlign: 'center' }}>
                Enter the email address you use for MediMart and we will send you a link to reset your password.
            </Typography>

            {/*
                The success notice is deliberately GENERIC. Firebase answers
                `auth/user-not-found` for an address that has no account, so
                the very same wording is used for both outcomes and the page
                never reveals whether an account exists.
            */}
            {resetMessage && (
                <Alert severity="success" sx={{ mb: 2, width: '100%', maxWidth: '440px' }}>
                    {resetMessage}
                </Alert>
            )}
            {resetError && (
                <Alert severity="error" sx={{ mb: 2, width: '100%', maxWidth: '440px' }}>
                    {resetError}
                </Alert>
            )}

            <Box
                component="form"
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                aria-label="Forgot password form"
                sx={{
                    width: '100%',
                    maxWidth: '440px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                    p: { xs: 2.5, sm: 3 },
                    borderRadius: 4,
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'background.paper',
                    boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.14)',
                }}
            >
                <TextField
                    label="Email address"
                    name="email"
                    type="email"
                    autoComplete="email"
                    fullWidth
                    {...register('email')}
                    error={!!errors.email}
                    helperText={errors.email?.message}
                />
                <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={sending}
                    fullWidth
                >
                    {sending ? (
                        <>
                            <CircularProgress size={24} color="inherit" sx={{ mr: 1 }} />
                            Sending reset link...
                        </>
                    ) : (
                        'Send reset link'
                    )}
                </Button>
                <Link
                    component={NavLink}
                    to="/login"
                    underline="hover"
                    sx={{ alignSelf: 'center', mt: -1, fontWeight: 600 }}
                >
                    Back to sign in
                </Link>
            </Box>
        </Container>
    );
};

export default ForgotPassword;
