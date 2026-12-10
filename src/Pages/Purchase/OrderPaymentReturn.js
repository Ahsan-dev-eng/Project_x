/**
 * ============================================================================
 *  Patient - medicine order Stripe Checkout return
 * ============================================================================
 *  Stripe returns the customer to a FIXED success/cancel URL that is
 *  configured on the server, so the return URL carries no order id of its
 *  own. The order of the return is therefore remembered in the browser for
 *  the moment between the redirect and the return.
 *
 *  WHAT THIS PAGE DOES
 *  -------------------
 *  - It reads the order id from the browser (NEVER from the URL).
 *  - It asks the BACKEND for the real order and payment status.
 *  - It shows "paid" ONLY when the backend reports it.
 *  - It never assumes a payment just because the customer came back.
 *
 *  WHAT THIS PAGE NEVER DOES
 *  --------------------------
 *  - It never marks an order as paid or cancelled on its own.
 *  - It never trusts an identifier from the URL as proof of ownership. The
 *    backend enforces the ownership of every order request.
 *  - It never cancels the reservation on a Stripe cancellation - the
 *    reservation is released by the backend, or it simply expires.
 *
 *  It is a SEPARATE route from the appointment return, so the appointment
 *  payment flow is not affected by it.
 * ============================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    Container,
    Divider,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import Navigations from '../Shared/Navigations/Navigations';
import ErrorState from '../../components/healthRecords/ErrorState';
import LoadingState from '../../components/healthRecords/LoadingState';
import AvailabilityPill from '../../components/ui/AvailabilityPill';
import {
    describeOrderError,
    fetchOrderById,
    forgetPendingOrder,
    orderFulfillmentLabel,
    orderFulfillmentTone,
    orderPaymentLabel,
    orderPaymentTone,
    readPendingOrder,
} from '../../services/orderService';
import useAuth from '../../Hooks/useAuth';

/**
 * The patient returns from Stripe.
 *
 * @param {{outcome: 'success' | 'cancel'}} props the outcome of the checkout
 */
