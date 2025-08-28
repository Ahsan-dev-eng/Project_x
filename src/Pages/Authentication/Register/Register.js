import React, { useState } from 'react';
import { Container, Typography, TextField, Button, CircularProgress, Alert, Box } from '@mui/material';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../../../Hooks/useAuth';

const Register = () => {
    const [registerData, setRegisterData] = useState({
        name: '',
        email: '',
        password: '',
        password2: '',
    });
    const [errors, setErrors] = useState({
        name: '',
        email: '',
        password: '',
        password2: '',
    });
    const { registerUser, isLoading, authError } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const handleOnChange = (e) => {
        const { name, value } = e.target;
        setRegisterData((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => ({ ...prev, [name]: '' }));
    };

    const validateForm = () => {
        let valid = true;
        const newErrors = {
            name: '',
            email: '',
            password: '',
            password2: '',
        };

        if (!registerData.name.trim()) {
            newErrors.name = 'Name is required';
            valid = false;
        }
        if (!registerData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerData.email)) {
            newErrors.email = 'Please enter a valid email address';
            valid = false;
        }
        if (!registerData.password || registerData.password.length < 6) {
            newErrors.password = 'Password must be at least 6 characters';
            valid = false;
        }
        if (registerData.password !== registerData.password2) {
            newErrors.password2 = 'Passwords do not match';
            valid = false;
        }

        setErrors(newErrors);
        return valid;
    };

    const handleRegisterSubmit = (e) => {
        e.preventDefault();
        if (!validateForm()) {
            console.log('Form validation failed:', errors);
            return;
        }
        registerUser(
            registerData.email,
            registerData.password,
            location.state?.from || '/',
            registerData.name
        ).then(() => {
            navigate(location.state?.from || '/');
        });
    };

    return (
        <Container
            sx={{
                marginTop: '100px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                maxWidth: 'sm',
            }}
        >
            <Typography
                variant="h4"
                gutterBottom
                sx={{
                    fontWeight: 700,
                    background: 'linear-gradient(45deg, #1976d2, #21cbf3)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                }}
            >
                Register
            </Typography>
            {authError && (
                <Alert severity="error" sx={{ width: '100%', maxWidth: '400px', mb: 2 }}>
                    {authError}
                </Alert>
            )}
            {isLoading ? (
                <CircularProgress sx={{ my: 4 }} />
            ) : (
                <Box
                    component="form"
                    onSubmit={handleRegisterSubmit}
                    sx={{
                        width: '100%',
                        maxWidth: '400px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                    }}
                    noValidate
                    aria-label="Registration form"
                >
                    <TextField
                        label="Your Name"
                        name="name"
                        value={registerData.name}
                        onChange={handleOnChange}
                        variant="outlined"
                        fullWidth
                        error={!!errors.name}
                        helperText={errors.name}
                        aria-describedby="name-error"
                    />
                    <TextField
                        label="Your Email"
                        name="email"
                        type="email"
                        value={registerData.email}
                        onChange={handleOnChange}
                        variant="outlined"
                        fullWidth
                        error={!!errors.email}
                        helperText={errors.email}
                        aria-describedby="email-error"
                    />
                    <TextField
                        label="Your Password"
                        name="password"
                        type="password"
                        value={registerData.password}
                        onChange={handleOnChange}
                        variant="outlined"
                        fullWidth
                        error={!!errors.password}
                        helperText={errors.password}
                        aria-describedby="password-error"
                    />
                    <TextField
                        label="Confirm Password"
                        name="password2"
                        type="password"
                        value={registerData.password2}
                        onChange={handleOnChange}
                        variant="outlined"
                        fullWidth
                        error={!!errors.password2}
                        helperText={errors.password2}
                        aria-describedby="password2-error"
                    />
                    <Button
                        type="submit"
                        variant="contained"
                        color="primary"
                        sx={{
                            mt: 2,
                            py: 1.5,
                            bgcolor: '#1976d2',
                            '&:hover': { bgcolor: '#1565c0' },
                            textTransform: 'none',
                            fontWeight: 600,
                        }}
                    >
                        Register
                    </Button>
                    <NavLink
                        to="/login"
                        style={{ textDecoration: 'none', textAlign: 'center' }}
                    >
                        <Button
                            variant="text"
                            color="primary"
                            sx={{ textTransform: 'none', mt: 1 }}
                        >
                            Already Registered? Please Login
                        </Button>
                    </NavLink>
                </Box>
            )}
        </Container>
    );
};

export default Register;