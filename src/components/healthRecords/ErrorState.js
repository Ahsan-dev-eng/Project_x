import React from 'react';
import { Alert, AlertTitle, Button } from '@mui/material';

/**
 * Friendly error panel with an optional retry action.
 * The message is always the sanitised, user-safe text produced by the service
 * layer — raw backend internals are never rendered.
 */
const ErrorState = ({ message, onRetry, retryLabel = 'Try again' }) => (
    <Alert
        severity="error"
        sx={{ borderRadius: 3, alignItems: 'flex-start' }}
        action={
            onRetry ? (
                <Button color="inherit" size="small" onClick={onRetry}>
                    {retryLabel}
                </Button>
            ) : undefined
        }
    >
        <AlertTitle sx={{ fontWeight: 700 }}>We could not load this information</AlertTitle>
        {message}
    </Alert>
);

export default ErrorState;
