import React, { useState, useEffect, useRef } from 'react';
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
    FormControl,
    FormControlLabel,
    FormLabel,
    Radio,
    RadioGroup,
    Stack,
    Chip,
} from '@mui/material';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import PaymentsIcon from '@mui/icons-material/Payments';
import swal from '../../services/notification';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { orderSchema } from '../../validation/schemas';
import api from '../../services/api';
import endpoints from '../../services/endpoints';
import { useCart } from '../../Context/CartProvider';
import useAuth from '../../Hooks/useAuth';
import Navigations from '../Shared/Navigations/Navigations';
import MarketplaceFooter from '../Shared/Footer/MarketplaceFooter';
import Chatbot from '../Home/Banner/Chatbot';
import { changeCartQuantity } from '../../services/cart';
import {
    clearOrderAttempt,
    describeOrderError,
    fetchCartAvailability,
    isAmbiguousOrderError,
    orderFulfillmentLabel,
    orderFulfillmentTone,
    orderPaymentLabel,
    orderPaymentTone,
    placeOrder,
    rememberPendingOrder,
    resolveOrderIdempotencyKey,
} from '../../services/orderService';

const Purchase = () => {
    const { user, isLoading: authLoading, authError } = useAuth();
    const { items: cart, refreshCart, updateItems } = useCart();
    const navigate = useNavigate();
    const location = useLocation();
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [actionError, setActionError] = useState('');
    /**
     * True when the outcome of the last attempt is UNKNOWN (a timeout or a
     * dropped connection). The cart is then left untouched and the customer
     * is offered a safe retry that reuses the same request.
     */
    const [submitUncertain, setSubmitUncertain] = useState(false);
    /** The payment method the customer selected for this order. */
    const [paymentMethod, setPaymentMethod] = useState('cod');
    /** The order the backend created, shown after a cash-on-delivery order. */
    const [placedOrder, setPlacedOrder] = useState(null);
    /** The verified stock of the cart lines, keyed by product id. */
    const [availability, setAvailability] = useState({});
    /**
     * The guard against a duplicate submission. The ref is checked BEFORE
     * React re-renders the disabled button, so a double click can never
     * start a second request.
     */
    const submittingRef = useRef(false);
    const [isPlacingOrder, setIsPlacingOrder] = useState(false);

    const {
        register,
        handleSubmit,
        setValue,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(orderSchema),
        mode: 'onBlur',
        defaultValues: { name: '', email: '', phoneNumber: '', address: '' },
    });

    const [voucherCode, setVoucherCode] = useState('');
    const [discount, setDiscount] = useState(0);
    const [voucherError, setVoucherError] = useState('');

    // The delivery name and the email address belong to the account, so they
    // are filled in as soon as the backend profile is known. The email is
    // never editable: the backend always uses the authenticated account.
    useEffect(() => {
        if (user?.displayName) {
            setValue('name', user.displayName);
        }
    }, [user?.displayName, setValue]);

    useEffect(() => {
        if (user?.email) {
            setValue('email', user.email);
        }
    }, [user?.email, setValue]);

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

    // The stock of the cart lines is read from the catalogue. It is only
    // shown when the backend actually reports it - an unknown quantity stays
    // unknown and is never presented as zero or as "available".
    useEffect(() => {
        let active = true;
        if (!cart.length) {
            setAvailability({});
            return undefined;
        }
        fetchCartAvailability(cart)
            .then((result) => {
                if (active) setAvailability(result);
            })
            .catch(() => {
                if (active) setAvailability({});
            });
        return () => {
            active = false;
        };
    }, [cart]);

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

    /**
     * Places the order through the backend.
     *
     * The request carries ONLY the delivery details, the payment method and
     * the idempotency key. The prices, the totals and the medicines are
     * resolved by the backend from the authenticated customer's cart, so the
     * browser never decides what an order costs.
     */
    const handlePlaceOrder = async (values) => {
        // The ref guards the request itself, so a double click cannot start a
        // second one even before React re-renders the disabled button.
        if (submittingRef.current) return;
        if (cart.length === 0) {
            setActionError('Your cart is empty.');
            return;
        }

        submittingRef.current = true;
        setIsPlacingOrder(true);
        setActionError('');
        setSubmitUncertain(false);

        try {
            const delivery = {
                name: values.name,
                phoneNumber: values.phoneNumber,
                address: values.address,
            };

            // The SAME key is reused for a retry of the SAME logical order
            // (the same cart, the same delivery details and the same payment
            // method), so the backend returns the original order instead of
            // creating a second one.
            const idempotencyKey = resolveOrderIdempotencyKey({
                cart,
                delivery,
                paymentMethod,
            });

            const result = await placeOrder({
                email: user.email,
                ...delivery,
                paymentMethod,
                idempotencyKey,
            });

            // The attempt succeeded, so the next order starts from scratch.
            clearOrderAttempt();

            if (paymentMethod === 'stripe') {
                if (!result.checkoutUrl) {
                    throw new Error('The payment session could not be created.');
                }

                // The order of this checkout is remembered so the return page
                // can ask the backend for its REAL status.
                rememberPendingOrder({
                    orderId: result.orderId,
                    stripeSessionId: result.stripeSessionId,
                });

                // The Checkout URL is used exactly as the backend returned it.
                // It is never constructed here.
                window.location.assign(result.checkoutUrl);
                return;
            }

            // A cash-on-delivery order is created immediately, but its
            // payment is NOT collected yet: the backend keeps it pending until
            // an administrator records the cash collection.
            setPlacedOrder(result);
            setVoucherCode('');
            setDiscount(0);

            // The backend removes exactly the purchased cart lines, so the
            // cart is re-read instead of being cleared blindly. Any line the
            // customer did not buy survives.
            await refreshCart();

            await swal.fire({
                title: 'Order placed',
                text: `Order ${result.orderId} was placed. Payment is pending until the cash is collected on delivery.`,
                icon: 'success',
                timer: 4000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                background: '#f0fff4',
                iconColor: '#2e7d32',
            });
        } catch (err) {
            console.error('Error placing order:', {
                message: err.message,
                status: err.response?.status,
                data: err.response?.data,
            });
            const uncertain = isAmbiguousOrderError(err);
            setSubmitUncertain(uncertain);
            setActionError(describeOrderError(err, 'Failed to place order'));

            // The cart is NEVER cleared after a failed request: the order may
            // well exist even though the answer never arrived.
            if (uncertain) {
                await refreshCart();
            }
        } finally {
            submittingRef.current = false;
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
                <MarketplaceFooter />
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
                <MarketplaceFooter />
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
                <MarketplaceFooter />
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
                {submitUncertain && (
                    <Alert severity="warning" sx={{ mb: 2 }}>
                        We could not confirm whether your order was placed, so your cart was left
                        untouched. Check your order history, or press Place order again - the very
                        same request is reused, so you cannot end up with two orders.
                    </Alert>
                )}
                {placedOrder && (
                    <Card sx={{ mb: 2, p: 3, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                        <Stack spacing={1.5}>
                            <Typography variant="h6" sx={{ fontWeight: 700 }}>
                                Order {placedOrder.orderId} was placed
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                Pay the amount of ${placedOrder.total ?? '0.00'} when your medicines are
                                delivered. The payment is NOT collected yet.
                            </Typography>
                            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                                <Chip
                                    label={orderPaymentLabel(placedOrder.paymentStatus)}
                                    color={orderPaymentTone(placedOrder.paymentStatus)}
                                    size="small"
                                />
                                <Chip
                                    label={orderFulfillmentLabel(placedOrder.fulfillmentStatus)}
                                    color={orderFulfillmentTone(placedOrder.fulfillmentStatus)}
                                    size="small"
                                    variant="outlined"
                                />
                            </Stack>
                            <Box>
                                <Button
                                    variant="outlined"
                                    onClick={() => navigate('/dashboard/myorders')}
                                >
                                    View my orders
                                </Button>
                            </Box>
                        </Stack>
                    </Card>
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
                                            <TableCell>Stock</TableCell>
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
                                                    {(() => {
                                                        // The stock is only reported when the
                                                        // catalogue actually provided it. An
                                                        // unknown quantity stays "Unknown stock" -
                                                        // it is never shown as zero and it never
                                                        // claims that the medicine is available.
                                                        const stock = availability[item.productId];
                                                        if (!stock) {
                                                            return (
                                                                <Typography variant="body2" color="text.secondary">
                                                                    —
                                                                </Typography>
                                                            );
                                                        }
                                                        if (stock.missing) {
                                                            return (
                                                                <Chip label="No longer available" color="error" size="small" />
                                                            );
                                                        }
                                                        if (stock.hasUnknownStock) {
                                                            return (
                                                                <Chip label={stock.unknownLabel} variant="outlined" size="small" />
                                                            );
                                                        }
                                                        return (
                                                            <Chip
                                                                label={`${stock.available} available`}
                                                                color={stock.available > 0 ? 'success' : 'warning'}
                                                                size="small"
                                                            />
                                                        );
                                                    })()}
                                                </TableCell>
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
                                    <Typography>Estimated total</Typography>
                                    <Typography>${calculateTotal()}</Typography>
                                </Box>
                                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                                    The final amount is calculated by MediMart from the current
                                    catalogue prices when the order is placed.
                                </Typography>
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
                                    label="Full name"
                                    size="small"
                                    {...register('name')}
                                    error={!!errors.name}
                                    helperText={errors.name?.message}
                                    sx={{ mb: 2 }}
                                />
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
                                <FormControl component="fieldset" sx={{ mb: 2 }}>
                                    <FormLabel component="legend" sx={{ fontWeight: 600 }}>
                                        Payment method
                                    </FormLabel>
                                    <RadioGroup
                                        value={paymentMethod}
                                        onChange={(event) => setPaymentMethod(event.target.value)}
                                    >
                                        <FormControlLabel
                                            value="cod"
                                            control={<Radio />}
                                            label="Cash on delivery"
                                        />
                                        <FormControlLabel
                                            value="stripe"
                                            control={<Radio />}
                                            label="Pay online with card (Stripe)"
                                        />
                                    </RadioGroup>
                                    <Typography variant="caption" color="text.secondary">
                                        {paymentMethod === 'stripe'
                                            ? 'You will be redirected to the secure Stripe checkout to pay with your card.'
                                            : 'Pay the pharmacist when your medicines are delivered. The payment stays pending until it is collected.'}
                                    </Typography>
                                </FormControl>
                                <Button
                                    variant="contained"
                                    color="primary"
                                    size="large"
                                    fullWidth
                                    startIcon={paymentMethod === 'stripe' ? <PaymentsIcon /> : <LocalShippingIcon />}
                                    onClick={handleSubmit(handlePlaceOrder)}
                                    disabled={cart.length === 0 || isPlacingOrder}
                                >
                                    {isPlacingOrder
                                        ? 'Placing order…'
                                        : paymentMethod === 'stripe'
                                            ? 'Place order and pay securely'
                                            : 'Place order'}
                                </Button>
                            </Card>
                        </Grid>
                    </Grid>
                )}
            </Container>
            <MarketplaceFooter />
            <Chatbot />
        </>
    );
};

export default Purchase;