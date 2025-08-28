import React, { useState, useEffect } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import {
    Container,
    Typography,
    Button,
    CircularProgress,
    Alert,
    Box,
    Card,
    CardContent,
    Grid,
    Divider,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
} from '@mui/material';
import { ShoppingCart, History, Store, BarChart, Payment, MonetizationOn } from '@mui/icons-material';
import { PieChart } from '@mui/x-charts/PieChart';
import axios from 'axios';
import useAuth from '../../../Hooks/useAuth';


const DashboardHome = () => {
    const { user, admin, token, isLoading: authLoading } = useAuth();
    const navigate = useNavigate();
    const [orders, setOrders] = useState([]);
    const [stats, setStats] = useState({ total: 0, pending: 0, shipped: 0, paid: 0 });
    const [metrics, setMetrics] = useState({ revenue: 0, totalSales: 0, topProducts: [], totalUsers: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                if (admin && token) {
                    const [ordersResponse, revenueResponse, salesResponse, productsResponse, usersResponse] = await Promise.all([
                        axios.get('http://localhost:3001/orders', {
                            params: { page: 1, limit: 100 },
                            headers: { Authorization: `Bearer ${token}` },
                        }),
                        axios.get('http://localhost:3001/stats/revenue', {
                            headers: { Authorization: `Bearer ${token}` },
                        }),
                        axios.get('http://localhost:3001/stats/total-sales', {
                            headers: { Authorization: `Bearer ${token}` },
                        }),
                        axios.get('http://localhost:3001/stats/top-products', {
                            headers: { Authorization: `Bearer ${token}` },
                        }),
                        axios.get('http://localhost:3001/stats/total-users', {
                            headers: { Authorization: `Bearer ${token}` },
                        }),
                    ]);
                    const ordersData = ordersResponse.data.orders || [];
                    const total = ordersResponse.data.total || 0;
                    const pending = ordersData.filter(order => order.status === 'Pending').length;
                    const shipped = ordersData.filter(order => order.status === 'Shipped').length;
                    const paid = ordersData.filter(order => order.status === 'Paid').length;
                    setStats({ total, pending, shipped, paid });
                    setMetrics({
                        revenue: revenueResponse.data.revenue || 0,
                        totalSales: salesResponse.data.totalSales || 0,
                        topProducts: productsResponse.data || [],
                        totalUsers: usersResponse.data.totalUsers || 0,
                    });
                } else if (user?.email && token) {
                    const response = await axios.get(`http://localhost:3001/orders/${user.email}`, {
                        headers: { Authorization: `Bearer ${token}` },
                    });
                    console.log('User orders fetched:', response.data);
                    setOrders(response.data.slice(0, 10));
                }
                setError('');
            } catch (err) {
                console.error('Error fetching data:', {
                    message: err.message,
                    status: err.response?.status,
                    data: err.response?.data,
                });
                setError(err.response?.data?.error || 'Failed to load data');
            } finally {
                setLoading(false);
            }
        };
        if (user?.email && token) {
            fetchData();
        } else {
            setError('Please log in to access the dashboard');
            setLoading(false);
        }
    }, [user, admin, token]);

    const handleNavigate = (path) => {
        console.log('Navigating to:', path);
        navigate(path);
    };

    const unpaidOrder = orders.find(order => order.status === 'Pending');

    if (authLoading || loading) {
        return (
            <>
               
                <Box sx={{ 
                    display: 'flex', 
                    justifyContent: 'center', 
                    alignItems: 'center', 
                    minHeight: '100vh', 
                    bgcolor: '#f5f5f5',
                }}>
                    <CircularProgress color="primary" />
                </Box>
                
            </>
        );
    }

    if (!user?.email || !token) {
        return <Navigate to="/login" />;
    }

    if (error) {
        return (
            <>
                
                <Container sx={{ my: 5, bgcolor: '#ffffff', p: 3, borderRadius: 1, boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                    <Alert severity="error">{error}</Alert>
                    <Button
                        variant="contained"
                        color="primary"
                        onClick={() => navigate('/dashboard')}
                        sx={{ mt: 2, bgcolor: '#1976d2', '&:hover': { bgcolor: '#1565c0' } }}
                    >
                        Back to Dashboard
                    </Button>
                </Container>
               {/*  <Footer /> */}
            </>
        );
    }

    return (
        <>
            {/* <Navigations /> */}
            <Container sx={{ my: 5, maxWidth: 'lg', bgcolor: '#ffffff', p: 3, borderRadius: 1, boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                    <Typography variant="h4" sx={{ fontWeight: 500, color: '#333333' }}>
                        Welcome, {user.displayName || 'User'}!
                    </Typography>
                    <Card sx={{ boxShadow: '0 2px 4px rgba(0,0,0,0.1)', maxWidth: 300, bgcolor: '#ffffff' }}>
                        <CardContent>
                            <Typography variant="h6" gutterBottom sx={{ color: '#333333' }}>
                                <ListItemIcon sx={{ display: 'inline-flex', mr: 1, color: '#333333' }}>
                                    <Store />
                                </ListItemIcon>
                                Your Profile
                            </Typography>
                            <Divider sx={{ mb: 2, borderColor: '#e0e0e0' }} />
                            <Typography variant="body1" sx={{ color: '#333333' }}>
                                <strong>Name:</strong> {user.displayName || 'N/A'}
                            </Typography>
                            <Typography variant="body1" sx={{ color: '#333333' }}>
                                <strong>Email:</strong> {user.email || 'N/A'}
                            </Typography>
                            <Button
                                variant="outlined"
                                color="primary"
                                sx={{ mt: 2, borderColor: '#1976d2', color: '#1976d2', '&:hover': { bgcolor: '#e0e0e0', borderColor: '#1565c0' } }}
                                onClick={() => handleNavigate('/profile')}
                            >
                                Edit Profile
                            </Button>
                        </CardContent>
                    </Card>
                </Box>
                <Grid container spacing={3}>
                    {!admin && (
                        <Grid item xs={12}>
                            <Card sx={{ boxShadow: '0 2px 4px rgba(0,0,0,0.1)', bgcolor: '#ffffff' }}>
                                <CardContent>
                                    <Typography variant="h6" gutterBottom sx={{ color: '#333333' }}>
                                        <ListItemIcon sx={{ display: 'inline-flex', mr: 1, color: '#333333' }}>
                                            <History />
                                        </ListItemIcon>
                                        Recent Orders
                                    </Typography>
                                    <Divider sx={{ mb: 2, borderColor: '#e0e0e0' }} />
                                    {orders.length === 0 ? (
                                        <Typography color="text.secondary">
                                            No recent orders found.
                                        </Typography>
                                    ) : (
                                        <List dense>
                                            {orders.map((order) => (
                                                <ListItem key={order._id}>
                                                    <ListItemText
                                                        primary={order.items?.map(item => item.medicineName).join(', ') || 'Unknown Medicine'}
                                                        secondary={`Status: ${order.status} | Ordered on: ${new Date(order.createdAt || order._id).toLocaleDateString()} | Total: $${(order.total_price || 0).toFixed(2)}`}
                                                        primaryTypographyProps={{ color: '#333333' }}
                                                        secondaryTypographyProps={{ color: '#666666' }}
                                                    />
                                                </ListItem>
                                            ))}
                                        </List>
                                    )}
                                    <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
                                        <Button
                                            variant="contained"
                                            color="primary"
                                            startIcon={<ShoppingCart />}
                                            onClick={() => handleNavigate('/explore')}
                                            sx={{ bgcolor: '#1976d2', '&:hover': { bgcolor: '#1565c0' } }}
                                        >
                                            Browse Medicines
                                        </Button>
                                        {unpaidOrder && (
                                            <Button
                                                variant="contained"
                                                color="secondary"
                                                startIcon={<Payment />}
                                                onClick={() => handleNavigate(`/dashboard/payment/${unpaidOrder._id}`)}
                                                disabled={!unpaidOrder._id}
                                                sx={{ bgcolor: '#d81b60', '&:hover': { bgcolor: '#c2185b' } }}
                                            >
                                                Make Payment
                                            </Button>
                                        )}
                                    </Box>
                                </CardContent>
                            </Card>
                        </Grid>
                    )}
                    {admin && (
                        <>
                            <Grid item xs={12} md={6}>
                                <Card sx={{ boxShadow: '0 2px 4px rgba(0,0,0,0.1)', bgcolor: '#ffffff' }}>
                                    <CardContent>
                                        <Typography variant="h6" gutterBottom sx={{ color: '#333333' }}>
                                            <ListItemIcon sx={{ display: 'inline-flex', mr: 1, color: '#333333' }}>
                                                <BarChart />
                                            </ListItemIcon>
                                            Order Statistics
                                        </Typography>
                                        <Divider sx={{ mb: 2, borderColor: '#e0e0e0' }} />
                                        <PieChart
                                            series={[
                                                {
                                                    data: [
                                                        { id: 0, value: stats.pending, label: 'Pending', color: '#ff9800' },
                                                        { id: 1, value: stats.shipped, label: 'Shipped', color: '#4caf50' },
                                                        { id: 2, value: stats.paid, label: 'Paid', color: '#1976d2' },
                                                    ],
                                                    highlightScope: { fade: 'global', highlight: 'item' },
                                                    faded: { innerRadius: 30, additionalRadius: -30, color: 'gray' },
                                                },
                                            ]}
                                            height={200}
                                        />
                                        <Typography variant="body1" sx={{ mt: 2, color: '#333333' }}>
                                            <strong>Total Orders:</strong> {stats.total}
                                        </Typography>
                                        <Typography variant="body1" sx={{ color: '#333333' }}>
                                            <strong>Pending:</strong> {stats.pending}
                                        </Typography>
                                        <Typography variant="body1" sx={{ color: '#333333' }}>
                                            <strong>Shipped:</strong> {stats.shipped}
                                        </Typography>
                                        <Typography variant="body1" sx={{ color: '#333333' }}>
                                            <strong>Paid:</strong> {stats.paid}
                                        </Typography>
                                    </CardContent>
                                </Card>
                            </Grid>
                            <Grid item xs={12} md={6}>
                                <Card sx={{ boxShadow: '0 2px 4px rgba(0,0,0,0.1)', bgcolor: '#ffffff' }}>
                                    <CardContent>
                                        <Typography variant="h6" gutterBottom sx={{ color: '#333333' }}>
                                            <ListItemIcon sx={{ display: 'inline-flex', mr: 1, color: '#333333' }}>
                                                <MonetizationOn />
                                            </ListItemIcon>
                                            Business Metrics
                                        </Typography>
                                        <Divider sx={{ mb: 2, borderColor: '#e0e0e0' }} />
                                        <Typography variant="body1" sx={{ color: '#333333' }}>
                                            <strong>Total Revenue:</strong> ${metrics.revenue.toFixed(2)}
                                        </Typography>
                                        <Typography variant="body1" sx={{ color: '#333333' }}>
                                            <strong>Total Sales:</strong> {metrics.totalSales}
                                        </Typography>
                                        <Typography variant="body1" sx={{ color: '#333333' }}>
                                            <strong>Total Users:</strong> {metrics.totalUsers}
                                        </Typography>
                                        <Typography variant="h6" sx={{ mt: 2, mb: 1, color: '#333333' }}>
                                            Top Sold Products
                                        </Typography>
                                        {metrics.topProducts.length === 0 ? (
                                            <Typography color="text.secondary">
                                                No sales data available.
                                            </Typography>
                                        ) : (
                                            <List dense>
                                                {metrics.topProducts.map((product, index) => (
                                                    <ListItem key={product.medicineName}>
                                                        <ListItemText
                                                            primary={`${index + 1}. ${product.medicineName}`}
                                                            secondary={`Sold: ${product.totalQuantity} units | Price: $${product.price.toFixed(2)}`}
                                                            primaryTypographyProps={{ color: '#333333' }}
                                                            secondaryTypographyProps={{ color: '#666666' }}
                                                        />
                                                    </ListItem>
                                                ))}
                                            </List>
                                        )}
                                    </CardContent>
                                </Card>
                            </Grid>
                            <Grid item xs={12} md={6}>
                                <Card sx={{ boxShadow: '0 2px 4px rgba(0,0,0,0.1)', bgcolor: '#ffffff' }}>
                                    <CardContent>
                                        <Typography variant="h6" gutterBottom sx={{ color: '#333333' }}>
                                            <ListItemIcon sx={{ display: 'inline-flex', mr: 1, color: '#333333' }}>
                                                <Store />
                                            </ListItemIcon>
                                            Admin Actions
                                        </Typography>
                                        <Divider sx={{ mb: 2, borderColor: '#e0e0e0' }} />
                                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <Button
                                                variant="contained"
                                                color="primary"
                                                startIcon={<Store />}
                                                onClick={() => handleNavigate('/dashboard/manageorders')}
                                                sx={{ bgcolor: '#1976d2', '&:hover': { bgcolor: '#1565c0' } }}
                                            >
                                                Manage Orders
                                            </Button>
                                            <Button
                                                variant="contained"
                                                color="primary"
                                                startIcon={<Store />}
                                                onClick={() => handleNavigate('/dashboard/manageproducts')}
                                                sx={{ bgcolor: '#1976d2', '&:hover': { bgcolor: '#1565c0' } }}
                                            >
                                                Manage Products
                                            </Button>
                                            <Button
                                                variant="contained"
                                                color="primary"
                                                startIcon={<Store />}
                                                onClick={() => handleNavigate('/dashboard/manageappointments')}
                                                sx={{ bgcolor: '#1976d2', '&:hover': { bgcolor: '#1565c0' } }}
                                            >
                                                Manage Appointments
                                            </Button>
                                            <Button
                                                variant="contained"
                                                color="primary"
                                                startIcon={<Store />}
                                                onClick={() => handleNavigate('/dashboard/addproducts')}
                                                sx={{ bgcolor: '#1976d2', '&:hover': { bgcolor: '#1565c0' } }}
                                            >
                                                Add Product
                                            </Button>
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>
                        </>
                    )}
                </Grid>
            </Container>
          
        </>
    );
};

export default DashboardHome;