import axios from 'axios';
import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../../../Hooks/useAuth';
import {
    Container,
    Typography,
    Button,
    CircularProgress,
    Alert,
    Box,
    Grid,
    Card,
    CardContent,
    Chip,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import CreditCard from '@mui/icons-material/CreditCard';
import Footer from '../../Shared/Footer/Footer';
import Swal from 'sweetalert2';

const MyOrders = () => {
    const { user, token, isLoading: authLoading, authError } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [ordersInfo, setOrdersInfo] = useState([]);
    const [loading, setLoading] = useState(true);
    const [cancelLoading, setCancelLoading] = useState(null); // Track loading for specific order cancellation
    const [error, setError] = useState('');

    const fetchOrders = useCallback(async () => {
        if (!user?.email || !token) {
            setError('User not authenticated. Please log in.');
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const response = await axios.get(`http://localhost:3001/orders/${user.email}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            console.log('API Response:', response.data);
            const orders = Array.isArray(response.data) ? response.data : [];
            orders.forEach((order, index) => {
                console.log(`Order ${index + 1}:`, {
                    id: order._id,
                    email: order.email,
                    name: order.name,
                    status: order.status,
                    items: order.items,
                });
            });
            setOrdersInfo(orders);
            setError('');
        } catch (err) {
            console.error('Error fetching orders:', err);
            setError(
                err.response?.status === 404
                    ? 'No orders found for this user'
                    : err.response?.data?.error || 'Failed to load orders'
            );
            setOrdersInfo([]);
        } finally {
            setLoading(false);
        }
    }, [user?.email, token]);

    useEffect(() => {
        if (!authLoading && user?.email && token) {
            fetchOrders();
        }
    }, [authLoading, user?.email, token, fetchOrders]);

    const handleCancelNow = useCallback(
        async (id, status) => {
            if (status === 'Paid' || status === 'Shipped') {
                await Swal.fire({
                    title: 'Cannot Cancel!',
                    text: `Cannot cancel a ${status} order.`,
                    icon: 'error',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    background: '#f0fff4',
                    iconColor: '#d33',
                });
                return;
            }

            const result = await Swal.fire({
                title: 'Are you sure?',
                text: "You won't be able to revert this!",
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#3085d6',
                cancelButtonColor: '#d33',
                confirmButtonText: 'Yes, delete it!',
                background: '#f0fff4',
                iconColor: '#d33',
            });

            if (result.isConfirmed) {
                setCancelLoading(id);
                try {
                    const response = await axios.delete(`http://localhost:3001/orders/${id}`, {
                        headers: { Authorization: `Bearer ${token}` },
                    });
                    console.log('Delete Response:', response.data);
                    await Swal.fire({
                        title: 'Cancelled!',
                        text: 'Your order has been cancelled.',
                        icon: 'success',
                        timer: 3000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                        background: '#f0fff4',
                        iconColor: '#2e7d32',
                    });
                    setOrdersInfo(ordersInfo.filter((order) => order._id !== id));
                } catch (err) {
                    console.error('Error cancelling order:', err);
                    await Swal.fire({
                        title: 'Error!',
                        text: err.response?.status === 404
                            ? 'Order not found'
                            : err.response?.data?.error || 'Failed to cancel the order',
                        icon: 'error',
                        timer: 3000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                        background: '#f0fff4',
                        iconColor: '#d33',
                    });
                } finally {
                    setCancelLoading(null);
                }
            }
        },
        [ordersInfo, token]
    );

    const handleMakePayment = useCallback(
        (orderId) => {
            if (!orderId || !/^[0-9a-fA-F]{24}$/.test(orderId)) {
                Swal.fire({
                    title: 'Error!',
                    text: 'Invalid order ID. Please try again.',
                    icon: 'error',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    background: '#f0fff4',
                    iconColor: '#d33',
                });
                return;
            }
            console.log('Navigating to payment for order ID:', orderId);
            navigate('/makePayment', { state: { orderId } });
        },
        [navigate]
    );

    if (authLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress color="primary" size={60} />
                <Typography sx={{ ml: 2, color: 'text.secondary' }}>
                    Authenticating...
                </Typography>
            </Box>
        );
    }

    if (!user?.email || !token) {
        console.log('Redirecting to /login from /myorders, user:', user?.email, 'token:', !!token);
        return <navigate to="/login" state={{ from: location }} replace />;
    }

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress color="primary" size={60} />
                <Typography sx={{ ml: 2, color: 'text.secondary' }}>
                    Loading orders...
                </Typography>
            </Box>
        );
    }

    if (error) {
        return (
            <Container sx={{ my: 8, py: 4, maxWidth: 'sm' }}>
                <Alert
                    severity="error"
                    sx={{ borderRadius: 2, boxShadow: '0 2px 8px rgba(0,0,0,0.1)', maxWidth: '600px', minHeight: '100px', mx: 'auto' }}
                    role="alert"
                >
                    {error}
                </Alert>
                <Box sx={{ mt: 2, textAlign: 'center' }}>
                    <Button
                        variant="contained"
                        color="primary"
                        onClick={() => navigate('/explore')}
                        sx={{ mr: 2, px: 4, borderRadius: 2 }}
                        aria-label="Explore medicines"
                    >
                        Explore Medicines
                    </Button>
                    <Button
                        variant="contained"
                        color="success"
                        startIcon={<CreditCard />}
                        onClick={() => navigate('/makePayment')}
                        sx={{
                            px: 3,
                            borderRadius: 2,
                            '&:hover': {
                                transform: 'scale(1.05)',
                                boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                            },
                            transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                        }}
                        aria-label="Make payment"
                    >
                        Make Payment
                    </Button>
                </Box>
                <Footer />
            </Container>
        );
    }

    return (
        <>
            <Container sx={{ my: 8, py: 4, maxWidth: 'lg' }}>
                <Box
                    sx={{
                        p: 4,
                        borderRadius: 3,
                        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.1)',
                        bgcolor: 'background.paper',
                        mb: 4,
                        background: 'linear-gradient(135deg, #ffffff, #f5f7fa)',
                        maxWidth: '800px',
                        mx: 'auto',
                    }}
                >
                    <Typography
                        variant="h4"
                        sx={{
                            mb: 2,
                            fontWeight: 700,
                            background: 'linear-gradient(45deg, #1976d2, #21cbf3)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            textAlign: 'center',
                        }}
                    >
                        Your Orders ({ordersInfo.length})
                    </Typography>
                    <Typography
                        variant="subtitle1"
                        sx={{ color: 'text.secondary', textAlign: 'center', mb: 4 }}
                    >
                        Manage your placed orders below
                    </Typography>
                </Box>
                {ordersInfo.length === 0 ? (
                    <Box
                        sx={{
                            p: 4,
                            borderRadius: 3,
                            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                            bgcolor: 'background.paper',
                            textAlign: 'center',
                            maxWidth: '800px',
                            mx: 'auto',
                        }}
                    >
                        <Typography variant="h6" color="text.secondary">
                            No orders found.
                        </Typography>
                        <Button
                            variant="contained"
                            color="primary"
                            onClick={() => navigate('/explore')}
                            sx={{ mt: 2, px: 4, borderRadius: 2, mr: 2 }}
                            aria-label="Explore medicines"
                        >
                            Explore Medicines
                        </Button>
                        <Button
                            variant="contained"
                            color="success"
                            startIcon={<CreditCard />}
                            onClick={() => navigate('/makePayment')}
                            sx={{
                                mt: 2,
                                px: 3,
                                borderRadius: 2,
                                '&:hover': {
                                    transform: 'scale(1.05)',
                                    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                                },
                                transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                            }}
                            aria-label="Make payment"
                        >
                            Make Payment
                        </Button>
                    </Box>
                ) : (
                    <Grid container spacing={3} sx={{ justifyContent: 'center' }}>
                        {ordersInfo.map((order) => (
                            <Grid item xs={12} sm={6} md={4} key={order._id}>
                                <Card
                                    sx={{
                                        borderRadius: 3,
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                        '&:hover': {
                                            transform: 'translateY(-4px)',
                                            boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                                        },
                                        background: 'linear-gradient(135deg, #ffffff, #f9fbfc)',
                                        maxWidth: '400px',
                                        mx: 'auto',
                                    }}
                                    role="region"
                                    aria-label={`Order ${order._id}`}
                                >
                                    <CardContent sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 600 }}>
                                            Order for {order.name || 'Unknown User'}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Email: {order.email || 'N/A'}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Address: {order.address || 'N/A'}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Phone: {order.phoneNumber || 'N/A'}
                                        </Typography>
                                        <Typography variant="body2">
                                            Status:{' '}
                                            <Chip
                                                label={order.status || 'Pending'}
                                                color={
                                                    order.status === 'Paid'
                                                        ? 'primary'
                                                        : order.status === 'Shipped'
                                                        ? 'success'
                                                        : 'warning'
                                                }
                                                size="small"
                                                sx={{ fontWeight: 500 }}
                                            />
                                        </Typography>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1 }}>
                                            Items:
                                        </Typography>
                                        {order.items?.length > 0 ? (
                                            order.items.map((item, index) => (
                                                <Box key={index} sx={{ pl: 2 }}>
                                                    <Typography variant="body2">
                                                        - {item.medicineName || 'Unknown Medicine'} (Qty: {item.quantity || 0}, Price: ${item.price?.toFixed(2) || '0.00'})
                                                    </Typography>
                                                </Box>
                                            ))
                                        ) : (
                                            <Typography variant="body2" color="text.secondary">
                                                No items found
                                            </Typography>
                                        )}
                                        <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 1 }}>
                                            Total Price: ${order.total_price?.toFixed(2) || '0.00'}
                                        </Typography>
                                        <Box sx={{ mt: 2, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                                            <Button
                                                onClick={() => handleCancelNow(order._id, order.status)}
                                                variant="contained"
                                                color="error"
                                                size="small"
                                                disabled={order.status === 'Paid' || order.status === 'Shipped' || cancelLoading === order._id}
                                                startIcon={<DeleteIcon />}
                                                sx={{
                                                    px: 3,
                                                    borderRadius: 2,
                                                    '&:hover': {
                                                        transform: 'scale(1.05)',
                                                        boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                                                    },
                                                    transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                                }}
                                                aria-label={`Cancel order ${order._id}`}
                                            >
                                                {cancelLoading === order._id ? 'Cancelling...' : 'Cancel Order'}
                                            </Button>
                                            <Button
                                                onClick={() => handleMakePayment(order._id)}
                                                variant="contained"
                                                color="success"
                                                size="small"
                                                disabled={order.status === 'Paid' || order.status === 'Shipped'}
                                                startIcon={<CreditCard />}
                                                sx={{
                                                    px: 3,
                                                    borderRadius: 2,
                                                    '&:hover': {
                                                        transform: 'scale(1.05)',
                                                        boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                                                    },
                                                    transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                                }}
                                                aria-label={`Make payment for order ${order._id}`}
                                            >
                                                Make Payment
                                            </Button>
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Container>
            <Footer />
        </>
    );
};

export default MyOrders;