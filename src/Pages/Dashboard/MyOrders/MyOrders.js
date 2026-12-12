/**
 * ============================================================================
 *  Patient - My medicine orders
 * ============================================================================
 *  The page reads `GET /orders/:email`, which the backend answers for the
 *  OWNING patient only, so the history of another patient is never
 *  readable.
 *
 *  TWO STATES, TWO LABELS
 *  ----------------------
 *  The backend keeps the FULFILLMENT of an order (`pending`, `confirmed`,
 *  `shipped`, `delivered`, `cancelled`) and its PAYMENT (`pending`, `paid`,
 *  `failed`, `refunded`, `refund_pending`) apart. The page therefore shows
 *  them as two separate chips - a paid order is NOT a shipped order, and a
 *  pending cash-on-delivery order is NOT a cancelled order.
 *
 *  A LEGACY order predates the canonical lifecycle, so it keeps the single
 *  legacy status chip it always had.
 * ============================================================================
 */
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Navigate, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../../../Hooks/useAuth';
import {
    Container,
    Typography,
    Button,
    CircularProgress,
    Alert,
    Box,
    GridLegacy as Grid,
    Card,
    CardContent,
    Chip,
    Stack,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import CreditCard from '@mui/icons-material/CreditCard';
import VisibilityIcon from '@mui/icons-material/Visibility';
import Footer from '../../Shared/Footer/Footer';
import swal from '../../../services/notification';
import { payForOrder } from '../../../services/payments';
import AvailabilityPill from '../../../components/ui/AvailabilityPill';
import {
    canCancelOrder,
    cancelOrder,
    describeOrderError,
    fetchOrderDetails,
    fetchOrdersByEmail,
    isCanonicalOrder,
    orderFulfillmentLabel,
    orderFulfillmentTone,
    orderPaymentLabel,
    orderPaymentTone,
} from '../../../services/orderService';
import OrderDetailsDialog from '../../../components/orders/OrderDetailsDialog';

const MyOrders = () => {
    const { user, isLoading: authLoading } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [ordersInfo, setOrdersInfo] = useState([]);
    const [loading, setLoading] = useState(true);
    const [cancelLoading, setCancelLoading] = useState(null); // Track loading for specific order cancellation
    const cancelInFlightRef = useRef(false);
    const [error, setError] = useState('');
    const [detailOpen, setDetailOpen] = useState(false);
    const [detailOrder, setDetailOrder] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState('');

    const fetchOrders = useCallback(async () => {
        if (!user?.email) {
            setError('User not authenticated. Please log in.');
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const orders = await fetchOrdersByEmail(user.email);
            setOrdersInfo(orders);
            setError('');
        } catch (err) {
            console.error('Error fetching orders:', err);
            setError(
                err.response?.status === 404
                    ? 'No orders found for this user'
                    : describeOrderError(err, 'Failed to load orders')
            );
            setOrdersInfo([]);
        } finally {
            setLoading(false);
        }
    }, [user?.email]);

    useEffect(() => {
        if (!authLoading && user?.email) {
            fetchOrders();
        }
    }, [authLoading, user?.email, fetchOrders]);

    const handleCancelNow = useCallback(
        async (id, order) => {
            if (cancelInFlightRef.current) return;
            if (!canCancelOrder(order)) {
                await swal.fire({
                    title: 'This order cannot be cancelled',
                    text: 'Paid, dispatched, delivered and already-cancelled orders are not eligible.',
                    icon: 'error',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                });
                return;
            }

            const canonical = isCanonicalOrder(order);
            const result = await swal.fire({
                title: canonical ? 'Cancel this order?' : 'Delete this legacy order?',
                text: canonical
                    ? 'The backend will cancel this order and release its reserved stock. This cannot be undone.'
                    : 'This legacy order will be permanently deleted.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: canonical ? 'Yes, cancel it' : 'Yes, delete it',
            });

            if (!result?.isConfirmed) return;
            cancelInFlightRef.current = true;
            setCancelLoading(id);
            try {
                await cancelOrder(id);
                await swal.fire({
                    title: canonical ? 'Order cancelled' : 'Order deleted',
                    text: canonical
                        ? 'The backend cancelled the order and released its reserved stock.'
                        : 'The legacy order was deleted.',
                    icon: 'success',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                });
                // Always refresh from the backend. A canonical order stays in
                // history with a cancelled fulfillment state; a legacy order
                // is removed by the backend.
                await fetchOrders();
            } catch (err) {
                console.error('Error cancelling order:', err);
                await swal.fire({
                    title: 'Order not changed',
                    text: err.response?.status === 404
                        ? 'Order not found'
                        : describeOrderError(err, 'Failed to cancel the order'),
                    icon: 'error',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                });
            } finally {
                cancelInFlightRef.current = false;
                setCancelLoading(null);
            }
        },
        [fetchOrders]
    );

    const loadOrderDetail = useCallback(async (order) => {
        setDetailOpen(true);
        setDetailLoading(true);
        setDetailError('');
        try {
            const result = await fetchOrderDetails(order._id, order);
            setDetailOrder(result);
            return result;
        } catch (err) {
            setDetailError(describeOrderError(err, 'Failed to load the order details.'));
            return null;
        } finally {
            setDetailLoading(false);
        }
    }, []);

    const handleMakePayment = useCallback(
        async (orderId) => {
            const order = ordersInfo.find((item) => item._id === orderId);
            if (!order) {
                await swal.fire({
                    title: 'Error!',
                    text: 'Order not found. Please refresh and try again.',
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

            const result = await swal.fire({
                title: 'Proceed to Payment?',
                text: `Pay $${Number(order.total_price).toFixed(2)} for order ${orderId}?`,
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#3085d6',
                cancelButtonColor: '#d33',
                confirmButtonText: 'Yes, pay!',
                background: '#f0fff4',
                iconColor: '#1976d2',
            });

            if (!result.isConfirmed) return;

            try {
                await payForOrder(order, user.email);
                setOrdersInfo((currentOrders) => currentOrders.map((item) => (
                    item._id === orderId ? { ...item, status: 'Paid' } : item
                )));
                await swal.fire({
                    title: 'Payment Successful!',
                    text: `Payment for order ${orderId} was processed successfully.`,
                    icon: 'success',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    background: '#f0fff4',
                    iconColor: '#2e7d32',
                });
            } catch (err) {
                console.error('Error paying for order:', err);
                await swal.fire({
                    title: 'Payment Failed',
                    text: err.response?.data?.error || err.message || 'Failed to process payment.',
                    icon: 'error',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    background: '#f0fff4',
                    iconColor: '#d33',
                });
            }
        },
        [ordersInfo, user.email]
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

    if (!user?.email) {
        return <Navigate to="/login" state={{ from: location }} replace />;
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
                    action={(
                        <Button color="inherit" size="small" onClick={fetchOrders}>
                            Try again
                        </Button>
                    )}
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
                        onClick={() => navigate('/dashboard/makepayment')}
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
                            onClick={() => navigate('/dashboard/makepayment')}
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
                                            {isCanonicalOrder(order) ? (
                                                <>
                                                    <Stack
                                                        direction="row"
                                                        spacing={1}
                                                        sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
                                                    >
                                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                            Payment:
                                                        </Typography>
                                                        <AvailabilityPill
                                                            label={orderPaymentLabel(order.paymentStatus)}
                                                            tone={orderPaymentTone(order.paymentStatus)}
                                                        />
                                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                            Fulfillment:
                                                        </Typography>
                                                        <AvailabilityPill
                                                            label={orderFulfillmentLabel(order.fulfillmentStatus)}
                                                            tone={orderFulfillmentTone(order.fulfillmentStatus)}
                                                        />
                                                    </Stack>
                                                    {order.paymentMethod === 'cod'
                                                    && order.paymentStatus === 'pending' && (
                                                        <Typography variant="caption" color="text.secondary" display="block">
                                                            Pay when your medicines are delivered. The payment is
                                                            recorded once the cash is collected.
                                                        </Typography>
                                                    )}
                                                </>
                                            ) : (
                                                <>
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
                                                </>
                                            )}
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
                                            Total Price: ${(
                                                order.total
                                                ?? (order.totalPrice != null ? order.totalPrice.toFixed(2) : '0.00')
                                            )}
                                        </Typography>
                                        <Box sx={{ mt: 2, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                                            <Button
                                                onClick={() => handleCancelNow(order._id, order)}
                                                variant="contained"
                                                color="error"
                                                size="small"
                                                disabled={
                                                    cancelLoading === order._id
                                                    || !canCancelOrder(order)
                                                }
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
                                                onClick={() => loadOrderDetail(order)}
                                                variant="outlined"
                                                color="primary"
                                                size="small"
                                                startIcon={<VisibilityIcon />}
                                                aria-label={`View details for order ${order._id}`}
                                            >
                                                View details
                                            </Button>
                                            {!isCanonicalOrder(order) && (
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
                                            )}
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Container>
            <OrderDetailsDialog
                open={detailOpen}
                order={detailOrder}
                loading={detailLoading}
                error={detailError}
                onClose={() => setDetailOpen(false)}
                onRetry={() => loadOrderDetail(detailOrder)}
            />
            <Footer />
        </>
    );
};

export default MyOrders;