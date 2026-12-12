import React from 'react';
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    Stack,
    Typography,
} from '@mui/material';
import AvailabilityPill from '../ui/AvailabilityPill';
import {
    isCanonicalOrder,
    orderFulfillmentLabel,
    orderFulfillmentTone,
    orderPaymentLabel,
    orderPaymentTone,
} from '../../services/orderService';

const formatDate = (value) => {
    if (!value) return 'Not recorded';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Not recorded';
    return date.toLocaleString();
};

/**
 * Shared order-detail presentation for the customer and Admin order pages.
 *
 * The page that owns the dialog loads the detail through the order service and
 * passes the resulting state here. This component never calls the API.
 */
const OrderDetailsDialog = ({
    open,
    order,
    loading = false,
    error = '',
    onClose,
    onRetry,
}) => (
    <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>
            {order?._id ? `Order ${order._id}` : 'Order details'}
        </DialogTitle>
        <DialogContent>
            {loading ? (
                <Box role="status" sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
                    <CircularProgress size={36} />
                </Box>
            ) : error ? (
                <Alert
                    severity="error"
                    action={onRetry ? <Button color="inherit" size="small" onClick={onRetry}>Try again</Button> : undefined}
                >
                    {error}
                </Alert>
            ) : order ? (
                <Stack spacing={2}>
                    <Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Customer</Typography>
                        <Typography variant="body2">{order.name || 'Not recorded'}</Typography>
                        <Typography variant="body2" color="text.secondary">{order.email || 'Not recorded'}</Typography>
                        <Typography variant="body2" color="text.secondary">{order.phoneNumber || 'Phone not recorded'}</Typography>
                    </Box>
                    <Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Delivery address</Typography>
                        <Typography variant="body2">{order.address || 'Not recorded'}</Typography>
                    </Box>
                    <Divider />
                    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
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
                            <AvailabilityPill label={order.status || 'Pending'} tone="default" />
                        )}
                    </Stack>
                    <Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Items</Typography>
                        {order.items?.length ? (
                            order.items.map((item, index) => (
                                <Typography variant="body2" key={`${item.productId || 'item'}-${index}`}>
                                    {item.medicineName || 'Unknown medicine'} × {item.quantity || 0} — ${Number(item.price || 0).toFixed(2)}
                                </Typography>
                            ))
                        ) : (
                            <Typography variant="body2" color="text.secondary">No items recorded</Typography>
                        )}
                    </Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        Total: ${order.total ?? (order.totalPrice != null ? order.totalPrice.toFixed(2) : '0.00')}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        Order date: {formatDate(order.orderDate)}
                    </Typography>
                </Stack>
            ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={onClose} disabled={loading}>Close</Button>
        </DialogActions>
    </Dialog>
);

export default OrderDetailsDialog;
