import { Alert, Box, Button, CircularProgress } from '@mui/material';
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../../../Hooks/useAuth';

const PrivateRoute = ({ children }) => {
    const { isLoading, user, profileError, profileLoading, retryProfile } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return <CircularProgress color="secondary" />;
    }

    if (!user?.email) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    /**
     * The account is authenticated, but its profile (and therefore its role)
     * could not be loaded. The protected page is NOT shown, because an
     * unknown role must never grant access. The lookup is retryable, and the
     * route never spins forever.
     */
    if (profileError) {
        return (
            <Box sx={{ maxWidth: 560, mx: 'auto', mt: { xs: 4, md: 8 }, px: 2 }}>
                <Alert
                    severity="warning"
                    sx={{ borderRadius: 3 }}
                    action={
                        <Button color="inherit" size="small" onClick={retryProfile} disabled={profileLoading}>
                            Retry
                        </Button>
                    }
                >
                    {profileError}
                </Alert>
            </Box>
        );
    }

    return children;
};

export default PrivateRoute;