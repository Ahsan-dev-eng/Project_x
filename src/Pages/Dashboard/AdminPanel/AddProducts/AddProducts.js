import React from 'react';
import { Box, TextField, Button, Typography, CircularProgress, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import swal from '../../../../services/notification';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { productSchema } from '../../../../validation/schemas';
import api from '../../../../services/api';
import endpoints from '../../../../services/endpoints';
import useAuth from '../../../../Hooks/useAuth';
import { Navigate, useNavigate } from 'react-router-dom';

const emptyProduct = {
    medicine_name: '',
    composition: '',
    uses: '',
    image_url: '',
    excellent_review_percent: '',
    average_review_percent: '',
    poor_review_percent: '',
    price: '',
    category: '',
};

const AddProducts = () => {
    const { isLoading, user, token, admin } = useAuth();
    const navigate = useNavigate();

    const {
        register,
        handleSubmit,
        control,
        reset,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(productSchema),
        mode: 'onBlur',
        defaultValues: emptyProduct,
    });

    const onSubmit = async (values) => {
        try {
            const response = await api.post(endpoints.medicines, {
                ...values,
                excellent_review_percent: Number(values.excellent_review_percent) || 0,
                average_review_percent: Number(values.average_review_percent) || 0,
                poor_review_percent: Number(values.poor_review_percent) || 0,
                price: Number(values.price),
                category: values.category || 'Others',
            });
            if (response.data.insertedId) {
                await swal.fire({
                    title: 'Success!',
                    text: 'Product added successfully!',
                    icon: 'success',
                    confirmButtonText: 'OK',
                    confirmButtonColor: '#0F766E',
                });
                reset(emptyProduct);
                navigate('/dashboard/manageproducts');
            }
        } catch (err) {
            console.error('Error adding product:', err);
            swal.fire({
                title: 'Error!',
                text: err.response?.data?.error || err.userMessage || 'Failed to add product',
                icon: 'error',
                confirmButtonColor: '#B91C1C',
            });
        }
    };

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
                <CircularProgress color="primary" size={60} />
            </Box>
        );
    }

    if (!user.email || !admin) {
        return <Navigate to="/" />;
    }

    return (
        <Box sx={{ maxWidth: '640px', mx: 'auto', px: { xs: 2, sm: 0 } }}>
            <Typography variant="h4" sx={{ my: 3, textAlign: 'center', fontWeight: 800 }}>
                Add Product
            </Typography>
            <Box
                component="form"
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                sx={{
                    p: { xs: 2.5, sm: 3 },
                    borderRadius: 4,
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'background.paper',
                }}
            >
                <TextField
                    fullWidth
                    label="Medicine name"
                    sx={{ mb: 2 }}
                    {...register('medicine_name')}
                    error={!!errors.medicine_name}
                    helperText={errors.medicine_name?.message}
                    required
                />
                <TextField
                    fullWidth
                    label="Composition"
                    multiline
                    rows={3}
                    sx={{ mb: 2 }}
                    {...register('composition')}
                    error={!!errors.composition}
                    helperText={errors.composition?.message}
                />
                <TextField
                    fullWidth
                    label="Uses"
                    multiline
                    rows={3}
                    sx={{ mb: 2 }}
                    {...register('uses')}
                    error={!!errors.uses}
                    helperText={errors.uses?.message}
                />
                <TextField
                    fullWidth
                    label="Image URL"
                    sx={{ mb: 2 }}
                    {...register('image_url')}
                    error={!!errors.image_url}
                    helperText={errors.image_url?.message}
                />
                <TextField
                    fullWidth
                    label="Excellent review %"
                    type="number"
                    inputProps={{ min: 0, max: 100 }}
                    sx={{ mb: 2 }}
                    {...register('excellent_review_percent')}
                    error={!!errors.excellent_review_percent}
                    helperText={errors.excellent_review_percent?.message}
                />
                <TextField
                    fullWidth
                    label="Average review %"
                    type="number"
                    inputProps={{ min: 0, max: 100 }}
                    sx={{ mb: 2 }}
                    {...register('average_review_percent')}
                    error={!!errors.average_review_percent}
                    helperText={errors.average_review_percent?.message}
                />
                <TextField
                    fullWidth
                    label="Poor review %"
                    type="number"
                    inputProps={{ min: 0, max: 100 }}
                    sx={{ mb: 2 }}
                    {...register('poor_review_percent')}
                    error={!!errors.poor_review_percent}
                    helperText={errors.poor_review_percent?.message}
                />
                <TextField
                    fullWidth
                    label="Price"
                    type="number"
                    inputProps={{ min: 0 }}
                    sx={{ mb: 2 }}
                    {...register('price')}
                    error={!!errors.price}
                    helperText={errors.price?.message}
                    required
                />
                <FormControl fullWidth sx={{ mb: 2 }} error={!!errors.category}>
                    <InputLabel>Category</InputLabel>
                    <Controller
                        name="category"
                        control={control}
                        render={({ field }) => (
                            <Select {...field} label="Category">
                                <MenuItem value="">Select category</MenuItem>
                                <MenuItem value="Pain Relief">Pain Relief</MenuItem>
                                <MenuItem value="Antibiotics">Antibiotics</MenuItem>
                                <MenuItem value="Antacids">Antacids</MenuItem>
                                <MenuItem value="Others">Others</MenuItem>
                            </Select>
                        )}
                    />
                    {errors.category && (
                        <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 2 }}>
                            {errors.category.message}
                        </Typography>
                    )}
                </FormControl>
                <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={isSubmitting || !token}
                    sx={{ mt: 2, width: '100%' }}
                >
                    {isSubmitting ? 'Adding…' : 'Add product'}
                </Button>
            </Box>
        </Box>
    );
};

export default AddProducts;