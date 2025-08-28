import React, { useState } from 'react';
import { Box, TextField, Button, Typography, CircularProgress, Alert, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import axios from 'axios';
import Swal from 'sweetalert2';
import Navigations from '../../../Shared/Navigations/Navigations';
import Footer from '../../../Shared/Footer/Footer';
import useAuth from '../../../../Hooks/useAuth';
import { Navigate, useNavigate } from 'react-router-dom';

const AddProducts = () => {
    const { isLoading, user, token, admin } = useAuth();
    const navigate = useNavigate();
    const [productsInfo, setProductsInfo] = useState({
        medicine_name: '',
        composition: '',
        uses: '',
        image_url: '',
        excellent_review_percent: '',
        average_review_percent: '',
        poor_review_percent: '',
        price: '',
        category: '',
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setProductsInfo((prev) => ({ ...prev, [name]: value }));
    };

    const validateForm = () => {
        if (!productsInfo.medicine_name || !productsInfo.price) {
            setError('Medicine name and price are required');
            return false;
        }
        if (isNaN(productsInfo.price) || Number(productsInfo.price) < 0) {
            setError('Price must be a valid non-negative number');
            return false;
        }
        const excellent = Number(productsInfo.excellent_review_percent) || 0;
        const average = Number(productsInfo.average_review_percent) || 0;
        const poor = Number(productsInfo.poor_review_percent) || 0;
        if (excellent < 0 || average < 0 || poor < 0) {
            setError('Review percentages cannot be negative');
            return false;
        }
        const totalReviews = excellent + average + poor;
        if (totalReviews > 100) {
            setError('Review percentages cannot sum to more than 100%');
            return false;
        }
        return true;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) return;

        setLoading(true);
        setError('');
        try {
            const response = await axios.post('http://localhost:3001/medicine_info', {
                ...productsInfo,
                excellent_review_percent: Number(productsInfo.excellent_review_percent) || 0,
                average_review_percent: Number(productsInfo.average_review_percent) || 0,
                poor_review_percent: Number(productsInfo.poor_review_percent) || 0,
                price: Number(productsInfo.price),
                category: productsInfo.category || 'Others',
            }, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (response.data.insertedId) {
                await Swal.fire({
                    title: 'Success!',
                    text: 'Product added successfully!',
                    icon: 'success',
                    confirmButtonText: 'OK',
                });
                setProductsInfo({
                    medicine_name: '',
                    composition: '',
                    uses: '',
                    image_url: '',
                    excellent_review_percent: '',
                    average_review_percent: '',
                    poor_review_percent: '',
                    price: '',
                    category: '',
                });
                navigate('/dashboard/manageproducts'); // Redirect to ManageProducts
            }
        } catch (err) {
            console.error('Error adding product:', err);
            setError(err.response?.data?.error || 'Failed to add product');
        } finally {
            setLoading(false);
        }
    };

    if (isLoading) {
        return (
            <>
                <Navigations />
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                    <CircularProgress color="primary" size={60} />
                </Box>
                <Footer />
            </>
        );
    }

    if (!user.email || !admin) {
        return <Navigate to="/" />;
    }

    return (
        <>
           
            <Box sx={{ my: 10, maxWidth: '600px', mx: 'auto' }}>
                <Typography
                    sx={{ my: 3, textAlign: 'center', fontWeight: 700 }}
                    variant="h4"
                    color="primary"
                >
                    Add Product
                </Typography>
                {error && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        {error}
                    </Alert>
                )}
                {loading && <CircularProgress sx={{ display: 'block', mx: 'auto', my: 2 }} />}
                <form onSubmit={handleSubmit}>
                    <TextField
                        fullWidth
                        label="Medicine Name"
                        name="medicine_name"
                        value={productsInfo.medicine_name}
                        onChange={handleInputChange}
                        variant="outlined"
                        required
                        sx={{ mb: 2 }}
                        error={!!error && !productsInfo.medicine_name}
                        helperText={!!error && !productsInfo.medicine_name ? 'Medicine name is required' : ''}
                    />
                    <TextField
                        fullWidth
                        label="Composition"
                        name="composition"
                        value={productsInfo.composition}
                        onChange={handleInputChange}
                        variant="outlined"
                        multiline
                        rows={3}
                        sx={{ mb: 2 }}
                    />
                    <TextField
                        fullWidth
                        label="Uses"
                        name="uses"
                        value={productsInfo.uses}
                        onChange={handleInputChange}
                        variant="outlined"
                        multiline
                        rows={3}
                        sx={{ mb: 2 }}
                    />
                    <TextField
                        fullWidth
                        label="Image URL"
                        name="image_url"
                        value={productsInfo.image_url}
                        onChange={handleInputChange}
                        variant="outlined"
                        sx={{ mb: 2 }}
                    />
                    <TextField
                        fullWidth
                        label="Excellent Review Percent"
                        name="excellent_review_percent"
                        value={productsInfo.excellent_review_percent}
                        onChange={handleInputChange}
                        variant="outlined"
                        type="number"
                        inputProps={{ min: 0, max: 100 }}
                        sx={{ mb: 2 }}
                        error={!!error && (isNaN(productsInfo.excellent_review_percent) || Number(productsInfo.excellent_review_percent) < 0)}
                        helperText={!!error && (isNaN(productsInfo.excellent_review_percent) || Number(productsInfo.excellent_review_percent) < 0) ? 'Must be a number between 0 and 100' : ''}
                    />
                    <TextField
                        fullWidth
                        label="Average Review Percent"
                        name="average_review_percent"
                        value={productsInfo.average_review_percent}
                        onChange={handleInputChange}
                        variant="outlined"
                        type="number"
                        inputProps={{ min: 0, max: 100 }}
                        sx={{ mb: 2 }}
                        error={!!error && (isNaN(productsInfo.average_review_percent) || Number(productsInfo.average_review_percent) < 0)}
                        helperText={!!error && (isNaN(productsInfo.average_review_percent) || Number(productsInfo.average_review_percent) < 0) ? 'Must be a number between 0 and 100' : ''}
                    />
                    <TextField
                        fullWidth
                        label="Poor Review Percent"
                        name="poor_review_percent"
                        value={productsInfo.poor_review_percent}
                        onChange={handleInputChange}
                        variant="outlined"
                        type="number"
                        inputProps={{ min: 0, max: 100 }}
                        sx={{ mb: 2 }}
                        error={!!error && (isNaN(productsInfo.poor_review_percent) || Number(productsInfo.poor_review_percent) < 0)}
                        helperText={!!error && (isNaN(productsInfo.poor_review_percent) || Number(productsInfo.poor_review_percent) < 0) ? 'Must be a number between 0 and 100' : ''}
                    />
                    <TextField
                        fullWidth
                        label="Price"
                        name="price"
                        value={productsInfo.price}
                        onChange={handleInputChange}
                        variant="outlined"
                        type="number"
                        required
                        inputProps={{ min: 0 }}
                        sx={{ mb: 2 }}
                        error={!!error && (isNaN(productsInfo.price) || !productsInfo.price)}
                        helperText={!!error && (isNaN(productsInfo.price) || !productsInfo.price) ? 'Price is required and must be a number' : ''}
                    />
                    <FormControl fullWidth sx={{ mb: 2 }}>
                        <InputLabel>Category</InputLabel>
                        <Select
                            name="category"
                            value={productsInfo.category}
                            label="Category"
                            onChange={handleInputChange}
                        >
                            <MenuItem value="">Select Category</MenuItem>
                            <MenuItem value="Pain Relief">Pain Relief</MenuItem>
                            <MenuItem value="Antibiotics">Antibiotics</MenuItem>
                            <MenuItem value="Antacids">Antacids</MenuItem>
                            <MenuItem value="Others">Others</MenuItem>
                        </Select>
                    </FormControl>
                    <Button
                        type="submit"
                        variant="contained"
                        disabled={loading || !token}
                        sx={{ mt: 2, width: '100%', py: 1.5, fontSize: '1rem' }}
                    >
                        Add Product
                    </Button>
                </form>
            </Box>
        </>
    );
};

export default AddProducts;