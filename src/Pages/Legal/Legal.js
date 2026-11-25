import React from 'react';
import { Box, Container, Typography } from '@mui/material';

const content = {
    terms: {
        title: 'Terms & Conditions',
        body: 'Use MediMart only for lawful purposes and only in accordance with the information provided by our pharmacy and healthcare professionals.',
    },
    privacy: {
        title: 'Privacy Policy',
        body: 'MediMart uses account and order information to provide its services. Keep account credentials private and contact us if you suspect unauthorized access.',
    },
    disclaimer: {
        title: 'Medical Disclaimer',
        body: 'Information provided by MediMart is for general informational purposes and does not replace professional medical advice, diagnosis, or treatment.',
    },
};

const Legal = ({ type }) => {
    const page = content[type] || content.disclaimer;

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: '#f8fafc', py: 8 }}>
            <Container maxWidth="md">
                <Typography variant="h4" sx={{ mb: 3, color: 'primary.main' }}>
                    {page.title}
                </Typography>
                <Typography variant="body1" sx={{ lineHeight: 1.8 }}>
                    {page.body}
                </Typography>
            </Container>
        </Box>
    );
};

export default Legal;
