import React from 'react';
import { Box, Card, CardActionArea, Typography } from '@mui/material';
import HealingIcon from '@mui/icons-material/Healing';
import VaccinesIcon from '@mui/icons-material/Vaccines';
import MedicationIcon from '@mui/icons-material/Medication';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import { Link } from 'react-router-dom';
import { MEDICINE_CATEGORIES } from '../Shared/medicineCategories';
import HomepageSection from './HomepageSection';

const categoryIcons = {
    'Pain Relief': HealingIcon,
    Antibiotics: VaccinesIcon,
    Antacids: MedicationIcon,
    Others: MoreHorizIcon,
};

const MedicineCategories = () => (
    <HomepageSection
        id="medicine-categories"
        eyebrow="Medicine catalogue"
        title="Shop by category"
        description="Browse the existing medicine catalogue by category."
    >
        <Box
            sx={{
                display: 'grid',
                gridTemplateColumns: {
                    xs: 'repeat(2, minmax(0, 1fr))',
                    md: 'repeat(4, minmax(0, 1fr))',
                },
                gap: { xs: 1.5, sm: 2 },
            }}
        >
            {MEDICINE_CATEGORIES.map((category) => {
                const Icon = categoryIcons[category];
                return (
                    <Card key={category} sx={{ minWidth: 0 }}>
                        <CardActionArea
                            component={Link}
                            to={`/explore?category=${encodeURIComponent(category)}`}
                            aria-label={`Browse ${category} medicines`}
                            sx={{
                                height: '100%',
                                p: { xs: 2, sm: 2.5 },
                                display: 'flex',
                                flexDirection: { xs: 'column', md: 'row' },
                                alignItems: { xs: 'flex-start', md: 'center' },
                                justifyContent: 'flex-start',
                                gap: 1.5,
                            }}
                        >
                            <Box
                                aria-hidden="true"
                                sx={{
                                    display: 'grid',
                                    placeItems: 'center',
                                    width: 44,
                                    height: 44,
                                    flexShrink: 0,
                                    borderRadius: 2,
                                    color: 'primary.dark',
                                    bgcolor: 'secondary.light',
                                }}
                            >
                                <Icon />
                            </Box>
                            <Typography component="span" variant="subtitle1" sx={{ fontWeight: 700 }}>
                                {category}
                            </Typography>
                        </CardActionArea>
                    </Card>
                );
            })}
        </Box>
    </HomepageSection>
);

export default MedicineCategories;
