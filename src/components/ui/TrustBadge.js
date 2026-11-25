import React from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import useReducedMotion from '../../Hooks/useReducedMotion';
import { fadeInUp } from '../../theme/motion';

/**
 * A single trust signal shown in the hero (e.g. "Licensed Pharmacy").
 */
const TrustBadge = ({ icon: Icon, label, detail, delay = 0 }) => {
    const prefersReducedMotion = useReducedMotion();

    return (
        <motion.div
            {...fadeInUp(prefersReducedMotion)}
            transition={{ duration: prefersReducedMotion ? 0 : 0.35, delay: prefersReducedMotion ? 0 : delay }}
            style={{ flex: '1 1 160px', minWidth: 150 }}
        >
            <Paper
                variant="outlined"
                sx={{
                    p: 1.5,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.25,
                    height: '100%',
                    bgcolor: 'rgba(255, 255, 255, 0.75)',
                    backdropFilter: 'blur(6px)',
                    borderColor: 'rgba(15, 118, 110, 0.16)',
                }}
            >
                <Box
                    sx={{
                        display: 'grid',
                        placeItems: 'center',
                        width: 40,
                        height: 40,
                        borderRadius: 2.5,
                        bgcolor: 'rgba(15, 118, 110, 0.1)',
                        color: 'primary.main',
                        flexShrink: 0,
                    }}
                >
                    {Icon && <Icon fontSize="small" />}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                        {label}
                    </Typography>
                    {detail && (
                        <Typography variant="caption" color="text.secondary" noWrap>
                            {detail}
                        </Typography>
                    )}
                </Box>
            </Paper>
        </motion.div>
    );
};

export default TrustBadge;
