/**
 * ============================================================================
 *  Patient - medicine order Stripe Checkout return
 * ============================================================================
 *  Stripe returns the customer to the configured success/cancel URL. That URL
 *  now carries the order id as a query parameter, so the return page can
 *  identify the order even when the browser storage did not survive the
 *  external Stripe redirect. The remembered pending order is the FALLBACK for
 *  a checkout that was started before the query parameter existed.
 *
 *  WHAT THIS PAGE DOES
 *  -------------------
 *  - It reads the order id from the URL query parameter and falls back to the
 *    remembered pending order.
 *  - It WAITS for the Firebase authentication to initialise before it makes
 *    the authenticated order lookup, so a slow sign-in is never reported as a
 *    missing order.
 *  - It asks the BACKEND for the real order and payment status.
 *  - It shows "paid" ONLY when the backend reports it.
 *  - It never assumes a payment just because the customer came back.
 *
 *  WHAT THIS PAGE NEVER DOES
 *  --------------------------
 *  - It never marks an order as paid or cancelled on its own.
 *  - It never trusts an identifier from the URL as proof of ownership or of a
 *    payment. The backend enforces the ownership of every order request, and
 *    the Stripe webhook is the only source of a successful payment.
 *  - It never cancels the reservation on a Stripe cancellation - the
 *    reservation is released by the backend, or it simply expires.
 *
 *  It is a SEPARATE route from the appointment return, so the appointment
 *  payment flow is not affected by it.
 * ============================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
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
    const [searchParams] = useSearchParams();
    const { user, isLoading: authLoading } = useAuth();
    const isSuccess = outcome === 'success';
    // The Firebase authentication is still initialising while `isLoading` is
    // true. The lookup is deferred in that window instead of failing, so a
    // slow sign-in is never reported as a missing order.
    const authInitialising = authLoading === true;

    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    /**
     * The order id carried by the Stripe success URL.
     *
     * It is the PRIMARY source: it survives the external Stripe redirect even
     * when the browser storage did not.
     */
    const orderIdFromUrl = (searchParams.get('orderId') || '').trim();

    /**
     * Forgets the remembered pending order.
     *
     * The record is only dropped when it is no longer needed:
     *   - the URL carried the id, so the record is redundant, or
     *   - the payment reached a final state, so no further status check is
     *     expected.
     *
     * While the payment is still being processed AND the id only exists in
     * the browser, the record is kept, so a refresh can still find the order.
     *
     * @param {string} resolvedId the id the lookup actually used
     * @param {string} paymentStatus the payment status the backend reported
     */
    const settlePendingOrder = useCallback((resolvedId, paymentStatus) => {
        const redundant = Boolean(orderIdFromUrl) && orderIdFromUrl === resolvedId;
        const final = Boolean(paymentStatus) && paymentStatus !== 'pending';
        if (redundant || final) {
            forgetPendingOrder();
        }
    }, [orderIdFromUrl]);

    /**
     * Reads the REAL status of the order from the backend.
     */
    const loadStatus = useCallback(async () => {
        // The authentication is not ready yet. The lookup waits for it
        // instead of reporting a missing order.
        if (authInitialising) {
            return;
        }

        const pending = readPendingOrder();
        const storedId = (pending?.orderId || '').trim();
        // The URL wins, the remembered pending order is the fallback.
        const resolvedId = orderIdFromUrl || storedId;

        if (!resolvedId) {
            setLoading(false);
            setOrder(null);
            setError(
                'We could not identify the order of this payment. Please open your order list to see its current status.'
            );
            return;
        }

        if (!user?.email) {
            setLoading(false);
            setOrder(null);
            setError(
                'Your session has expired. Please sign in again to see the status of this payment.'
            );
            return;
        }

        setLoading(true);
        setError('');
        try {
            const result = await fetchOrderById(user.email, resolvedId);
            setOrder(result);
            settlePendingOrder(resolvedId, result?.paymentStatus);
        } catch (requestError) {
            setOrder(null);
            setError(describeOrderError(requestError));
        } finally {
            setLoading(false);
        }
    }, [authInitialising, orderIdFromUrl, settlePendingOrder, user?.email]);

    useEffect(() => {
        loadStatus();
    }, [loadStatus]);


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

    /**
     * The headline of the page.
     *
     * A return from Stripe is NOT a confirmation: the wording only claims a
     * received payment once the backend reported it.
     */
    const headline = () => {
        if (!isSuccess) return 'Checkout cancelled';
        if (loading) return 'Checking your payment…';
        if (error) return 'Payment status unavailable';
        if (order?.paymentStatus === 'paid') return 'Payment received';
        if (order?.paymentStatus === 'pending') return 'Payment is being processed';
        if (order?.paymentStatus === 'failed') return 'The payment was not completed';
        return 'Payment status unavailable';
    };


    return (
        <>
            <Navigations />
            <Box sx={{ backgroundColor: '#f5f5f5', py: 6, minHeight: '100vh' }}>
                <Container maxWidth="sm">
                    <Paper sx={{ p: { xs: 2, sm: 4 }, borderRadius: 3, boxShadow: 2 }}>
                        <Stack alignItems="center" spacing={1} sx={{ mb: 3, textAlign: 'center' }}>
                            <LocalShippingIcon color="primary" sx={{ fontSize: 48 }} />
                            <Typography variant="h5" sx={{ fontWeight: 700 }}>
                                {headline()}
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
