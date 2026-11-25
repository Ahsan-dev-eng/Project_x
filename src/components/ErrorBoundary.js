import React from 'react';
import { Box, Button, Typography, Alert, Paper } from '@mui/material';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';

/**
 * Catches render-time errors anywhere below it and shows a recoverable UI
 * instead of a blank white screen. Also reports the error for observability.
 */
class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        this.setState({ errorInfo });
        console.error('Uncaught error in MediMart UI:', error, errorInfo);
        this.props.onError?.(error, errorInfo);
    }

    handleReset = () => {
        this.setState({ hasError: false, error: null, errorInfo: null });
        this.props.onReset?.();
    };

    render() {
        const { hasError, error } = this.state;
        const { children } = this.props;

        if (!hasError) {
            return children;
        }

        return (
            <Box
                role="alert"
                sx={{
                    minHeight: '60vh',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    p: 3,
                    bgcolor: 'background.default',
                }}
            >
                <Paper
                    elevation={0}
                    sx={{
                        maxWidth: 560,
                        width: '100%',
                        p: { xs: 3, sm: 4 },
                        textAlign: 'center',
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 4,
                    }}
                >
                    <ErrorOutlineIcon color="error" sx={{ fontSize: 56, mb: 2 }} />
                    <Typography variant="h5" gutterBottom>
                        Something went wrong
                    </Typography>
                    <Typography color="text.secondary" sx={{ mb: 3 }}>
                        We hit an unexpected problem loading this page. Your data is safe — please try again.
                    </Typography>
                    {error?.message && (
                        <Alert severity="error" sx={{ mb: 3, textAlign: 'left' }}>
                            {error.message}
                        </Alert>
                    )}
                    <Button variant="contained" onClick={this.handleReset}>
                        Try again
                    </Button>
                </Paper>
            </Box>
        );
    }
}

export default ErrorBoundary;
