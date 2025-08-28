import React, { useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Card, CardMedia, CardContent, Typography, Box, Button, LinearProgress } from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import WarningIcon from '@mui/icons-material/Warning';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import AddShoppingCartIcon from '@mui/icons-material/AddShoppingCart';
import Swal from 'sweetalert2';
import axios from 'axios';
import useAuth from '../../../Hooks/useAuth';

const MedicineInfo = ({ medicineInfo }) => {
    const {
        _id,
        medicine_name,
        composition,
        uses,
        image_url,
        excellent_review_percent,
        average_review_percent,
        poor_review_percent,
        price,
    } = medicineInfo;
    const { user, token } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const medicineName = medicine_name;

    const addToCart = useCallback(async () => {
        if (!user?.email || !token) {
            navigate('/login', { state: { from: location } });
            return;
        }
        if (!_id || !medicineName || !price || price <= 0) {
            console.error('Invalid medicine data:', { _id, medicineName, price });
            Swal.fire({
                title: 'Error!',
                text: 'Invalid medicine data.',
                icon: 'error',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
            });
            return;
        }
        try {
            const response = await axios.post(
                'http://localhost:3001/cart',
                { productId: _id, medicineName, price, image_url, quantity: 1 },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            window.dispatchEvent(new Event('cartUpdated'));
            Swal.fire({
                title: 'Success!',
                text: `${medicine_name} has been added to your cart.`,
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                background: '#f0fff4',
                iconColor: '#2e7d32',
            });
        } catch (err) {
            console.error('Error adding to cart:', err);
            Swal.fire({
                title: 'Error!',
                text: err.response?.data?.error || 'Failed to add item to cart.',
                icon: 'error',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
            });
        }
    }, [_id, medicineName, price, image_url, user, token, navigate, location]);

    return (
        <Card
            sx={{
                width: 500,
                height: 550,
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                borderRadius: 3,
                overflow: 'hidden',
                background: 'linear-gradient(135deg, #ffffff, #f5f7fa)',
                transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                '&:hover': {
                    transform: 'scale(1.05)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                },
            }}
        >
            <CardMedia
                component="img"
                height="180"
                image={image_url || 'https://via.placeholder.com/180?text=No+Image'}
                alt={medicine_name}
                sx={{
                    objectFit: 'contain',
                    p: 2,
                    bgcolor: 'grey.50',
                    borderBottom: '1px solid #e0e0e0',
                }}
            />
            <CardContent
                sx={{
                    flexGrow: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                    p: 2,
                    pb: 0,
                }}
            >
                <Typography
                    variant="h6"
                    sx={{
                        fontWeight: 600,
                        color: 'text.primary',
                        fontSize: '1.1rem',
                        lineHeight: 1.3,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {medicine_name}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem', mb: 0.5 }}
                >
                    <strong>Composition:</strong> {composition || 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                        fontSize: '0.85rem',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                    }}
                >
                    <strong>Uses:</strong> {uses || 'N/A'}
                </Typography>
                <Box sx={{ mt: 1 }}>
                    <Typography
                        variant="body2"
                        sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.8rem' }}
                    >
                        <ThumbUpIcon color="success" fontSize="small" />
                        Excellent: {excellent_review_percent || 0}%
                        <LinearProgress
                            variant="determinate"
                            value={excellent_review_percent || 0}
                            sx={{ flexGrow: 1, ml: 1, height: 6, borderRadius: 3 }}
                            color="success"
                        />
                    </Typography>
                    <Typography
                        variant="body2"
                        sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5, fontSize: '0.8rem' }}
                    >
                        <StarIcon color="warning" fontSize="small" />
                        Average: {average_review_percent || 0}%
                        <LinearProgress
                            variant="determinate"
                            value={average_review_percent || 0}
                            sx={{ flexGrow: 1, ml: 1, height: 6, borderRadius: 3 }}
                            color="warning"
                        />
                    </Typography>
                    <Typography
                        variant="body2"
                        sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5, fontSize: '0.8rem' }}
                    >
                        <WarningIcon color="error" fontSize="small" />
                        Poor: {poor_review_percent || 0}%
                        <LinearProgress
                            variant="determinate"
                            value={poor_review_percent || 0}
                            sx={{ flexGrow: 1, ml: 1, height: 6, borderRadius: 3 }}
                            color="error"
                        />
                    </Typography>
                </Box>
                <Typography
                    variant="h6"
                    sx={{ mt: 1, mb: 0, color: 'primary.main', fontWeight: 700, fontSize: '1.2rem' }}
                >
                    ${price.toFixed(2)}
                </Typography>
            </CardContent>
            <Box sx={{ p: 4, pt: 0, mt: 'auto' }}>
                <Button
                    variant="contained"
                    color="primary"
                    fullWidth
                    sx={{
                        py: 1,
                        fontWeight: 'medium',
                        textTransform: 'none',
                        borderRadius: 2,
                        bgcolor: '#1976d2',
                        '&:hover': {
                            bgcolor: '#1565c0',
                        },
                    }}
                    startIcon={<AddShoppingCartIcon />}
                    onClick={addToCart}
                >
                    Add to Cart
                </Button>
            </Box>
        </Card>
    );
};

export default MedicineInfo;