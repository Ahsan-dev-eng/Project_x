import React, { useEffect, useState } from 'react';
import {
    Typography,
    Card,
    CardMedia,
    CardContent,
    Button,
    Container,
    Grid,
    Chip,
    TextField,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    Pagination,
    Box,
    CircularProgress,
    Alert,
} from '@mui/material';
import BookIcon from '@mui/icons-material/Book';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import PersonIcon from '@mui/icons-material/Person';
import LinkIcon from '@mui/icons-material/Link';
import SearchIcon from '@mui/icons-material/Search';
import Slider from 'react-slick';
import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';
import './Utilities.css';
import useAuth from '../../../Hooks/useAuth';
import { Navigate, useLocation } from 'react-router-dom';

const Utilities = () => {
    const { user, token, isLoading: authLoading, authError } = useAuth();
    const location = useLocation();
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [category, setCategory] = useState('');
    const [sortBy, setSortBy] = useState('publication_year_desc');
    const [searchQuery, setSearchQuery] = useState('');
    const [categories, setCategories] = useState([]);

    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const response = await fetch('http://localhost:3001/categories');
                if (!response.ok) {
                    throw new Error(`HTTP error! Status: ${response.status}`);
                }
                const data = await response.json();
                setCategories(Array.isArray(data) ? data : []);
                console.log('Categories fetched:', data);
            } catch (err) {
                console.error('Error fetching categories:', err.message);
                setCategories([]);
            }
        };

        if (!authLoading && user?.email && token) {
            fetchCategories();
        }
    }, [authLoading, user?.email, token]);

    useEffect(() => {
        const fetchArticles = async () => {
            setLoading(true);
            setError('');
            try {
                let url = 'http://localhost:3001/articles';
                let params = { page, limit: 4, sortBy };
                if (category) params.category = category;
                if (searchQuery) {
                    url = 'http://localhost:3001/articles/search';
                    params = { q: searchQuery };
                }

                const response = await fetch(url + '?' + new URLSearchParams(params), {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!response.ok) {
                    throw new Error(`HTTP error! Status: ${response.status}`);
                }
                const data = await response.json();
                console.log('Articles fetched:', data);
                const fetchedArticles = searchQuery ? (Array.isArray(data) ? data : []) : (data.articles || []);
                setArticles(fetchedArticles);
                setTotalPages(searchQuery ? 1 : data.pages || 1);
                setLoading(false);
            } catch (err) {
                console.error('Error fetching articles:', err.message);
                setError(err.message || 'Failed to load articles.');
                setArticles([]);
                setLoading(false);
            }
        };

        if (!authLoading && user?.email && token) {
            fetchArticles();
        } else {
            console.log('Waiting for authentication, authLoading:', authLoading, 'user:', user?.email, 'token:', !!token);
        }
    }, [page, category, sortBy, searchQuery, authLoading, user?.email, token]);

    const handleSearch = (e) => {
        e.preventDefault();
        setPage(1);
    };

    const handlePageChange = (event, value) => {
        setPage(value);
    };

    const handleCategoryChange = (event) => {
        setCategory(event.target.value);
        setPage(1);
    };

    const handleSortChange = (event) => {
        setSortBy(event.target.value);
        setPage(1);
    };

    const sliderSettings = {
        dots: true,
        infinite: true,
        speed: 500,
        slidesToShow: 1,
        slidesToScroll: 1,
        autoplay: true,
        autoplaySpeed: 3000,
        arrows: true,
        adaptiveHeight: true,
    };

    if (authLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', bgcolor: '#f5f5f5' }}>
                <CircularProgress color="primary" />
                <Typography sx={{ ml: 2, color: 'text.secondary' }}>Authenticating...</Typography>
            </Box>
        );
    }

    if (!user?.email || !token) {
        console.log('Redirecting to /login from /utilities, user:', user?.email, 'token:', !!token);
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh', bgcolor: '#f5f5f5' }}>
                <CircularProgress color="primary" />
                <Typography sx={{ ml: 2, color: 'text.secondary' }}>Loading articles...</Typography>
            </Box>
        );
    }

    if (error || authError) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh', bgcolor: '#f5f5f5' }}>
                <Alert severity="error" sx={{ maxWidth: '600px', width: '100%' }}>
                    {error || authError}
                </Alert>
            </Box>
        );
    }

    return (
        <Box sx={{ bgcolor: '#f8fafc', py: 8, minHeight: '100vh' }}>
            <Container maxWidth="xl">
                {/* Slider for Featured Articles */}
                <Box sx={{ mb: 8, px: { xs: 2, sm: 0 } }}>
                    <Typography
                        variant="h4"
                        align="center"
                        sx={{
                            fontWeight: 700,
                            mb: 4,
                            color: '#1e40af',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            background: 'linear-gradient(45deg, #1e40af, #3b82f6)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                        }}
                    >
                        Featured Research Articles
                    </Typography>
                    {articles.length > 0 ? (
                        <Slider {...sliderSettings}>
                            {articles.slice(0, 3).map((article) => (
                                <Box key={article._id} sx={{ px: 3 }}>
                                    <Card
                                        sx={{
                                            maxWidth: 900,
                                            mx: 'auto',
                                            boxShadow: '0 6px 24px rgba(0,0,0,0.15)',
                                            borderRadius: 4,
                                            bgcolor: 'white',
                                            overflow: 'hidden',
                                            transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                            '&:hover': {
                                                transform: 'scale(1.02)',
                                                boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
                                            },
                                        }}
                                    >
                                        <CardMedia
                                            component="img"
                                            height="350"
                                            image={article.image_url || 'https://via.placeholder.com/900x350?text=Featured+Article'}
                                            alt={article.title}
                                            sx={{ objectFit: 'cover', borderTopLeftRadius: 4, borderTopRightRadius: 4 }}
                                        />
                                        <CardContent sx={{ p: 4 }}>
                                            <Typography
                                                variant="h5"
                                                sx={{ fontWeight: 700, mb: 2, color: 'text.primary', lineHeight: 1.4 }}
                                            >
                                                {article.title}
                                            </Typography>
                                            <Typography
                                                variant="body2"
                                                color="text.secondary"
                                                sx={{ mb: 3, lineHeight: 1.6, maxHeight: '4.8em', overflow: 'hidden', textOverflow: 'ellipsis' }}
                                            >
                                                {article.abstract.substring(0, 200)}...
                                            </Typography>
                                            <Button
                                                variant="contained"
                                                startIcon={<LinkIcon />}
                                                href={article.url || '#'}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                sx={{
                                                    textTransform: 'none',
                                                    bgcolor: '#1e40af',
                                                    '&:hover': { bgcolor: '#1e3a8a', transform: 'scale(1.05)' },
                                                    transition: 'all 0.2s ease',
                                                    px: 3,
                                                    py: 1,
                                                }}
                                            >
                                                Read Full Article
                                            </Button>
                                        </CardContent>
                                    </Card>
                                </Box>
                            ))}
                        </Slider>
                    ) : (
                        <Box sx={{ textAlign: 'center', py: 4 }}>
                            <Typography variant="h6" color="text.secondary">
                                No featured articles available.
                            </Typography>
                        </Box>
                    )}
                </Box>

                {/* Filter and Search Bar */}
                <Box
                    sx={{
                        mb: 6,
                        p: 3,
                        bgcolor: 'white',
                        borderRadius: 3,
                        boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 2,
                        justifyContent: 'center',
                        alignItems: 'center',
                        background: 'linear-gradient(135deg, #ffffff, #e2e8f0)',
                    }}
                >
                    <form onSubmit={handleSearch} style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                        <TextField
                            size="small"
                            placeholder="Search articles by title..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            sx={{
                                width: { xs: '100%', sm: 300 },
                                bgcolor: 'white',
                                borderRadius: 2,
                                '& .MuiOutlinedInput-root': {
                                    borderRadius: '20px',
                                    '&:hover fieldset': { borderColor: '#1e40af' },
                                    '&.Mui-focused fieldset': { borderColor: '#1e40af', boxShadow: '0 0 8px rgba(30, 64, 175, 0.3)' },
                                },
                            }}
                            InputProps={{
                                startAdornment: <SearchIcon sx={{ mr: 1, color: 'grey.600' }} />,
                            }}
                        />
                        <Button
                            type="submit"
                            variant="contained"
                            sx={{
                                textTransform: 'none',
                                borderRadius: '20px',
                                bgcolor: '#1e40af',
                                '&:hover': { bgcolor: '#1e3a8a' },
                                px: 3,
                                py: 1,
                            }}
                        >
                            Search
                        </Button>
                    </form>
                    <FormControl sx={{ minWidth: { xs: '100%', sm: 200 }, bgcolor: 'white', borderRadius: 2 }}>
                        <InputLabel>Category</InputLabel>
                        <Select
                            value={category}
                            onChange={handleCategoryChange}
                            label="Category"
                            sx={{
                                borderRadius: 2,
                                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#1e40af' },
                            }}
                        >
                            <MenuItem value="">All Categories</MenuItem>
                            {categories.map((cat) => (
                                <MenuItem key={cat} value={cat}>
                                    {cat}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    <FormControl sx={{ minWidth: { xs: '100%', sm: 200 }, bgcolor: 'white', borderRadius: 2 }}>
                        <InputLabel>Sort By</InputLabel>
                        <Select
                            value={sortBy}
                            onChange={handleSortChange}
                            label="Sort By"
                            sx={{
                                borderRadius: 2,
                                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#1e40af' },
                            }}
                        >
                            <MenuItem value="publication_year_desc">Publication Year (Newest)</MenuItem>
                            <MenuItem value="publication_year_asc">Publication Year (Oldest)</MenuItem>
                        </Select>
                    </FormControl>
                </Box>

                {/* Articles Grid */}
                <Typography
                    variant="h4"
                    align="center"
                    sx={{
                        fontWeight: 700,
                        mb: 6,
                        color: '#1e40af',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        background: 'linear-gradient(45deg, #1e40af, #3b82f6)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                    }}
                >
                    Explore Medical Research Articles
                </Typography>
                <Grid container spacing={4} justifyContent="center">
                    {articles.length === 0 ? (
                        <Box sx={{ width: '100%', textAlign: 'center', py: 6 }}>
                            <Typography variant="h6" color="text.secondary">
                                No articles found.
                            </Typography>
                        </Box>
                    ) : (
                        articles.map((article) => (
                            <Grid item xs={12} sm={6} md={4} lg={3} key={article._id}>
                                <Card
                                    sx={{
                                        height: '100%',
                                        maxWidth: 400,
                                        mx: 'auto',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
                                        borderRadius: 3,
                                        bgcolor: 'white',
                                        overflow: 'hidden',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                        '&:hover': {
                                            transform: 'translateY(-8px)',
                                            boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                                        },
                                    }}
                                >
                                    <CardMedia
                                        component="img"
                                        height="200"
                                        image={article.image_url || 'https://via.placeholder.com/400x200?text=No+Image'}
                                        alt={article.title}
                                        sx={{
                                            objectFit: 'cover',
                                            borderTopLeftRadius: 3,
                                            borderTopRightRadius: 3,
                                        }}
                                    />
                                    <CardContent sx={{ flexGrow: 1, p: 3, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                        <Typography
                                            variant="h6"
                                            sx={{
                                                fontWeight: 700,
                                                color: 'text.primary',
                                                lineHeight: 1.4,
                                                minHeight: '3.2em',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                display: '-webkit-box',
                                                WebkitLineClamp: 2,
                                                WebkitBoxOrient: 'vertical',
                                            }}
                                        >
                                            {article.title}
                                        </Typography>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <PersonIcon sx={{ color: 'grey.600', fontSize: 20 }} />
                                            <Typography variant="body2" color="text.secondary">
                                                {article.authors?.join(', ') || 'Unknown Author'}
                                            </Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <CalendarTodayIcon sx={{ color: 'grey.600', fontSize: 20 }} />
                                            <Typography variant="body2" color="text.secondary">
                                                {article.publication_year} | {new Date(article.published_date).toLocaleDateString()}
                                            </Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            <BookIcon sx={{ color: 'grey.600', fontSize: 20 }} />
                                            <Typography variant="body2" color="text.secondary">
                                                {article.journal || 'Unknown Journal'}
                                            </Typography>
                                        </Box>
                                        <Chip
                                            label={article.category || 'Uncategorized'}
                                            color="primary"
                                            size="small"
                                            sx={{
                                                fontWeight: 'medium',
                                                bgcolor: '#dbeafe',
                                                color: '#1e40af',
                                                '&:hover': { bgcolor: '#bfdbfe' },
                                            }}
                                        />
                                        <Typography
                                            variant="body2"
                                            color="text.secondary"
                                            sx={{
                                                flexGrow: 1,
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                display: '-webkit-box',
                                                WebkitLineClamp: 3,
                                                WebkitBoxOrient: 'vertical',
                                                lineHeight: 1.6,
                                            }}
                                        >
                                            {article.abstract || 'No abstract available.'}
                                        </Typography>
                                        <Box sx={{ display: 'flex', gap: 1.5, mt: 'auto' }}>
                                            <Button
                                                variant="outlined"
                                                size="small"
                                                startIcon={<LinkIcon />}
                                                href={article.doi || '#'}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                sx={{
                                                    textTransform: 'none',
                                                    borderColor: '#1e40af',
                                                    color: '#1e40af',
                                                    '&:hover': { bgcolor: '#dbeafe', borderColor: '#1e3a8a' },
                                                }}
                                            >
                                                DOI
                                            </Button>
                                            <Button
                                                variant="contained"
                                                size="small"
                                                startIcon={<LinkIcon />}
                                                href={article.url || '#'}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                sx={{
                                                    textTransform: 'none',
                                                    bgcolor: '#1e40af',
                                                    '&:hover': { bgcolor: '#1e3a8a' },
                                                }}
                                            >
                                                Read Article
                                            </Button>
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))
                    )}
                </Grid>
                {totalPages > 1 && !searchQuery && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}>
                        <Pagination
                            count={totalPages}
                            page={page}
                            onChange={handlePageChange}
                            color="primary"
                            size="large"
                            sx={{
                                '& .MuiPaginationItem-root': {
                                    fontSize: '1.1rem',
                                    '&:hover': { bgcolor: '#dbeafe' },
                                    '&.Mui-selected': { bgcolor: '#1e40af', color: 'white' },
                                },
                            }}
                        />
                    </Box>
                )}
            </Container>
        </Box>
    );
};

export default Utilities;