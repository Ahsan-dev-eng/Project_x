import React, { useState } from 'react';
import { Grid, TextField, Typography, Button, Container, Box, Alert } from '@mui/material';
import { Navigate, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import useAuth from '../../Hooks/useAuth';

const PlaceOrder = ({ id, medicineInfo }) => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { name, img2, price, description } = medicineInfo || {};
    const [orderInfo, setOrderInfo] = useState({
        name: user?.displayName || '',
        email: user?.email || '',
        phoneNumber: '',
        medicineName: name || '',
        address: '',
        status: 'Pending',
        productId: id,
    });
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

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

    const handleOrderInfo = (e) => {
        const { name, value } = e.target;
        setOrderInfo((prev) => ({ ...prev, [name]: value }));
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!orderInfo.phoneNumber || !orderInfo.address) {
            setError('Please provide phone number and address');
            return;
        }
        console.log('Order Info:', orderInfo);  
        setIsSubmitting(true);
        try {
            const response = await axios.post('http://localhost:3001/orders', orderInfo);
            if (response.data.insertedId) {
                Swal.fire({
                    position: 'top-end',
                    icon: 'success',
                    title: 'Order Placed Successfully',
                    showConfirmButton: false,
                    timer: 1500,
                });
                e.target.reset();
                setOrderInfo({
                    name: user?.displayName || '',
                    email: user?.email || '',
                    phoneNumber: '',
                    medicineName: name || '',
                    address: '',
                    status: 'Pending',
                    productId: id,
                });
                navigate('/dashboard');
            } else {
                setError('Failed to place order. Please try again.');
            }
        } catch (err) {
            console.error('Order submission error:', err);
            setError(
                err.response?.data?.error ||
                err.code === 'ERR_NETWORK' ? 'Network error: Unable to connect to server' :
                'Error placing order. Please try again.'
            );
        } finally {
            setIsSubmitting(false);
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
                    <Box sx={{ bgcolor: 'background.paper', p: 3, borderRadius: 2, boxShadow: 1 }}>
                        <Typography variant="h5" gutterBottom sx={{ fontWeight: 'bold' }}>
                            Place Your Order
                        </Typography>
                        {error && (
                            <Alert severity="error" sx={{ mb: 2 }}>
                                {error}
                            </Alert>
                        )}
                        <form onSubmit={handleSubmit}>
                            <TextField
                                fullWidth
                                margin="normal"
                                label="Medicine Name"
                                name="medicineName"
                                value={orderInfo.medicineName}
                                disabled
                                size="small"
                            />
                            <TextField
                                fullWidth
                                margin="normal"
                                label="Email"
                                name="email"
                                value={orderInfo.email}
                                disabled
                                size="small"
                                type="email"
                            />
                            <TextField
                                fullWidth
                                margin="normal"
                                label="Name"
                                name="name"
                                value={orderInfo.name}
                                onChange={handleOrderInfo}
                                size="small"
                            />
                            <TextField
                                fullWidth
                                margin="normal"
                                label="Phone Number"
                                name="phoneNumber"
                                value={orderInfo.phoneNumber}
                                onChange={handleOrderInfo}
                                size="small"
                                type="tel"
                                required
                            />
                            <TextField
                                fullWidth
                                margin="normal"
                                label="Address"
                                name="address"
                                value={orderInfo.address}
                                onChange={handleOrderInfo}
                                size="small"
                                required
                            />
                            <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
                                <Button
                                    variant="contained"
                                    type="submit"
                                    disabled={isSubmitting}
                                    sx={{ py: 1.5, minWidth: 120 }}
                                >
                                    {isSubmitting ? 'Submitting...' : 'Place Order'}
                                </Button>
                            </Box>
                        </form>
                    </Box>
                </Grid>
            </Grid>
        </Container>
    );
};

export default PlaceOrder;