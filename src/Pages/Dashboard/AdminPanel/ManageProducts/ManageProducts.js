import axios from 'axios';
import { useEffect, useState, useCallback } from 'react';
import { styled } from '@mui/material/styles';
import {
    Table,
    TableBody,
    TableCell,
    tableCellClasses,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    IconButton,
    Container,
    CircularProgress,
    Alert,
    Typography,
    Box,
    TextField,
    InputAdornment,
    Pagination,
    Slider,
    Collapse,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Button,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import StarIcon from '@mui/icons-material/Star';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import FilterListIcon from '@mui/icons-material/FilterList';
import useAuth from '../../../../Hooks/useAuth';
import Navigations from '../../../Shared/Navigations/Navigations';
import Footer from '../../../Shared/Footer/Footer';
import Swal from 'sweetalert2';
import { Navigate } from 'react-router-dom';

const StyledTableCell = styled(TableCell)(({ theme }) => ({
    [`&.${tableCellClasses.head}`]: {
        backgroundColor: theme.palette.primary.main,
        color: theme.palette.common.white,
        fontWeight: 'bold',
    },
    [`&.${tableCellClasses.body}`]: {
        fontSize: 14,
    },
}));

const StyledTableRow = styled(TableRow)(({ theme }) => ({
    '&:nth-of-type(odd)': {
        backgroundColor: theme.palette.action.hover,
    },
    '&:last-child td, &:last-child th': {
        border: 0,
    },
}));

const ManageProducts = () => {
    const { user, token, admin, isLoading } = useAuth();
    const [products, setProducts] = useState([]);
    const [totalProducts, setTotalProducts] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [page, setPage] = useState(1);
    const [searchQuery, setSearchQuery] = useState('');
    const [priceRange, setPriceRange] = useState([0, 20000]);
    const [excellentReview, setExcellentReview] = useState(0);
    const [category, setCategory] = useState('');
    const [sort, setSort] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const itemsPerPage = 10;

    const loadProducts = useCallback(async () => {
        setLoading(true);
        try {
            const params = {
                search: searchQuery,
                minPrice: priceRange[0],
                maxPrice: priceRange[1],
                minExcellentReview: excellentReview,
                category,
                sort: sort || 'price-asc',
                page,
                limit: itemsPerPage,
            };
            const response = await axios.get('http://localhost:3001/medicine_info', {
                params,
                headers: { Authorization: `Bearer ${token}` },
            });
            const medicines = Array.isArray(response.data.medicines) ? response.data.medicines : [];
            setProducts(medicines);
            setTotalProducts(response.data.total || 0);
            setTotalPages(response.data.pages || 1);
            setError('');
        } catch (err) {
            console.error('Error fetching products:', err);
            setError(err.response?.data?.error || 'Failed to load products. Please try again later.');
            setProducts([]);
            setTotalProducts(0);
            setTotalPages(1);
        } finally {
            setLoading(false);
        }
    }, [searchQuery, priceRange, excellentReview, category, sort, page, token]);

    const handleDelete = useCallback(async (id, medicine_name) => {
        const result = await Swal.fire({
            title: 'Are you sure?',
            text: `This will permanently delete ${medicine_name || 'the product'}!`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, delete it!',
            background: '#f0fff4',
            iconColor: '#d33',
        });

        if (result.isConfirmed) {
            try {
                const response = await axios.delete(`http://localhost:3001/medicine_info/${id}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (response.data.deletedCount > 0) {
                    await Swal.fire({
                        title: 'Deleted!',
                        text: `${medicine_name || 'The product'} has been deleted.`,
                        icon: 'success',
                        timer: 2000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                        background: '#f0fff4',
                        iconColor: '#2e7d32',
                    });
                    loadProducts();
                } else {
                    await Swal.fire({
                        title: 'Error!',
                        text: 'Product not found.',
                        icon: 'error',
                        timer: 2000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                    });
                }
            } catch (err) {
                console.error('Error deleting product:', err);
                await Swal.fire({
                    title: 'Error!',
                    text: err.response?.data?.error || 'Failed to delete product.',
                    icon: 'error',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                });
            }
        }
    }, [loadProducts, token]);

    const handleToggleTopRated = useCallback(async (id, medicine_name, currentStatus) => {
        try {
            const response = await axios.patch(`http://localhost:3001/medicine_info/${id}/top-rated`, {}, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (response.data.top_rated !== undefined) {
                await Swal.fire({
                    title: 'Success!',
                    text: `${medicine_name || 'The product'} has been ${response.data.top_rated ? 'marked' : 'unmarked'} as Top Rated.`,
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    background: '#f0fff4',
                    iconColor: '#2e7d32',
                });
                loadProducts();
            } else {
                await Swal.fire({
                    title: 'Error!',
                    text: 'Failed to update Top Rated status.',
                    icon: 'error',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                });
            }
        } catch (err) {
            console.error('Error updating top-rated status:', err);
            await Swal.fire({
                title: 'Error!',
                text: err.response?.data?.error || 'Failed to update Top Rated status.',
                icon: 'error',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
            });
        }
    }, [loadProducts, token]);

    useEffect(() => {
        if (admin && token) {
            loadProducts();
        }
    }, [loadProducts, admin, token]);

    if (isLoading || !user.email) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress color="primary" size={60} />
            </Box>
        );
    }

    if (!admin) {
        return <Navigate to="/" />;
    }

    return (
        <>
            
            <Container sx={{ my: 8, py: 4, maxWidth: 'xl' }}>
                <Box
                    sx={{
                        p: 4,
                        borderRadius: 3,
                        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.1)',
                        bgcolor: 'background.paper',
                        mb: 4,
                        background: 'linear-gradient(135deg, #ffffff, #f5f7fa)',
                    }}
                >
                    <Typography
                        variant="h4"
                        sx={{
                            mb: 4,
                            fontWeight: 700,
                            background: 'linear-gradient(45deg, #1976d2, #21cbf3)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            textAlign: 'center',
                        }}
                    >
                        Manage Products ({totalProducts})
                    </Typography>
                    {error && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            {error}
                        </Alert>
                    )}
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                        <TextField
                            label="Search Products"
                            variant="outlined"
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setPage(1);
                            }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon />
                                    </InputAdornment>
                                ),
                                endAdornment: searchQuery && (
                                    <InputAdornment position="end">
                                        <IconButton onClick={() => setSearchQuery('')}>
                                            <ClearIcon />
                                        </IconButton>
                                    </InputAdornment>
                                ),
                            }}
                            sx={{ width: { xs: '100%', sm: '50%' } }}
                        />
                        <Box sx={{ display: { xs: 'block', sm: 'none' } }}>
                            <IconButton onClick={() => setShowFilters(!showFilters)}>
                                <FilterListIcon />
                            </IconButton>
                        </Box>
                    </Box>
                    <Collapse in={showFilters || window.innerWidth >= 600}>
                        <Box sx={{ mb: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <Box>
                                <Typography gutterBottom>Price Range</Typography>
                                <Slider
                                    value={priceRange}
                                    onChange={(e, newValue) => {
                                        setPriceRange(newValue);
                                        setPage(1);
                                    }}
                                    valueLabelDisplay="auto"
                                    min={0}
                                    max={20000}
                                    step={100}
                                />
                            </Box>
                            <Box>
                                <Typography gutterBottom>Minimum Excellent Review (%)</Typography>
                                <Slider
                                    value={excellentReview}
                                    onChange={(e, newValue) => {
                                        setExcellentReview(newValue);
                                        setPage(1);
                                    }}
                                    valueLabelDisplay="auto"
                                    min={0}
                                    max={100}
                                    step={1}
                                />
                            </Box>
                            <FormControl sx={{ minWidth: 120 }}>
                                <InputLabel>Category</InputLabel>
                                <Select
                                    value={category}
                                    onChange={(e) => {
                                        setCategory(e.target.value);
                                        setPage(1);
                                    }}
                                    label="Category"
                                >
                                    <MenuItem value="">All</MenuItem>
                                    <MenuItem value="Pain Relief">Pain Relief</MenuItem>
                                    <MenuItem value="Antibiotics">Antibiotics</MenuItem>
                                    <MenuItem value="Antihistamines">Antihistamines</MenuItem>
                                    <MenuItem value="Antacids">Antacids</MenuItem>
                                    <MenuItem value="Cold & Flu">Cold & Flu</MenuItem>
                                </Select>
                            </FormControl>
                            <FormControl sx={{ minWidth: 120 }}>
                                <InputLabel>Sort By</InputLabel>
                                <Select
                                    value={sort}
                                    onChange={(e) => {
                                        setSort(e.target.value);
                                        setPage(1);
                                    }}
                                    label="Sort By"
                                >
                                    <MenuItem value="price-asc">Price: Low to High</MenuItem>
                                    <MenuItem value="price-desc">Price: High to Low</MenuItem>
                                    <MenuItem value="best-reviews">Best Reviews</MenuItem>
                                </Select>
                            </FormControl>
                            <Button
                                variant="outlined"
                                onClick={() => {
                                    setSearchQuery('');
                                    setPriceRange([0, 20000]);
                                    setExcellentReview(0);
                                    setCategory('');
                                    setSort('');
                                    setPage(1);
                                }}
                            >
                                Reset Filters
                            </Button>
                        </Box>
                    </Collapse>
                    {loading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
                            <CircularProgress />
                        </Box>
                    ) : products.length === 0 ? (
                        <Typography variant="h6" align="center">
                            No products found
                        </Typography>
                    ) : (
                        <>
                            <TableContainer component={Paper} sx={{ maxHeight: 440 }}>
                                <Table stickyHeader sx={{ minWidth: 700 }} aria-label="customized table">
                                    <TableHead>
                                        <TableRow>
                                            <StyledTableCell>Name</StyledTableCell>
                                            <StyledTableCell align="right">Price</StyledTableCell>
                                            <StyledTableCell align="right">Category</StyledTableCell>
                                            <StyledTableCell align="right">Image</StyledTableCell>
                                            <StyledTableCell align="right">Actions</StyledTableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {products.map((product) => (
                                            <StyledTableRow key={product._id}>
                                                <StyledTableCell component="th" scope="row">
                                                    {product.medicine_name}
                                                </StyledTableCell>
                                                <StyledTableCell align="right">{product.price}</StyledTableCell>
                                                <StyledTableCell align="right">{product.category}</StyledTableCell>
                                                <StyledTableCell align="right">
                                                    <Box
                                                        component="img"
                                                        src={product.image_url}
                                                        alt={product.medicine_name}
                                                        sx={{ width: 50, height: 50, objectFit: 'cover' }}
                                                        onError={(e) => (e.target.src = '/path/to/fallback-image.jpg')}
                                                    />
                                                </StyledTableCell>
                                                <StyledTableCell align="right">
                                                    <IconButton
                                                        onClick={() => handleToggleTopRated(product._id, product.medicine_name, product.top_rated)}
                                                        aria-label={product.top_rated ? 'Remove Top Rated status' : 'Mark as Top Rated'}
                                                    >
                                                        <StarIcon color={product.top_rated ? 'warning' : 'action'} />
                                                    </IconButton>
                                                    <IconButton
                                                        onClick={() => handleDelete(product._id, product.medicine_name)}
                                                        aria-label="Delete product"
                                                    >
                                                        <DeleteIcon color="error" />
                                                    </IconButton>
                                                </StyledTableCell>
                                            </StyledTableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                                <Pagination
                                    count={totalPages}
                                    page={page}
                                    onChange={(e, value) => setPage(value)}
                                    color="primary"
                                />
                            </Box>
                        </>
                    )}
                </Box>
            </Container>
           
        </>
    );
};

export default ManageProducts;