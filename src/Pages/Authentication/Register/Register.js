import React from 'react';
import { Container, Typography, TextField, Button, CircularProgress, Alert, Box, IconButton, InputAdornment } from '@mui/material';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema } from '../../../validation/schemas';
import useAuth from '../../../Hooks/useAuth';

const Register = () => {
    const { registerUser, isLoading, authError } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [showPassword, setShowPassword] = React.useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(registerSchema),
        mode: 'onBlur',
        defaultValues: {
            name: '',
            email: '',
            password: '',
            confirmPassword: '',
        },
    });

    const onSubmit = async (values) => {
        const registered = await registerUser(values.email, values.password, values.name);
        if (registered) {
            navigate(location.state?.from || '/');
        }
    };

    return (
        <Container
            sx={{
                mt: { xs: 10, md: 12 },
                mb: { xs: 10, md: 6 },
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                maxWidth: 'sm',
            }}
        >
            <Typography variant="h4" sx={{ fontWeight: 800, color: 'primary.main', mb: 1 }}>
                Create your account
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3, textAlign: 'center' }}>
                Order medicines, book doctors and manage your care in one place.
            </Typography>

            {authError && (
                <Alert severity="error" sx={{ width: '100%', maxWidth: '440px', mb: 2 }}>
                    {authError}
                </Alert>
            )}

            <Box
                component="form"
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                aria-label="Registration form"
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
                    label="Full name"
                    name="name"
                    autoComplete="name"
                    fullWidth
                    {...register('name')}
                    error={!!errors.name}
                    helperText={errors.name?.message}
                />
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
                    autoComplete="new-password"
                    fullWidth
                    {...register('password')}
                    error={!!errors.password}
                    helperText={errors.password?.message || 'At least 8 characters with upper, lower and a number'}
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
                <TextField
                    label="Confirm password"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    fullWidth
                    {...register('confirmPassword')}
                    error={!!errors.confirmPassword}
                    helperText={errors.confirmPassword?.message}
                />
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
                        'Create account'
                    )}
                </Button>
                <NavLink to="/login" style={{ textDecoration: 'none', textAlign: 'center' }}>
                    <Button variant="text" color="primary" fullWidth>
                        Already registered? Sign in
                    </Button>
                </NavLink>
            </Box>
        </Container>
    );
};

export default Register;
