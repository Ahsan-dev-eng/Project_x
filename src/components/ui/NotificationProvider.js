import React, { useEffect, useState } from 'react';
import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    IconButton,
    Snackbar,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CloseIcon from '@mui/icons-material/Close';
import { subscribe, resolveNotification } from '../../services/notification';

const icons = {
    success: <CheckCircleOutlineIcon color="success" />,
    error: <ErrorOutlineIcon color="error" />,
    warning: <WarningAmberIcon color="warning" />,
    question: <HelpOutlineIcon color="info" />,
    info: <InfoOutlinedIcon color="info" />,
};

const DEFAULT_TIMER = 2800;

/**
 * Renders confirmations as a MUI Dialog and transient messages as a Snackbar.
 * Mount once, near the root of the app.
 */
const NotificationProvider = ({ children }) => {
    const [request, setRequest] = useState(null);

    useEffect(() => subscribe(setRequest), []);

    const options = request?.options || {};
    const isToast = Boolean(options.toast);
    const open = Boolean(request);
    const showCancel = Boolean(options.showCancelButton);
    const showConfirm = options.showConfirmButton !== false;
    const timer = options.timer || (isToast ? DEFAULT_TIMER : 0);

    const dismiss = (result) => {
        setRequest(null);
        resolveNotification(result);
    };

    // Auto-close for toasts and timed dialogs.
    useEffect(() => {
        if (!open || !timer) return undefined;
        const id = setTimeout(() => dismiss({ isConfirmed: false, isDismissed: true }), timer);
        return () => clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, timer, request]);

    const confirm = () => dismiss({ isConfirmed: true, isDismissed: false, value: true });
    const cancel = () => dismiss({ isConfirmed: false, isDismissed: true });

    if (!request) {
        return children || null;
    }

    const body = (
        <>
            {icons[options.icon] || null}
            {options.text ? (
                <DialogContentText sx={{ mt: 1.5, color: 'text.secondary' }}>
                    {options.text}
                </DialogContentText>
            ) : null}
        </>
    );

    if (isToast) {
        return (
            <>
                {children}
                <Snackbar
                    open={open}
                    autoHideDuration={timer || undefined}
                    onClose={cancel}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                >
                    <Alert
                        severity={options.icon === 'error' ? 'error' : options.icon === 'warning' ? 'warning' : 'success'}
                        variant="filled"
                        onClose={cancel}
                        sx={{ width: '100%' }}
                        icon={icons[options.icon] ? undefined : undefined}
                    >
                        {options.title}
                        {options.text ? ` — ${options.text}` : ''}
                    </Alert>
                </Snackbar>
            </>
        );
    }

    return (
        <>
            {children}
            <Dialog
                open={open}
                onClose={cancel}
                maxWidth="xs"
                fullWidth
                aria-labelledby="notification-dialog-title"
            >
                <DialogTitle id="notification-dialog-title" sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    {icons[options.icon] || null}
                    {options.title}
                </DialogTitle>
                {options.text ? <DialogContent>{body}</DialogContent> : null}
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    {showCancel && (
                        <Button onClick={cancel} color="inherit">
                            {options.cancelButtonText || 'Cancel'}
                        </Button>
                    )}
                    {showConfirm && (
                        <Button
                            onClick={confirm}
                            variant="contained"
                            color={options.icon === 'error' ? 'error' : 'primary'}
                            autoFocus
                        >
                            {options.confirmButtonText || 'OK'}
                        </Button>
                    )}
                    <IconButton
                        onClick={cancel}
                        aria-label="Close"
                        size="small"
                        sx={{ position: 'absolute', top: 12, right: 12 }}
                    >
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogActions>
            </Dialog>
        </>
    );
};

export default NotificationProvider;
