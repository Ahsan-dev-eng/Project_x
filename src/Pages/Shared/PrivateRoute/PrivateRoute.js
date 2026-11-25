import { CircularProgress } from '@mui/material';
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../../../Hooks/useAuth';

const PrivateRoute = ({ children }) => {
    const { isLoading, user } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return <CircularProgress color="secondary" />;
    }

    return user.email
        ? children
        : <Navigate to="/login" state={{ from: location }} replace />;
};

export default PrivateRoute;