import React, { useEffect, useRef, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import {
    INVENTORY_STOCK_OPERATIONS,
    clearPendingStockOperation,
    describeInventoryError,
    formatStockQuantity,
    isAmbiguousInventoryError,
    readPendingStockOperation,
    resolveStockOperationIdempotencyKey,
    updateMedicineStock,
    writePendingStockOperation,
} from '../../../../services/inventoryService';
import swal from '../../../../services/notification';

/**
 * Admin manual available-stock operation dialog.
 *
 * `reservedStock` is context only and is never editable. A set operation may
 * initialise unknown stock; an adjustment requires known stock and cannot
 * produce a negative available quantity.
 */
const StockOperationDialog = ({
    open,
    medicine = {},
    actorId,
    pendingOperation = null,
    onClose,
    onCompleted,
    onPendingChange,
}) => {
    const knownAvailable = Number.isInteger(medicine.onHand) && medicine.onHand >= 0;
    const [operation, setOperation] = useState(
        knownAvailable ? INVENTORY_STOCK_OPERATIONS.ADJUST : INVENTORY_STOCK_OPERATIONS.SET
    );
    const [onHand, setOnHand] = useState(knownAvailable ? String(medicine.onHand) : '');
    const [delta, setDelta] = useState('');
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [uncertain, setUncertain] = useState(Boolean(pendingOperation));
    const [hasPendingOperation, setHasPendingOperation] = useState(Boolean(pendingOperation));
    const [result, setResult] = useState(null);
    const submittingRef = useRef(false);
    const initializedOpenRef = useRef(false);

    useEffect(() => {
        if (!open) {
            initializedOpenRef.current = false;
            return;
        }
        // Initialise once per dialog opening. A pending record can change while
        // the dialog is already open after a failed request; that must not erase
        // the error message that explains the failure.
        if (initializedOpenRef.current) return;
        initializedOpenRef.current = true;
        if (pendingOperation) {
            setOperation(pendingOperation.operation);
            setOnHand(pendingOperation.onHand == null ? '' : String(pendingOperation.onHand));
            setDelta(pendingOperation.delta == null ? '' : String(pendingOperation.delta));
            setReason(pendingOperation.reason || '');
            setUncertain(Boolean(pendingOperation.uncertain));
            setHasPendingOperation(true);
        } else {
            setOperation(knownAvailable ? INVENTORY_STOCK_OPERATIONS.ADJUST : INVENTORY_STOCK_OPERATIONS.SET);
            setOnHand(knownAvailable ? String(medicine.onHand) : '');
            setDelta('');
            setReason('');
            setUncertain(false);
            setHasPendingOperation(false);
        }
        setError('');
        setResult(null);
    }, [open, pendingOperation, knownAvailable, medicine.onHand]);

    const rawValue = operation === INVENTORY_STOCK_OPERATIONS.SET ? onHand : delta;
    const parsedValue = /^-?\d+$/.test(String(rawValue).trim())
        ? Number(rawValue)
        : null;
    const availableBefore = pendingOperation?.availableBefore ?? medicine.onHand;

    const validationError = reason.trim().length === 0
        ? 'A reason is required.'
        : reason.trim().length > 500
            ? 'The reason must be at most 500 characters.'
            : parsedValue === null || !Number.isSafeInteger(parsedValue)
                ? (operation === INVENTORY_STOCK_OPERATIONS.SET
                    ? 'Available stock must be a whole number.'
                    : 'The adjustment must be a positive or negative whole number.')
                : operation === INVENTORY_STOCK_OPERATIONS.SET && parsedValue < 0
                    ? 'Available stock cannot be negative.'
                    : operation === INVENTORY_STOCK_OPERATIONS.ADJUST
                        ? (!knownAvailable && !pendingOperation
                            ? 'Available stock is unknown. Set verified stock before adjusting it.'
                            : parsedValue === 0
                                ? 'The adjustment must not be zero.'
                                : Number.isInteger(availableBefore) && availableBefore + parsedValue < 0
                                    ? `This adjustment would make available stock negative. Current available stock is ${availableBefore}.`
                                    : '')
                        : '';

    const handleSubmit = async (event) => {
        // A preserved operation is immutable. Changing its value or reason
        // would create a different backend fingerprint under the same key.
        event.preventDefault();
        if (submittingRef.current || validationError) return;
        if (pendingOperation && (
            pendingOperation.operation !== operation
            || pendingOperation.reason !== reason.trim()
            || (operation === INVENTORY_STOCK_OPERATIONS.SET
                ? pendingOperation.onHand !== parsedValue
                : pendingOperation.delta !== parsedValue)
        )) {
            setError('This preserved operation cannot be changed. Retry it as entered or abandon it first.');
            return;
        }

        const request = {
            actorId,
            medicineId: medicine._id,
            medicineName: medicine.medicine_name || '',
            operation,
            reason: reason.trim(),
            availableBefore: Number.isInteger(availableBefore) ? availableBefore : null,
            ...(operation === INVENTORY_STOCK_OPERATIONS.SET
                ? { onHand: parsedValue }
                : { delta: parsedValue }),
        };

        submittingRef.current = true;
        setSubmitting(true);
        setError('');
        try {
            const idempotencyKey = resolveStockOperationIdempotencyKey(request);
            setHasPendingOperation(true);
            const response = await updateMedicineStock({ ...request, idempotencyKey });
            clearPendingStockOperation(actorId);
            onPendingChange?.(null);
            setHasPendingOperation(false);
            setResult(response);
            onCompleted?.(response);
        } catch (requestError) {
            const ambiguous = isAmbiguousInventoryError(requestError);
            const pending = readPendingStockOperation(actorId);
            if (pending && requestError?.code !== 'inventory/pending-operation-conflict') {
                pending.uncertain = ambiguous;
                writePendingStockOperation(pending);
            }
            setUncertain(ambiguous);
            setHasPendingOperation(Boolean(pending));
            onPendingChange?.(pending);
            setError(ambiguous
                ? 'The result could not be confirmed. Retry the same operation safely; its idempotency key has been preserved.'
                : describeInventoryError(requestError, 'The stock operation could not be completed.'));
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    const handleClose = () => {
        // The pending record was already removed after confirmed success. Keep
        // the success result visible until the administrator closes the dialog.
        if (!readPendingStockOperation(actorId)) onPendingChange?.(null);
        onClose?.();
    };

    const handleAbandon = async () => {
        const confirmed = await swal.fire({
            title: 'Abandon this stock operation?',
            text: 'The preserved idempotency key will be removed. A later operation will use a new key.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Yes, abandon it',
            cancelButtonText: 'Keep retrying',
        });
        if (!confirmed?.isConfirmed) return;
        clearPendingStockOperation(actorId);
        onPendingChange?.(null);
        setHasPendingOperation(false);
        onClose?.({ abandoned: true });
    };

    return (
        <Dialog open={open} onClose={submitting ? undefined : handleClose} fullWidth maxWidth="sm">
            <Box component="form" onSubmit={handleSubmit} noValidate>
                <DialogTitle sx={{ fontWeight: 700 }}>
                    Update stock — {medicine.medicine_name || 'Medicine'}
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ pt: 0.5 }}>
                        <Alert severity="info">
                            Available stock: {formatStockQuantity(medicine.onHand)} · Reserved stock: {formatStockQuantity(medicine.reservedStock)}. Reserved stock is managed by orders and cannot be edited here.
                        </Alert>
                        {error && (
                            <Alert severity={uncertain ? 'warning' : 'error'}>
                                {error}
                                {uncertain && (
                                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                                        Do not start a different operation until this one is confirmed or explicitly abandoned.
                                    </Typography>
                                )}
                            </Alert>
                        )}
                        {result && (
                            <Alert severity="success">
                                Stock updated. Available stock: {formatStockQuantity(result.newOnHand)}. Reserved stock: {formatStockQuantity(result.newReserved)}.
                            </Alert>
                        )}
                        <FormControl fullWidth>
                            <InputLabel id="stock-operation-label">Operation</InputLabel>
                            <Select
                                labelId="stock-operation-label"
                                label="Operation"
                                value={operation}
                                onChange={(event) => setOperation(event.target.value)}
                                disabled={submitting || Boolean(pendingOperation) || (!knownAvailable && operation === INVENTORY_STOCK_OPERATIONS.ADJUST)}
                            >
                                <MenuItem value={INVENTORY_STOCK_OPERATIONS.SET}>Set verified available stock</MenuItem>
                                <MenuItem value={INVENTORY_STOCK_OPERATIONS.ADJUST} disabled={!knownAvailable && !pendingOperation}>
                                    Adjust available stock
                                </MenuItem>
                            </Select>
                        </FormControl>
                        {operation === INVENTORY_STOCK_OPERATIONS.SET ? (
                            <TextField
                                label="Verified available stock"
                                type="number"
                                value={onHand}
                                onChange={(event) => setOnHand(event.target.value)}
                                inputProps={{ min: 0, step: 1 }}
                                disabled={submitting || Boolean(pendingOperation)}
                                required
                                helperText={knownAvailable ? 'This replaces the current available stock.' : 'Use this to initialise stock that is currently unknown.'}
                            />
                        ) : (
                            <TextField
                                label="Adjustment"
                                type="number"
                                value={delta}
                                onChange={(event) => setDelta(event.target.value)}
                                inputProps={{ step: 1 }}
                                disabled={submitting || Boolean(pendingOperation)}
                                required
                                helperText={`Use a positive or negative whole number. Current available stock: ${formatStockQuantity(availableBefore)}.`}
                                error={delta !== '' && parsedValue !== null && Number.isInteger(availableBefore) && availableBefore + parsedValue < 0}
                            />
                        )}
                        <TextField
                            label="Reason"
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            multiline
                            minRows={2}
                            inputProps={{ maxLength: 500 }}
                            disabled={submitting || Boolean(pendingOperation)}
                            required
                            helperText="Explain why this stock change is being made (required)."
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    {hasPendingOperation && (
                        <Button onClick={handleAbandon} color="error" disabled={submitting}>
                            Abandon operation
                        </Button>
                    )}
                    <Button onClick={handleClose} color="inherit" disabled={submitting}>Close</Button>
                    <Button type="submit" variant="contained" disabled={submitting || Boolean(validationError)}>
                        {submitting
                            ? 'Saving…'
                            : hasPendingOperation
                                ? 'Retry operation'
                                : operation === INVENTORY_STOCK_OPERATIONS.SET
                                    ? 'Set available stock'
                                    : 'Adjust available stock'}
                    </Button>
                </DialogActions>
            </Box>
        </Dialog>
    );
};

export default StockOperationDialog;
