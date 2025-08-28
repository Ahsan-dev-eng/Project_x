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
    CardContent,
    Grid,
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
import axios from 'axios';
import Swal from 'sweetalert2';
import useAuth from '../../Hooks/useAuth';
import Navigations from '../Shared/Navigations/Navigations';
import Footer from '../Shared/Footer/Footer';
import Chatbot from '../Home/Banner/Chatbot';

const Purchase = () => {
    const { user, token, isLoading: authLoading, authError } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [cart, setCart] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [formData, setFormData] = useState({
        phoneNumber: '',
        address: '',
    });
    const [formErrors, setFormErrors] = useState({
        phoneNumber: '',
        address: '',
    });
    const [voucherCode, setVoucherCode] = useState('');
    const [discount, setDiscount] = useState(0);
    const [voucherError, setVoucherError] = useState('');

    useEffect(() => {
        const loadCart = async () => {
            console.log('loadCart called, user:', user.email, 'token:', !!token, 'authLoading:', authLoading);
            if (authLoading) {
                console.log('Auth still loading, waiting...');
                return;
            }
            if (!user?.email || !token) {
                console.log('No user email or token, setting error');
                setCart([]);
                setError(authError || 'You must be logged in to view this page.');
                setLoading(false);
                return;
            }
            try {
                const response = await axios.get('http://localhost:3001/cart', {
                    headers: { Authorization: `Bearer ${token}` },
                });
                console.log(`Loaded cart for ${user.email}:`, response.data);
                setCart(response.data);
                setLoading(false);
            } catch (err) {
                console.error('Error fetching cart:', err.response?.data?.error || err.message);
                setError(err.response?.data?.error || 'Failed to load cart');
                setLoading(false);
            }
        };
        loadCart();
    }, [user?.email, token, authLoading, authError]);

    const updateCart = async (updatedCart) => {
        if (!user?.email || !token) {
            console.log('No user email or token, cannot update cart');
            return;
        }
        try {
            // Validate cart items
            const validCart = updatedCart.filter(item => 
                item.productId && item.medicineName && item.price > 0 && item.quantity >= 1
            );
            await axios.put('http://localhost:3001/cart', {
                items: validCart.map(item => ({
                    productId: item.productId,
                    medicineName: item.medicineName,
                    price: item.price,
                    image_url: item.image_url,
                    quantity: item.quantity,
                }))
            }, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setCart(validCart);
            window.dispatchEvent(new Event('cartUpdated'));
            console.log('Cart updated:', validCart);
        } catch (err) {
            console.error('Error updating cart:', err.response?.data?.error || err.message);
            setError(err.response?.data?.error || 'Failed to update cart');
        }
    };

    const handleQuantityChange = (index, delta) => {
        const updatedCart = [...cart];
        updatedCart[index].quantity = Math.max(1, updatedCart[index].quantity + delta);
        updateCart(updatedCart);
    };

    const handleRemoveItem = (index) => {
        const updatedCart = cart.filter((_, i) => i !== index);
        updateCart(updatedCart);
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
        setFormErrors({ ...formErrors, [name]: '' });
    };

    const validateForm = () => {
        let valid = true;
        const errors = { phoneNumber: '', address: '' };
        if (!formData.phoneNumber || !/^\+?\d{10,15}$/.test(formData.phoneNumber.replace(/[\s-()]/g, ''))) {
            errors.phoneNumber = 'Please enter a valid phone number (10-15 digits)';
            valid = false;
        }
        if (!formData.address || formData.address.trim().length < 3) {
            errors.address = 'Please enter a valid address (minimum 3 characters)';
            valid = false;
        }
        setFormErrors(errors);
        return valid;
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
            const response = await axios.post(
                'http://localhost:3001/vouchers/apply',
                { code: voucherCode },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setDiscount(response.data.discount || 0);
            setVoucherError('');
            await Swal.fire({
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

    const handlePlaceOrder = async () => {
        if (cart.length === 0) {
            setError('Your cart is empty.');
            return;
        }
        if (!validateForm()) {
            console.log('Form validation failed:', formErrors);
            return;
        }

        try {
            const items = cart.map(item => ({
                productId: item.productId,
                medicineName: item.medicineName, // Fixed to match cart schema
                quantity: item.quantity,
                price: item.price,
            }));
            const total_price = calculateTotal();
            console.log('Placing order with items:', items, 'total:', total_price, 'email:', user.email);
            const response = await axios.post(
                'http://localhost:3001/orders',
                {
                    email: user.email,
                    name: user.displayName || 'Anonymous',
                    phoneNumber: formData.phoneNumber,
                    address: formData.address,
                    items,
                    total_price: parseFloat(total_price),
                    status: 'Pending',
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            await axios.delete('http://localhost:3001/cart', {
                headers: { Authorization: `Bearer ${token}` },
            });
            setCart([]);
            setVoucherCode('');
            setDiscount(0);
            window.dispatchEvent(new Event('cartUpdated'));
            await Swal.fire({
                title: 'Order Placed!',
                text: `Your order (ID: ${response.data.orderId}) has been placed successfully.`,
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
            setError(err.response?.data?.error || 'Failed to place order');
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

    if (!user?.email || !token) {
        console.log('Redirecting to /login from /purchase, user:', user.email, 'token:', !!token);
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (error) {
        console.log('Rendering error state:', error);
        return (
            <>
                <Navigations />
                <Container sx={{ my: 5, maxWidth: 'sm', bgcolor: '#ffffff', p: 3, borderRadius: 1, boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                    <Alert severity="error">{error}</Alert>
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
                            <Card sx={{ boxShadow: 3, borderRadius: 2, p: 2, mt: 3, minHeight: '300px' }}>
                                <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
                                    Shipping Details
                                </Typography>
                                <Divider sx={{ mb: 2 }} />
                                <TextField
                                    fullWidth
                                    label="Phone Number"
                                    name="phoneNumber"
                                    value={formData.phoneNumber}
                                    onChange={handleInputChange}
                                    error={!!formErrors.phoneNumber}
                                    helperText={formErrors.phoneNumber}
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
                                    label="Address"
                                    name="address"
                                    value={formData.address}
                                    onChange={handleInputChange}
                                    error={!!formErrors.address}
                                    helperText={formErrors.address}
                                    multiline
                                    rows={3}
                                    sx={{ mb: 2 }}
                                />
                                <Button
                                    variant="contained"
                                    color="primary"
                                    onClick={handlePlaceOrder}
                                    sx={{
                                        mt: 2,
                                        px: 4,
                                        borderRadius: 2,
                                        bgcolor: '#1976d2',
                                        '&:hover': {
                                            bgcolor: '#1565c0',
                                            transform: 'scale(1.05)',
                                            boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                                        },
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                    }}
                                    disabled={cart.length === 0}
                                >
                                    Place Order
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