const OrderPaymentReturn = ({ outcome }) => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const isSuccess = outcome === 'success';

    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    /**
     * Reads the REAL status of the order from the backend.
     */
    const loadStatus = useCallback(async () => {
        const pending = readPendingOrder();
        if (!pending?.orderId || !user?.email) {
            setLoading(false);
            setError(
                'We could not identify the order of this payment. Please open your order list to see its current status.'
            );
            return;
        }

        setLoading(true);
        setError('');
        try {
            const result = await fetchOrderById(user.email, pending.orderId);
            setOrder(result);
        } catch (requestError) {
            setOrder(null);
            setError(describeOrderError(requestError));
        } finally {
            setLoading(false);
        }
    }, [user?.email]);

    useEffect(() => {
        loadStatus();
    }, [loadStatus]);

    // The pending record has served its purpose once the status was read.
    useEffect(() => {
        forgetPendingOrder();
    }, []);


    /**
     * The message of the successful return.
     *
     * The wording depends ONLY on what the backend reported. A payment that
     * is still pending is shown as pending, never as paid.
     */
    const successMessage = () => {
        if (!order) return null;

        if (order.paymentStatus === 'paid') {
            return {
                severity: 'success',
                icon: <CheckCircleOutlineIcon color="success" />,
                title: 'Your payment was received',
                text: 'The payment was confirmed by our payment provider. The order is now being prepared for delivery.',
            };
        }
        if (order.paymentStatus === 'pending') {
            return {
                severity: 'info',
                icon: <HourglassEmptyIcon color="info" />,
                title: 'Your payment is still being processed',
                text: 'The payment provider has not confirmed the payment yet. Your order is reserved - refresh the status in a moment to see the final result.',
            };
        }
        if (order.paymentStatus === 'failed') {
            return {
                severity: 'error',
                icon: <CreditCardIcon color="error" />,
                title: 'The payment could not be completed',
                text: 'The payment was not completed, so this order was not confirmed. You can place the order again from your cart.',
            };
        }
        if (order.paymentStatus === 'refunded') {
            return {
                severity: 'warning',
                icon: <CreditCardIcon color="warning" />,
                title: 'This order was refunded',
                text: 'The payment of this order was refunded.',
            };
        }
        if (order.paymentStatus === 'refund_pending') {
            return {
                severity: 'warning',
                icon: <HourglassEmptyIcon color="warning" />,
                title: 'A refund is being processed',
                text: 'This order is being refunded. Please check your order list for the final result.',
            };
        }
        return {
            severity: 'info',
            icon: <HourglassEmptyIcon color="info" />,
            title: 'Your order is recorded',
            text: 'The payment status is still being confirmed. Refresh the status in a moment to see the final result.',
        };
    };

    const message = isSuccess ? successMessage() : null;


    return (
        <>
            <Navigations />
            <Box sx={{ backgroundColor: '#f5f5f5', py: 6, minHeight: '100vh' }}>
                <Container maxWidth="sm">
                    <Paper sx={{ p: { xs: 2, sm: 4 }, borderRadius: 3, boxShadow: 2 }}>
                        <Stack alignItems="center" spacing={1} sx={{ mb: 3, textAlign: 'center' }}>
                            <LocalShippingIcon color="primary" sx={{ fontSize: 48 }} />
                            <Typography variant="h5" sx={{ fontWeight: 700 }}>
                                {isSuccess ? 'Payment received' : 'Checkout cancelled'}
                            </Typography>
                        </Stack>

                        {loading ? (
                            <LoadingState label="Checking your order status…" minHeight={180} />
                        ) : error ? (
                            <>
                                <ErrorState message={error} onRetry={loadStatus} retryLabel="Check again" />
                                <Stack spacing={1.5} sx={{ mt: 3 }}>
                                    <Button
                                        variant="contained"
                                        component={RouterLink}
                                        to="/dashboard/myorders"
                                        fullWidth
                                    >
                                        Go to my orders
                                    </Button>
                                    <Button variant="outlined" onClick={() => navigate('/purchase')} fullWidth>
                                        Back to my cart
                                    </Button>
                                </Stack>
                            </>
                        ) : (
                            <>
                                {isSuccess && message && (
                                    <Alert severity={message.severity} icon={message.icon} sx={{ mb: 3 }}>
                                        <AlertTitle sx={{ fontWeight: 700 }}>{message.title}</AlertTitle>
                                        {message.text}
                                    </Alert>
                                )}

                                {!isSuccess && (
                                    <Alert severity="warning" sx={{ mb: 3 }}>
                                        <AlertTitle sx={{ fontWeight: 700 }}>
                                            The Stripe checkout was cancelled
                                        </AlertTitle>
                                        You were not charged. The order is still waiting for its
                                        payment, so it can be paid for again while the payment
                                        window is open.
                                    </Alert>
                                )}


                                {order && (
                                    <>
                                        <Divider sx={{ my: 2 }} />
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                                            Your order
                                        </Typography>
                                        <Typography variant="body2" sx={{ mb: 0.5 }}>
                                            <strong>Order ID:</strong> {order._id}
                                        </Typography>
                                        <Typography variant="body2" sx={{ mb: 0.5 }}>
                                            <strong>Total:</strong>{' '}
                                            ${order.total ?? (order.totalPrice ?? 0).toFixed(2)}
                                        </Typography>
                                        <Typography variant="body2" sx={{ mb: 1.5 }}>
                                            <strong>Payment method:</strong>{' '}
                                            {order.paymentMethod === 'stripe' ? 'Card (Stripe)' : 'Cash on delivery'}
                                        </Typography>

                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            sx={{ mb: 2, flexWrap: 'wrap', gap: 1 }}
                                        >
                                            <AvailabilityPill
                                                label={orderPaymentLabel(order.paymentStatus)}
                                                tone={orderPaymentTone(order.paymentStatus)}
                                            />
                                            <AvailabilityPill
                                                label={orderFulfillmentLabel(order.fulfillmentStatus)}
                                                tone={orderFulfillmentTone(order.fulfillmentStatus)}
                                            />
                                        </Stack>
                                    </>
                                )}

                                <Stack spacing={1.5}>
                                    <Button
                                        variant="contained"
                                        component={RouterLink}
                                        to="/dashboard/myorders"
                                        fullWidth
                                    >
                                        Go to my orders
                                    </Button>
                                    <Button variant="outlined" onClick={loadStatus} disabled={loading} fullWidth>
                                        Refresh status
                                    </Button>
                                    <Button variant="text" onClick={() => navigate('/purchase')} fullWidth>
                                        Back to my cart
                                    </Button>
                                </Stack>
                            </>
                        )}
                    </Paper>
                </Container>
            </Box>
        </>
    );
};

export default OrderPaymentReturn;
