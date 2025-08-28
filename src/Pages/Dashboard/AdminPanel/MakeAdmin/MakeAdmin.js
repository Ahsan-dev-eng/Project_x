import React, { useState } from 'react';
import { TextField, Button, Typography, Container, Alert, Box, CircularProgress } from '@mui/material';
import axios from 'axios';
import Swal from 'sweetalert2';
import Navigations from '../../../Shared/Navigations/Navigations';
import Footer from '../../../Shared/Footer/Footer';
import useAuth from '../../../../Hooks/useAuth';
import { Navigate } from 'react-router-dom';

const MakeAdmin = () => {
    const { user, token, admin, isLoading } = useAuth();
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const [successEmail, setSuccessEmail] = useState('');
    const [loading, setLoading] = useState(false);

    const handleEmailChange = (e) => {
        setEmail(e.target.value);
        setError('');
        setSuccessEmail('');
    };

    const validateEmail = (email) => {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    };

    const handleAdminSubmit = async (e) => {
        e.preventDefault();
        if (!validateEmail(email)) {
            setError('Please enter a valid email address');
            return;
        }

        const result = await Swal.fire({
            title: 'Are you sure?',
            text: `You are making ${email} an admin`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, make admin!',
            background: '#f0fff4',
            iconColor: '#d33',
        });

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const response = await axios.put(
                    'http://localhost:3001/users/admin',
                    { email },
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (response.data.modifiedCount > 0) {
                    await Swal.fire({
                        title: 'Success!',
                        text: `${email} is now an admin`,
                        icon: 'success',
                        timer: 2000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                        background: '#f0fff4',
                        iconColor: '#2e7d32',
                    });
                    setSuccessEmail(email);
                    setEmail('');
                    setError('');
                } else {
                    await Swal.fire({
                        title: 'Error!',
                        text: 'User not found or already an admin',
                        icon: 'error',
                        timer: 2000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                    });
                    setError('User not found or already an admin');
                }
            } catch (err) {
                console.error('Error making admin:', err);
                const errorMessage = err.response?.data?.error || 'Failed to make admin';
                await Swal.fire({
                    title: 'Error!',
                    text: errorMessage,
                    icon: 'error',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                });
                setError(errorMessage);
            } finally {
                setLoading(false);
            }
        }
    };

    if (isLoading || loading) {
        return (
            <>
                
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', bgcolor: '#f5f5f5' }}>
                    <CircularProgress color="primary" />
                </Box>
               
            </>
        );
    }

    if (!user?.email || !token || !admin) {
        return <Navigate to="/login" />;
    }

    return (
        <>
            <Container sx={{ mt: 6, mb: 10, maxWidth: 'lg', bgcolor: '#ffffff', p: 3, borderRadius: 1, boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                <Typography
                    variant="h4"
                    sx={{
                        mb: 4,
                        fontWeight: 700,
                        background: 'linear-gradient(45deg, #1976d2, #21cbf3)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                        textAlign: 'center',
                    }}
                >
                    Make Admin for Managing Your Site
                </Typography>
                {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
                {successEmail && (
                    <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }}>
                        {successEmail} is now an admin!
                    </Alert>
                )}
                <form onSubmit={handleAdminSubmit}>
                    <TextField
                        id="email"
                        type="email"
                        value={email}
                        onChange={handleEmailChange}
                        label="Enter Email"
                        variant="outlined"
                        error={!!error}
                        helperText={error || ''}
                        sx={{ mb: 3, maxWidth: '400px', width: '100%' }}
                    />
                    <Box>
                        <Button
                            type="submit"
                            variant="contained"
                            color="primary"
                            disabled={loading || !email || !validateEmail(email)}
                            sx={{ py: 1.5, px: 4, fontSize: '1rem', bgcolor: '#1976d2', '&:hover': { bgcolor: '#1565c0' } }}
                        >
                            Make Admin
                        </Button>
                    </Box>
                </form>
            </Container>
            
        </>
    );
};

export default MakeAdmin;