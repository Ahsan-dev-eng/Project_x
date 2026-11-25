import React from 'react';
import { motion } from 'framer-motion';
import useReducedMotion from '../../Hooks/useReducedMotion';
import { pageTransition } from '../../theme/motion';

/**
 * Animates a page as it enters the router. Paired with AnimatePresence in App.js.
 */
const PageTransition = ({ children }) => {
    const prefersReducedMotion = useReducedMotion();

    return (
        <motion.div {...pageTransition(prefersReducedMotion)}>
            {children}
        </motion.div>
    );
};

export default PageTransition;
