/**
 * Shared Framer Motion variants.
 * Every variant respects `prefers-reduced-motion`: transforms and staggering are
 * dropped and only a simple opacity fade remains.
 */

export const fadeIn = (reduced) => ({
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    transition: { duration: reduced ? 0 : 0.25, ease: 'easeOut' },
});

export const fadeInUp = (reduced) => ({
    initial: { opacity: 0, y: reduced ? 0 : 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduced ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] },
});

export const scaleIn = (reduced) => ({
    initial: { opacity: 0, scale: reduced ? 1 : 0.96 },
    animate: { opacity: 1, scale: 1 },
    transition: { duration: reduced ? 0 : 0.25, ease: 'easeOut' },
});

/** Container variant that staggers its children (used for card grids). */
export const staggerContainer = (reduced) => ({
    hidden: { opacity: 1 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: reduced ? 0 : 0.06,
            delayChildren: reduced ? 0 : 0.05,
        },
    },
});

/** Child variant used inside a `staggerContainer`. */
export const staggerItem = (reduced) => ({
    hidden: { opacity: 0, y: reduced ? 0 : 20 },
    show: {
        opacity: 1,
        y: 0,
        transition: { duration: reduced ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] },
    },
});

/** Page-level route transition. */
export const pageTransition = (reduced) => ({
    initial: { opacity: 0, y: reduced ? 0 : 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: reduced ? 0 : -8 },
    transition: { duration: reduced ? 0 : 0.22, ease: 'easeOut' },
});

/** Modal / drawer enter-exit. */
export const modalTransition = (reduced) => ({
    initial: { opacity: 0, scale: reduced ? 1 : 0.96, y: reduced ? 0 : 12 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: reduced ? 1 : 0.97, y: reduced ? 0 : 8 },
    transition: { duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] },
});

/** Interactive feedback for buttons and tappable cards. */
export const tapScale = (reduced) => ({
    whileHover: reduced ? undefined : { scale: 1.02 },
    whileTap: reduced ? undefined : { scale: 0.97 },
});

/** Shimmering skeleton loader. */
export const shimmer = (reduced) => ({
    animate: reduced
        ? { opacity: 0.6 }
        : { opacity: [0.4, 0.85, 0.4] },
    transition: reduced
        ? { duration: 0 }
        : { repeat: Infinity, duration: 1.4, ease: 'easeInOut' },
});
