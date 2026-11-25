import React from 'react';
import { Box, Container, Skeleton, Stack } from '@mui/material';

/**
 * Skeleton placeholder shown while a lazily-loaded route is being fetched.
 * Mirrors the shape of a typical page so the layout does not jump.
 */
const PageLoader = ({ rows = 3 }) => (
    <Box sx={{ minHeight: '60vh', bgcolor: 'background.default' }}>
        <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
            <Skeleton variant="rounded" width="38%" height={44} sx={{ mb: 1 }} />
            <Skeleton variant="rounded" width="62%" height={22} sx={{ mb: 4 }} />

            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
                    gap: 3,
                }}
            >
                {Array.from({ length: rows }).map((_, index) => (
                    <Box
                        key={index}
                        sx={{
                            borderRadius: 4,
                            border: '1px solid',
                            borderColor: 'divider',
                            bgcolor: 'background.paper',
                            overflow: 'hidden',
                        }}
                    >
                        <Skeleton variant="rectangular" height={150} />
                        <Stack spacing={1} sx={{ p: 2 }}>
                            <Skeleton variant="rounded" width="75%" height={22} />
                            <Skeleton variant="rounded" width="55%" height={18} />
                            <Skeleton variant="rounded" width="40%" height={26} />
                        </Stack>
                    </Box>
                ))}
            </Box>
        </Container>
    </Box>
);

export default PageLoader;
