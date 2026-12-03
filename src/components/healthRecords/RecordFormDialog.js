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
    Typography,
} from '@mui/material';

/**
 * Reusable dialog wrapper for every create/edit form in the health records
 * module. The owning page keeps the react-hook-form state; this component only
 * handles presentation, submission state and the inline error banner.
 */
const RecordFormDialog = ({
    open,
    onClose,
    title,
    description,
    submitLabel = 'Save changes',
    cancelLabel = 'Cancel',
    onSubmit,
    isSubmitting = false,
    error = '',
    children,
    maxWidth = 'sm',
}) => (
    <Dialog open={open} onClose={isSubmitting ? undefined : onClose} fullWidth maxWidth={maxWidth}>
        <Box component="form" onSubmit={onSubmit} noValidate>
            <DialogTitle sx={{ fontWeight: 700, pb: description ? 1 : 2 }}>{title}</DialogTitle>
            {description && (
                <DialogContent sx={{ pt: 0 }}>
                    <Typography variant="body2" color="text.secondary">
                        {description}
                    </Typography>
                </DialogContent>
            )}
            <DialogContent dividers sx={{ pt: description ? 1 : 2 }}>
                {error && (
                    <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
                        {error}
                    </Alert>
                )}
                {children}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5 }}>
                <Button onClick={onClose} color="inherit" disabled={isSubmitting}>
                    {cancelLabel}
                </Button>
                <Button
                    type="submit"
                    variant="contained"
                    disabled={isSubmitting}
                    startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : null}
                >
                    {isSubmitting ? 'Saving…' : submitLabel}
                </Button>
            </DialogActions>
        </Box>
    </Dialog>
);

export default RecordFormDialog;
