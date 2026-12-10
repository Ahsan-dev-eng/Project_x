import React from 'react';
import { Container, TextField, Typography, Button, CircularProgress, Alert, Box, IconButton, InputAdornment, Link } from '@mui/material';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import useAuth from '../../../../Hooks/useAuth';
import { AUTH_ERROR_CODE } from '../../../../services/api';

const loginSchema = z.object({
    email: z.string().min(1, 'Email is required').email('Please enter a valid email address'),
    password: z.string().min(1, 'Password is required'),
});

const Login = () => {
    const {
        user,
        token,
        isLoading,
        authError,
        authErrorCode,
        verificationMessage,
        resendVerificationEmail,
        loginUser,
        profileError,
        profileLoading,
        retryProfile,
    } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = React.useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(loginSchema),
        mode: 'onBlur',
        defaultValues: { email: '', password: '' },
    });

    const onSubmit = async (values) => {
        await loginUser(values.email, values.password, location, navigate);
    };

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
                Welcome back
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3, textAlign: 'center' }}>
                Sign in to track orders, appointments and prescriptions.
            </Typography>

            <Box
                component="form"
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                aria-label="Login form"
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
                <TextField
                    label="Password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    fullWidth
                    {...register('password')}
                    error={!!errors.password}
                    helperText={errors.password?.message}
                    InputProps={{
                        endAdornment: (
                            <InputAdornment position="end">
                                <IconButton
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    edge="end"
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                >
                                    {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                                </IconButton>
                            </InputAdornment>
                        ),
                    }}
                />
                {/*
                    Password recovery. It is a plain link to the public
                    `/forgot-password` page, so the sign-in flow itself is
                    never disturbed.
                */}
                <Link
                    component={NavLink}
                    to="/forgot-password"
                    underline="hover"
                    sx={{ alignSelf: 'flex-end', mt: -1, fontWeight: 600 }}
                >
                    Forgot your password?
                </Link>
                <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={isLoading || isSubmitting}
                    fullWidth
                >
                    {isLoading || isSubmitting ? (
                        <CircularProgress size={24} color="inherit" />
                    ) : (
                        'Sign in'
                    )}
                </Button>
                <NavLink to="/register" style={{ textDecoration: 'none', textAlign: 'center' }}>
                    <Button variant="text" color="primary" fullWidth>
                        New user? Create an account
                    </Button>
                </NavLink>
            </Box>

            {isLoading && <CircularProgress sx={{ mt: 2 }} />}
            {/*
                The success notice is only correct once the BACKEND session
                exists. Showing it for a Firebase-only sign-in would hide a
                failed login behind a success message.
            */}
            {user?.email && token && !authError && (
                <Alert severity="success" sx={{ mt: 2, width: '100%', maxWidth: '440px' }}>
                    Login successful!
                </Alert>
            )}
            {authError && <Alert severity="error" sx={{ mt: 2, width: '100%', maxWidth: '440px' }}>{authError}</Alert>}
            {/*
                The backend refuses an unverified Firebase email address when
                it would claim an EXISTING account. The only remedy is to
                verify the email address, so the user is offered a fresh
                verification message. This never creates a second account.
            */}
            {authErrorCode === AUTH_ERROR_CODE.ACCOUNT_EMAIL_UNVERIFIED && (
                <Box
                    sx={{
                        mt: 2,
                        width: '100%',
                        maxWidth: '440px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1,
                    }}
                >
                    <Button variant="outlined" onClick={resendVerificationEmail}>
                        Resend verification email
                    </Button>
                    {verificationMessage && <Alert severity="info">{verificationMessage}</Alert>}
                </Box>
            )}
            {profileError && (
                <Alert
                    severity="warning"
                    sx={{ mt: 2, width: '100%', maxWidth: '440px' }}
                    action={
                        <Button color="inherit" size="small" onClick={retryProfile} disabled={profileLoading}>
                            Retry
                        </Button>
                    }
                >
                    {profileError}
                </Alert>
            )}
        </Container>
    );
};

export default Login;