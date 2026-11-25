import React, { useCallback, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Card, CardMedia, CardContent, Typography, Box, Button, LinearProgress, Chip, IconButton, Tooltip, Snackbar, Alert } from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import WarningIcon from '@mui/icons-material/Warning';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import AddShoppingCartIcon from '@mui/icons-material/AddShoppingCart';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import LocalPharmacyIcon from '@mui/icons-material/LocalPharmacy';
import { motion } from 'framer-motion';
import useReducedMotion from '../../../Hooks/useReducedMotion';
import { staggerItem } from '../../../theme/motion';
import { useCart } from '../../../Context/CartProvider';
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
        requires_prescription,
        stock,
    } = medicineInfo;
    const { user } = useAuth();
    const { addItem } = useCart();
    const navigate = useNavigate();
    const location = useLocation();
    const prefersReducedMotion = useReducedMotion();
    const [toast, setToast] = useState(null);
    const [liked, setLiked] = useState(false);

    const medicineName = medicine_name;
    const needsPrescription = Boolean(requires_prescription);
    const outOfStock = Number(stock) === 0;

    const handleAddToCart = useCallback(async () => {
        if (!user?.email) {
            navigate('/login', { state: { from: location } });
            return;
        }
        if (!_id || !medicineName || !price || price <= 0) {
            setToast({ severity: 'error', message: 'This medicine is currently unavailable.' });
            return;
        }
        try {
            await addItem({ productId: _id, medicineName, price, image_url });
            setToast({ severity: 'success', message: `${medicineName} added to your cart.` });
        } catch (err) {
            setToast({
                severity: 'error',
                message: err.response?.data?.error || err.userMessage || 'Failed to add item to your cart.',
            });
        }
    }, [_id, medicineName, price, image_url, user, addItem, navigate, location]);

    return (
        <>
            <motion.div
                variants={staggerItem(prefersReducedMotion)}
                initial="hidden"
                animate="show"
                style={{ height: '100%' }}
            >
                <Card
                sx={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    position: 'relative',
                    '&:hover': {
                        boxShadow: '0 10px 30px -8px rgba(15, 23, 42, 0.14)',
                        borderColor: 'rgba(15, 118, 110, 0.35)',
                    },
                    '&:hover .medicine-hover-action': {
                        opacity: 1,
                        transform: 'translateY(0)',
                    },
                }}
            >
                <Box sx={{ position: 'relative' }}>
                    <CardMedia
                        component="img"
                        height="170"
                        image={image_url || 'https://via.placeholder.com/180?text=No+Image'}
                        alt={medicine_name}
                        loading="lazy"
                        sx={{
                            objectFit: 'contain',
                            p: 2,
                            bgcolor: 'grey.50',
                            borderBottom: '1px solid',
                            borderColor: 'divider',
                        }}
                    />
                    {needsPrescription && (
                        <Chip
                            icon={<LocalPharmacyIcon sx={{ fontSize: 16 }} />}
                            label="Prescription required"
                            size="small"
                            color="warning"
                            sx={{
                                position: 'absolute',
                                top: 10,
                                left: 10,
                                fontWeight: 700,
                                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.15)',
                            }}
                        />
                    )}
                    {outOfStock && (
                        <Chip
                            label="Out of stock"
                            size="small"
                            color="error"
                            sx={{
                                position: 'absolute',
                                top: 10,
                                right: 10,
                                fontWeight: 700,
                                boxShadow: '0 1px 3px rgba(15, 23, 42, 0.15)',
                            }}
                        />
                    )}
                    <Tooltip title="Save to wishlist">
                        <IconButton
                            className="medicine-hover-action"
                            onClick={() => setLiked((prev) => !prev)}
                            aria-label={liked ? 'Remove from wishlist' : 'Save to wishlist'}
                            sx={{
                                position: 'absolute',
                                bottom: 10,
                                right: 10,
                                bgcolor: 'background.paper',
                                boxShadow: 1,
                                opacity: { xs: 1, md: 0 },
                                transform: { xs: 'none', md: 'translateY(6px)' },
                                transition: 'all 0.2s ease',
                                color: liked ? 'error.main' : 'text.secondary',
                                '&:hover': { bgcolor: 'background.paper' },
                            }}
                        >
                            <FavoriteBorderIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Box>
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
                        fontWeight: 700,
                        color: 'text.primary',
                        fontSize: '1.05rem',
                        lineHeight: 1.35,
                        minHeight: '2.7em',
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                    }}
                >
                    {medicine_name}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                        fontSize: '0.85rem',
                        minHeight: '3.2em',
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                    }}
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
                            sx={{ flexGrow: 1, ml: 1, height: 6 }}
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
                            sx={{ flexGrow: 1, ml: 1, height: 6 }}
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
                            sx={{ flexGrow: 1, ml: 1, height: 6 }}
                            color="error"
                        />
                    </Typography>
                </Box>
                <Typography
                    variant="h6"
                    sx={{ mt: 'auto', pt: 1, mb: 0, color: 'primary.main', fontWeight: 700, fontSize: '1.2rem' }}
                >
                    ${Number(price || 0).toFixed(2)}
                </Typography>
            </CardContent>
            <Box sx={{ p: 2, pt: 0 }}>
                <Button
                    variant="contained"
                    color="primary"
                    fullWidth
                    size="large"
                    disabled={outOfStock}
                    startIcon={<AddShoppingCartIcon />}
                    onClick={handleAddToCart}
                >
                    {outOfStock ? 'Out of stock' : 'Add to Cart'}
                </Button>
            </Box>
            </Card>
            </motion.div>
            {toast && (
                <Snackbar
                    open
                    autoHideDuration={3000}
                    onClose={() => setToast(null)}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                >
                    <Alert
                        severity={toast.severity}
                        variant="filled"
                        onClose={() => setToast(null)}
                        sx={{ width: '100%' }}
                    >
                        {toast.message}
                    </Alert>
                </Snackbar>
            )}
        </>
    );
};

export default MedicineInfo;
