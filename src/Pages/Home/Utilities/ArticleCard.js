import React from 'react';
import { Box, Button, Card, CardContent, CardMedia, Chip, Stack, Typography } from '@mui/material';
import BookIcon from '@mui/icons-material/Book';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import PersonIcon from '@mui/icons-material/Person';
import LinkIcon from '@mui/icons-material/Link';

const ArticleMetadata = ({ icon: Icon, children }) => (
    <Stack direction="row" spacing={0.75} alignItems="flex-start">
        <Icon aria-hidden="true" sx={{ color: 'text.secondary', fontSize: 18, mt: 0.2, flexShrink: 0 }} />
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {children}
        </Typography>
    </Stack>
);

const ArticleCard = ({ article }) => {
    const parsedDate = article.published_date ? new Date(article.published_date) : null;
    const publishedDate = parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toLocaleDateString()
        : '';
    const publication = [article.publication_year, publishedDate].filter(Boolean).join(' | ');

    return (
        <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {article.image_url && (
                <CardMedia
                    component="img"
                    height="160"
                    image={article.image_url}
                    alt={article.title}
                    loading="lazy"
                    sx={{ objectFit: 'cover', borderBottom: '1px solid', borderColor: 'divider' }}
                />
            )}
            <CardContent sx={{ p: 2.5, flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                <Chip
                    label={article.category || 'Uncategorized'}
                    color="primary"
                    size="small"
                    variant="outlined"
                    sx={{ alignSelf: 'flex-start' }}
                />
                <Typography component="h3" variant="h6" sx={{ fontSize: '1.05rem', lineHeight: 1.4 }}>
                    {article.title}
                </Typography>
                <ArticleMetadata icon={PersonIcon}>
                    {article.authors?.join(', ') || 'Unknown Author'}
                </ArticleMetadata>
                {publication && (
                    <ArticleMetadata icon={CalendarTodayIcon}>{publication}</ArticleMetadata>
                )}
                <ArticleMetadata icon={BookIcon}>
                    {article.journal || 'Unknown Journal'}
                </ArticleMetadata>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                        flexGrow: 1,
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                    }}
                >
                    {article.abstract || 'No abstract available.'}
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 'auto', pt: 1 }}>
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={<LinkIcon />}
                        href={article.doi || undefined}
                        target={article.doi ? '_blank' : undefined}
                        rel={article.doi ? 'noopener noreferrer' : undefined}
                        disabled={!article.doi}
                    >
                        DOI
                    </Button>
                    <Button
                        variant="contained"
                        size="small"
                        startIcon={<LinkIcon />}
                        href={article.url || undefined}
                        target={article.url ? '_blank' : undefined}
                        rel={article.url ? 'noopener noreferrer' : undefined}
                        disabled={!article.url}
                    >
                        Read Article
                    </Button>
                </Box>
            </CardContent>
        </Card>
    );
};

export default ArticleCard;
