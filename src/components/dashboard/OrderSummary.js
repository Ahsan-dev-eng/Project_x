/**
 * ============================================================================
 *  Patient dashboard - the medicine order summary
 * ============================================================================
 *  The summary reads `GET /orders/:email` through the EXISTING order service
 *  (`fetchOrdersByEmail`), so the dashboard never talks to Axios directly and
 *  never creates a second implementation of the order history.
 *
 *  The service resolves to the NORMALISED order array, so every field this
 *  component reads is the one the service guarantees:
 *    `_id`, `items`, `status`, `totalPrice`, `orderDate`, `paymentMethod`,
 *    `paymentStatus`, `fulfillmentStatus`, `currency`, `total`.
 *
 *  MEDICINE ORDERS ARE CASH ON DELIVERY
 *  ------------------------------------
 *  This component is READ ONLY. It reports the payment and fulfillment state
 *  the backend already owns and it never offers a payment action, so no
 *  online checkout for a medicine order can be introduced here.
 * ============================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import dayjs from 'dayjs';
import useAuth from '../../Hooks/useAuth';
import AvailabilityPill from '../ui/AvailabilityPill';
import RecordsPanel from '../healthRecords/RecordsPanel';
import ErrorState from '../healthRecords/ErrorState';
import LoadingState from '../healthRecords/LoadingState';
import EmptyState from '../healthRecords/EmptyState';
import {
    describeOrderError,
    fetchOrdersByEmail,
    isCanonicalOrder,
    orderFulfillmentLabel,
    orderFulfillmentTone,
    orderPaymentLabel,
    orderPaymentTone,
} from '../../services/orderService';

/** How many of the most recent orders the summary lists. */
export const RECENT_ORDER_LIMIT = 3;

/**
 * The instant of an order, or `-Infinity` when the order carries no usable
 * date. An order without a date is never presented as the newest one.
 */
const orderTimestamp = (order) => {
    const raw = order?.orderDate;
    if (!raw) return Number.NEGATIVE_INFINITY;
    const parsed = new Date(raw).getTime();
    return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
};

/**
 * The most recent orders first.
 *
 * The newest order comes first, and an order without a usable date is placed
 * at the end instead of being reported as the newest one.
 */
export const sortOrdersByDateDescending = (orders = []) =>
    [...orders].sort((a, b) => {
        const left = orderTimestamp(a);
        const right = orderTimestamp(b);
        if (left === right) return 0;
        if (left === Number.NEGATIVE_INFINITY) return 1;
        if (right === Number.NEGATIVE_INFINITY) return -1;
        return right - left;
    });

/** The readable order date, or a safe placeholder for a missing date. */
const formatOrderDate = (value) => {
    if (!value) return 'Date not recorded';
    const parsed = dayjs(value);
    return parsed.isValid() ? parsed.format('D MMM YYYY') : 'Date not recorded';
};

/** The total of an order, in the same wording the order history uses. */
const orderAmountLabel = (order) => {
    if (typeof order?.total === 'string' && order.total) return `$${order.total}`;
    if (typeof order?.totalPrice === 'number') return `$${order.totalPrice.toFixed(2)}`;
    return 'Amount not recorded';
};

/** The medicines of an order, or a safe placeholder for an empty list. */
const orderItemsLabel = (order) => {
    const names = (order?.items || [])
        .map((item) => item?.medicineName)
        .filter(Boolean);
    return names.length ? names.join(', ') : 'No items recorded';
};

/**
 * The medicine order summary of the patient dashboard.
 *
 * It owns its own loading, error and retry state, so a failing order request
 * never hides the appointment or the health record summary.
 */
const OrderSummary = () => {
    const { user, profile } = useAuth();
    const navigate = useNavigate();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    /**
     * The email the backend knows the patient by.
     *
     * The database profile is preferred and the Firebase address is
     * normalised the same way, exactly like the appointment history does.
     */
    const patientEmail =
        profile?.email || (typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '');

    const loadOrders = useCallback(async () => {
        if (!patientEmail) {
            setOrders([]);
            setError('Your account address is unavailable, so your orders cannot be loaded.');
            setLoading(false);
            return;
        }
        setLoading(true);
        setError('');
        try {
            const result = await fetchOrdersByEmail(patientEmail);
            setOrders(Array.isArray(result) ? result : []);
        } catch (err) {
            console.error('Error fetching the order summary:', err);
            setOrders([]);
            setError(describeOrderError(err, 'We could not load your orders.'));
        } finally {
            setLoading(false);
        }
    }, [patientEmail]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    const recentOrders = sortOrdersByDateDescending(orders).slice(0, RECENT_ORDER_LIMIT);

    return (
        <Box data-testid="dashboard-order-summary">
            <RecordsPanel
                title="Medicine orders"
                subtitle="Your cash-on-delivery medicine orders."
                icon={<LocalShippingIcon />}
                count={orders.length}
                countLabel={orders.length === 1 ? 'order' : 'orders'}
                action={
                    <Button size="small" onClick={() => navigate('/dashboard/myorders')}>
                        View all
                    </Button>
                }
            >
                {loading && <LoadingState label="Loading your orders…" minHeight={160} />}

                {!loading && error && <ErrorState message={error} onRetry={loadOrders} />}

                {!loading && !error && recentOrders.length === 0 && (
                    <EmptyState
                        icon={<LocalShippingIcon />}
                        title="No orders yet"
                        description="Your medicine orders will appear here as soon as you place one."
                        actionLabel="Browse medicines"
                        onAction={() => navigate('/explore')}
                        compact
                    />
                )}

                {!loading && !error && recentOrders.length > 0 && (
                    <Stack spacing={2}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                            Most recent orders
                        </Typography>
                        {recentOrders.map((order) => (
                            <Box
                                key={order._id}
                                data-testid="dashboard-order-row"
                                sx={{
                                    p: 2,
                                    borderRadius: 2.5,
                                    border: '1px solid',
                                    borderColor: 'divider',
                                }}
                            >
                                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                    {orderItemsLabel(order)}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" display="block">
                                    {formatOrderDate(order.orderDate)} · {orderAmountLabel(order)}
                                </Typography>
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    sx={{ mt: 1, flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
                                >
                                    {isCanonicalOrder(order) ? (
                                        <>
                                            <AvailabilityPill
                                                label={orderPaymentLabel(order.paymentStatus)}
                                                tone={orderPaymentTone(order.paymentStatus)}
                                            />
                                            <AvailabilityPill
                                                label={orderFulfillmentLabel(order.fulfillmentStatus)}
                                                tone={orderFulfillmentTone(order.fulfillmentStatus)}
                                            />
                                        </>
                                    ) : (
                                        <AvailabilityPill label={order.status || 'Pending'} tone="neutral" />
                                    )}
                                </Stack>
                                {isCanonicalOrder(order)
                                    && order.paymentMethod === 'cod'
                                    && order.paymentStatus === 'pending' && (
                                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                                        Pay when your medicines are delivered.
                                    </Typography>
                                )}
                            </Box>
                        ))}
                    </Stack>
                )}
            </RecordsPanel>
        </Box>
    );
};

export default OrderSummary;
