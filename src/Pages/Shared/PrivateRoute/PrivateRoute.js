import { CircularProgress } from '@mui/material';
import React from 'react';
import { Navigate, Route } from 'react-router-dom';
import useAuth from '../../../Hooks/useAuth';

const PrivateRoute = ({ children, ...rest }) => {
    const { isLoading, user } = useAuth();

    if (isLoading) {
        return <CircularProgress color="secondary" />;
    }

    return user.email ? children : <Navigate to="/login" state={{ from: rest.location }} />;
};

export default PrivateRoute;