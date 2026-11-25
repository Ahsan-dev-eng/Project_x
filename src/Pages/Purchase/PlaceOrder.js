import React from 'react';
import { GridLegacy as Grid, TextField, Typography, Button, Container, Box } from '@mui/material';
import { Navigate, useNavigate } from 'react-router-dom';
import swal from '../../services/notification';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { orderSchema } from '../../validation/schemas';
import api from '../../services/api';
import endpoints from '../../services/endpoints';
import useAuth from '../../Hooks/useAuth';

const PlaceOrder = ({ id, medicineInfo }) => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { name, img2, price, description } = medicineInfo || {};

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(orderSchema),
        mode: 'onBlur',
        defaultValues: {
            name: user?.displayName || '',
            email: user?.email || '',
            phoneNumber: '',
            address: '',
        },
    });

    if (!user?.email) {
        return <Navigate to="/login" state={{ from: `/buy/${id}` }} replace />;
    }

    if (!medicineInfo) {
        return (
            <Container sx={{ mt: 8, textAlign: 'center' }}>
                <Typography variant="h5" color="error">
                    Medicine data not found. Please try again.
                </Typography>
                <Button variant="contained" onClick={() => navigate('/explore')} sx={{ mt: 2 }}>
                    Back to Explore
                </Button>
            </Container>
        );
    }

    const onSubmit = async (values) => {
        try {
            const response = await api.post(endpoints.orders, {
                ...values,
                medicineName: name || '',
                productId: id,
                status: 'Pending',
            });
            if (response.data.insertedId) {
                swal.fire({
                    position: 'top-end',
                    icon: 'success',
                    title: 'Order placed successfully',
                    showConfirmButton: false,
                    timer: 1500,
                });
                navigate('/dashboard');
            }
        } catch (err) {
            console.error('Order submission error:', err);
            swal.fire({
                title: 'Error',
                text: err.response?.data?.error || err.userMessage || 'Error placing order. Please try again.',
                icon: 'error',
                confirmButtonColor: '#B91C1C',
            });
        }
    };
    
    return (
        <Container sx={{ mt: 8, mb: 4 }}>
            <Grid container spacing={3} alignItems="center">
                <Grid item xs={12} md={8}>
                    <Box sx={{ textAlign: { xs: 'center', md: 'left' } }}>
                        <img
                            src={img2 || 'https://via.placeholder.com/300'}
                            alt={name || 'Medicine'}
                            style={{ maxWidth: '100%', height: 'auto', borderRadius: '8px' }}
                        />
                        <Typography variant="h4" sx={{ mt: 2, fontWeight: 'bold' }}>
                            {name || 'Unknown Medicine'}
                        </Typography>
                        <Typography variant="body1" sx={{ mt: 1, color: 'text.secondary' }}>
                            {description || 'No description available'}
                        </Typography>
                        <Typography variant="h5" sx={{ mt: 2, color: 'primary.main' }}>
                            ${price || 'N/A'}
                        </Typography>
                    </Box>
                </Grid>
                <Grid item xs={12} md={4}>
                    <Box
                        component="form"
                        onSubmit={handleSubmit(onSubmit)}
                        noValidate
                        sx={{
                            bgcolor: 'background.paper',
                            p: 3,
                            borderRadius: 4,
                            border: '1px solid',
                            borderColor: 'divider',
                        }}
                    >
                        <Typography variant="h5" gutterBottom sx={{ fontWeight: 700 }}>
                            Place your order
                        </Typography>
                        <TextField
                            fullWidth
                            margin="normal"
                            label="Medicine"
                            value={name || ''}
                            size="small"
                            InputProps={{ readOnly: true }}
                        />
                        <TextField
                            fullWidth
                            margin="normal"
                            label="Email"
                            type="email"
                            size="small"
                            {...register('email')}
                            error={!!errors.email}
                            helperText={errors.email?.message}
                            InputProps={{ readOnly: true }}
                        />
                        <TextField
                            fullWidth
                            margin="normal"
                            label="Full name"
                            size="small"
                            {...register('name')}
                            error={!!errors.name}
                            helperText={errors.name?.message}
                        />
                        <TextField
                            fullWidth
                            margin="normal"
                            label="Phone number"
                            type="tel"
                            size="small"
                            {...register('phoneNumber')}
                            error={!!errors.phoneNumber}
                            helperText={errors.phoneNumber?.message}
                            required
                        />
                        <TextField
                            fullWidth
                            margin="normal"
                            label="Delivery address"
                            multiline
                            rows={3}
                            size="small"
                            {...register('address')}
                            error={!!errors.address}
                            helperText={errors.address?.message}
                            required
                        />
                        <Box sx={{ mt: 2 }}>
                            <Button
                                variant="contained"
                                type="submit"
                                size="large"
                                fullWidth
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? 'Submitting…' : 'Place order'}
                            </Button>
                        </Box>
                    </Box>
                </Grid>
            </Grid>
        </Container>
    );
};

export default PlaceOrder;