import React, { useState, useEffect } from 'react';
import { Navigate, useNavigate, useLocation } from 'react-router-dom';
import {
    Container,
    Typography,
    Button,
    CircularProgress,
    Alert,
    Box,
    Card,
    CardMedia,
    GridLegacy as Grid,
    TextField,
    InputAdornment,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    IconButton,
    TableContainer,
    Paper,
    Divider,
} from '@mui/material';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import swal from '../../services/notification';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { orderSchema } from '../../validation/schemas';
import api from '../../services/api';
import endpoints from '../../services/endpoints';
import { useCart } from '../../Context/CartProvider';
import useAuth from '../../Hooks/useAuth';
import Navigations from '../Shared/Navigations/Navigations';
import Footer from '../Shared/Footer/Footer';
import Chatbot from '../Home/Banner/Chatbot';
import { changeCartQuantity } from '../../services/cart';

const Purchase = () => {
    const { user, isLoading: authLoading, authError } = useAuth();
    const { items: cart, refreshCart, updateItems, clearCart } = useCart();
    const navigate = useNavigate();
    const location = useLocation();
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [actionError, setActionError] = useState('');
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(orderSchema),
        mode: 'onBlur',
        defaultValues: { phoneNumber: '', address: '' },
    });

    const [voucherCode, setVoucherCode] = useState('');
    const [discount, setDiscount] = useState(0);
    const [voucherError, setVoucherError] = useState('');
    const [isPlacingOrder, setIsPlacingOrder] = useState(false);

    useEffect(() => {
        if (authLoading) {
            return;
        }
        if (!user?.email) {
            setLoadError(authError || 'You must be logged in to view this page.');
            setLoading(false);
            return;
        }
        refreshCart()
            .then(() => setLoadError(''))
            .catch((err) => {
                setLoadError(err.response?.data?.error || err.userMessage || 'Failed to load cart');
            })
            .finally(() => setLoading(false));
    }, [user?.email, authLoading, authError, refreshCart]);

    const updateCart = async (updatedCart) => {
        try {
            await updateItems(updatedCart);
            setActionError('');
        } catch (err) {
            console.error('Error updating cart:', err);
            setActionError(err.response?.data?.error || err.userMessage || 'Failed to update cart');
        }
    };

    const handleQuantityChange = (index, delta) => {
        updateCart(changeCartQuantity(cart, index, delta));
    };

    const handleRemoveItem = (index) => {
        const updatedCart = cart.filter((_, i) => i !== index);
        updateCart(updatedCart);
    };

    const calculateSubtotal = () => {
        return cart.reduce((sum, item) => sum + (item.price || 0) * (item.quantity || 1), 0);
    };

    const calculateDiscountAmount = () => {
        return calculateSubtotal() * discount;
    };

    const calculateTotal = () => {
        return (calculateSubtotal() - calculateDiscountAmount()).toFixed(2);
    };

    const handleApplyVoucher = async () => {
        if (!voucherCode.trim()) {
            setVoucherError('Please enter a voucher code');
            return;
        }
        try {
            const response = await api.post(endpoints.applyVoucher, { code: voucherCode });
            setDiscount(response.data.discount || 0);
            setVoucherError('');
            await swal.fire({
                title: 'Voucher Applied!',
                text: `Discount of ${response.data.discount * 100}% applied`,
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                background: '#f0fff4',
                iconColor: '#2e7d32',
            });
        } catch (err) {
            console.error('Error applying voucher:', err.response?.data?.error || err.message);
            setDiscount(0);
            setVoucherError(err.response?.data?.error || 'Invalid voucher code');
        }
    };

    const handlePlaceOrder = async (values) => {
        if (cart.length === 0) {
            setActionError('Your cart is empty.');
            return;
        }

        setIsPlacingOrder(true);
        setActionError('');

        try {
            const items = cart.map(item => ({
                productId: item.productId,
                medicineName: item.medicineName, // Fixed to match cart schema
                quantity: item.quantity,
                price: item.price,
            }));
            const total_price = calculateTotal();
            const response = await api.post(endpoints.orders, {
                email: user.email,
                name: user.displayName || 'Anonymous',
                phoneNumber: values.phoneNumber,
                address: values.address,
                items,
                total_price: parseFloat(total_price),
                status: 'Pending',
            });
            let cartCleanupFailed = false;
            try {
                await clearCart();
            } catch (cleanupError) {
                cartCleanupFailed = true;
                console.error('Order placed, but the cart could not be cleared:', cleanupError);
            }
            setVoucherCode('');
            setDiscount(0);
            await swal.fire({
                title: 'Order Placed!',
                text: cartCleanupFailed
                    ? `Your order (ID: ${response.data.orderId}) was placed, but the cart could not be cleared automatically.`
                    : `Your order (ID: ${response.data.orderId}) has been placed successfully.`,
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                background: '#f0fff4',
                iconColor: '#2e7d32',
            });
            navigate('/dashboard', { replace: true });
        } catch (err) {
            console.error('Error placing order:', {
                message: err.message,
                status: err.response?.status,
                data: err.response?.data,
            });
            setActionError(err.response?.data?.error || 'Failed to place order');
        } finally {
            setIsPlacingOrder(false);
        }
    };

    if (authLoading) {
        console.log('Rendering loading state: authLoading is true');
        return (
            <>
                <Navigations />
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', bgcolor: '#f5f5f5' }}>
                    <CircularProgress color="primary" />
                </Box>
                <Footer />
            </>
        );
    }

    if (!user?.email) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (loading) {
        return (
            <>
                <Navigations />
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
                    <CircularProgress color="primary" />
                </Box>
                <Footer />
            </>
        );
    }

    if (loadError) {
        console.log('Rendering error state:', loadError);
        return (
            <>
                <Navigations />
                <Container sx={{ my: 5, maxWidth: 'sm', bgcolor: '#ffffff', p: 3, borderRadius: 1, boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                    <Alert severity="error">{loadError}</Alert>
                    <Button
                        variant="contained"
                        color="primary"
                        onClick={() => navigate('/explore')}
                        sx={{ mt: 2, bgcolor: '#1976d2', '&:hover': { bgcolor: '#1565c0' } }}
                    >
                        Back to Medicines
                    </Button>
                </Container>
                <Footer />
            </>
        );
    }

    return (
        <>
            <Navigations />
            <Container sx={{ my: 5, maxWidth: 'lg', bgcolor: '#ffffff', p: 3, borderRadius: 1, boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                {actionError && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {actionError}
                    </Alert>
                )}
                <Typography
                    variant="h4"
                    gutterBottom
                    sx={{
                        fontWeight: 700,
                        textAlign: 'center',
                        background: 'linear-gradient(45deg, #1976d2, #21cbf3)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                    }}
                >
                    Your Cart
                </Typography>
                {cart.length === 0 ? (
                    <Box
                        sx={{
                            p: 4,
                            borderRadius: 3,
                            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                            bgcolor: 'background.paper',
                            textAlign: 'center',
                            minHeight: '200px',
                        }}
                    >
                        <Typography variant="h6" color="text.secondary">
                            Your cart is empty.
                        </Typography>
                        <Button
                            variant="contained"
                            color="primary"
                            onClick={() => navigate('/explore')}
                            sx={{ mt: 2, px: 4, borderRadius: 2, bgcolor: '#1976d2', '&:hover': { bgcolor: '#1565c0' } }}
                        >
                            Explore Medicines
                        </Button>
                    </Box>
                ) : (
                    <Grid container spacing={4}>
                        <Grid item xs={12} md={8}>
                            <TableContainer component={Paper} sx={{ boxShadow: 3, borderRadius: 2, minHeight: '300px' }}>
                                <Table>
                                    <TableHead>
                                        <TableRow sx={{ backgroundColor: 'primary.light' }}>
                                            <TableCell>Image</TableCell>
                                            <TableCell>Medicine</TableCell>
                                            <TableCell>Price</TableCell>
                                            <TableCell>Quantity</TableCell>
                                            <TableCell>Total</TableCell>
                                            <TableCell>Actions</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {cart.map((item, index) => (
                                            <TableRow
                                                key={item.productId}
                                                sx={{ '&:hover': { backgroundColor: 'grey.100' } }}
                                            >
                                                <TableCell>
                                                    <CardMedia
                                                        component="img"
                                                        sx={{
                                                            width: 60,
                                                            height: 60,
                                                            objectFit: 'contain',
                                                            borderRadius: 1,
                                                        }}
                                                        image={item.image_url || 'https://via.placeholder.com/60?text=No+Image'}
                                                        alt={item.medicineName || 'Medicine'}
                                                    />
                                                </TableCell>
                                                <TableCell sx={{ fontWeight: 'medium' }}>
                                                    {item.medicineName || 'Unknown Medicine'}
                                                </TableCell>
                                                <TableCell>${(item.price || 0).toFixed(2)}</TableCell>
                                                <TableCell>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                        <IconButton size="small" onClick={() => handleQuantityChange(index, -1)}>
                                                            <RemoveIcon />
                                                        </IconButton>
                                                        <Typography sx={{ mx: 2 }}>{item.quantity || 1}</Typography>
                                                        <IconButton size="small" onClick={() => handleQuantityChange(index, 1)}>
                                                            <AddIcon />
                                                        </IconButton>
                                                    </Box>
                                                </TableCell>
                                                <TableCell>${((item.price || 0) * (item.quantity || 1)).toFixed(2)}</TableCell>
                                                <TableCell>
                                                    <IconButton color="error" onClick={() => handleRemoveItem(index)}>
                                                        <DeleteIcon />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Grid>
                        <Grid item xs={12} md={4}>
                            <Card sx={{ boxShadow: 3, borderRadius: 2, p: 2, minHeight: '200px' }}>
                                <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
                                    Order Summary
                                </Typography>
                                <Divider sx={{ mb: 2 }} />
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                    <Typography>Subtotal</Typography>
                                    <Typography>${calculateSubtotal().toFixed(2)}</Typography>
                                </Box>
                                {discount > 0 && (
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1, color: 'success.main' }}>
                                        <Typography>Discount ({(discount * 100).toFixed(0)}%)</Typography>
                                        <Typography>-${calculateDiscountAmount().toFixed(2)}</Typography>
                                    </Box>
                                )}
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', mt: 2 }}>
                                    <Typography>Total</Typography>
                                    <Typography>${calculateTotal()}</Typography>
                                </Box>
                                <Box sx={{ mt: 3 }}>
                                    <Typography variant="subtitle1" gutterBottom sx={{ fontWeight: 'medium' }}>
                                        Voucher Code
                                    </Typography>
                                    <Box sx={{ display: 'flex', gap: 1 }}>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            value={voucherCode}
                                            onChange={(e) => setVoucherCode(e.target.value)}
                                            error={!!voucherError}
                                            helperText={voucherError}
                                            placeholder="Enter voucher code"
                                        />
                                        <Button
                                            variant="outlined"
                                            color="primary"
                                            onClick={handleApplyVoucher}
                                            sx={{ px: 3, bgcolor: '#1976d2', color: 'white', '&:hover': { bgcolor: '#1565c0' } }}
                                        >
                                            Apply
                                        </Button>
                                    </Box>
                                </Box>
                            </Card>
                            <Card sx={{ borderRadius: 3, p: 2, mt: 3, border: '1px solid', borderColor: 'divider' }}>
                                <Typography variant="h6" gutterBottom sx={{ fontWeight: 700 }}>
                                    Shipping details
                                </Typography>
                                <Divider sx={{ mb: 2 }} />
                                <TextField
                                    fullWidth
                                    label="Phone number"
                                    type="tel"
                                    {...register('phoneNumber')}
                                    error={!!errors.phoneNumber}
                                    helperText={errors.phoneNumber?.message}
                                    InputProps={{
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <PhoneOutlined />
                                            </InputAdornment>
                                        ),
                                    }}
                                    sx={{ mb: 2 }}
                                />
                                <TextField
                                    fullWidth
                                    label="Delivery address"
                                    multiline
                                    rows={3}
                                    {...register('address')}
                                    error={!!errors.address}
                                    helperText={errors.address?.message}
                                    sx={{ mb: 2 }}
                                />
                                <Button
                                    variant="contained"
                                    color="primary"
                                    size="large"
                                    fullWidth
                                    onClick={handleSubmit(handlePlaceOrder)}
                                    disabled={cart.length === 0 || isPlacingOrder}
                                >
                                    {isPlacingOrder ? 'Placing order…' : 'Place order'}
                                </Button>
                            </Card>
                        </Grid>
                    </Grid>
                )}
            </Container>
            <Footer />
            <Chatbot />
        </>
    );
};

export default Purchase;