import React from 'react';
import { Box, Button, Container, Stack, Typography } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { Link } from 'react-router-dom';

/** Shared homepage section framing, with an optional catalogue/directory link. */
const HomepageSection = ({
    id,
    eyebrow,
    title,
    description,
    actionLabel,
    actionTo,
    tone = 'default',
    children,
}) => {
    const titleId = `${id}-title`;

    return (
        <Box
            component="section"
            id={id}
            aria-labelledby={titleId}
            sx={{
                py: { xs: 5, md: 7 },
                bgcolor: tone === 'paper' ? 'background.paper' : 'background.default',
                scrollMarginTop: { xs: 10, md: 18 },
            }}
        >
            <Container maxWidth="lg">
                <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={2}
                    alignItems={{ xs: 'flex-start', sm: 'flex-end' }}
                    justifyContent="space-between"
                    sx={{ mb: { xs: 3, md: 4 } }}
                >
                    <Box sx={{ maxWidth: 680 }}>
                        {eyebrow && (
                            <Typography variant="overline" color="primary.main" sx={{ display: 'block', mb: 0.25 }}>
                                {eyebrow}
                            </Typography>
                        )}
                        <Typography
                            component="h2"
                            id={titleId}
                            variant="h3"
                            sx={{ fontSize: { xs: '1.75rem', md: '2rem' }, color: 'text.primary' }}
                        >
                            {title}
                        </Typography>
                        {description && (
                            <Typography color="text.secondary" sx={{ mt: 1, maxWidth: 620 }}>
                                {description}
                            </Typography>
                        )}
                    </Box>
                    {actionLabel && actionTo && (
                        <Button
                            component={Link}
                            to={actionTo}
                            endIcon={<ArrowForwardIcon />}
                            sx={{ flexShrink: 0, px: 0, minWidth: 0 }}
                        >
                            {actionLabel}
                        </Button>
                    )}
                </Stack>
                {children}
            </Container>
        </Box>
    );
};

export default HomepageSection;
