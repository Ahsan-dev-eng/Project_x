import React, { useState } from 'react';
import useAuth from '../../../../Hooks/useAuth';
import { Container, TextField, Typography, Button, CircularProgress, Alert } from '@mui/material';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';

const Login = () => {
    const { user, isLoading, authError, loginUser } = useAuth();
    const [userInfo, setUserInfo] = useState({});
    const location = useLocation();
    const navigate = useNavigate();

    const handleOnChange = e => {
        const field = e.target.name;
        const value = e.target.value;
        setUserInfo(prev => ({ ...prev, [field]: value }));
    };

    const handleLoginSubmit = e => {
        e.preventDefault();
        loginUser(userInfo.Email, userInfo.Password, location, navigate);
    };

    return (
        <Container sx={{ marginTop: "100px" }}>
            <Typography variant="h3" sx={{ fontStyle: 'oblique' }} gutterBottom>Login</Typography>
            <div>
                <TextField 
                    name="Email" 
                    onChange={handleOnChange} 
                    sx={{ width: "30%", m: 1 }} 
                    label="Your Email" 
                    variant="standard" 
                />
                <br />
                <TextField
                    sx={{ width: "30%", m: 1, mb: 2 }}
                    name="Password"
                    onChange={handleOnChange}
                    label="Your Password"
                    type="password"
                    autoComplete="current-password"
                    variant="standard"
                />
                <br />
                <Button sx={{ width: "20%" }} variant="contained" onClick={handleLoginSubmit}>Sign In</Button>
                <br />
                <NavLink to="/register" style={{ textDecoration: "none" }}>
                    <Button sx={{ width: "30%" }} variant="text">New User? Please Register</Button>
                </NavLink>
            </div>
            <br />
            {isLoading && <CircularProgress />}
            <br />
            {user?.email && <Alert severity="success">Login Successfully!</Alert>}
            {authError && <Alert severity="error">{authError}</Alert>}
        </Container>
    );
};

export default Login;