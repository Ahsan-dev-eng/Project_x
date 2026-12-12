import { colors } from './tokens';

/**
 * Clinical teal palette for a trustworthy healthcare + e-commerce feel.
 * Values are centralised here so every surface (web, print, email) stays consistent.
 */
const palette = {
    mode: 'light',
    primary: {
        main: colors.brandDark,
        light: colors.accent,
        dark: colors.brandDarker,
        contrastText: colors.surface,
    },
    secondary: {
        main: colors.accent,
        light: '#5EEAD4',
        dark: colors.brandDark,
        contrastText: '#062F2D',
    },
    background: {
        default: colors.page,
        paper: colors.surface,
    },
    text: {
        primary: colors.textPrimary,
        secondary: colors.textSecondary,
        disabled: colors.textDisabled,
    },
    success: {
        main: colors.success,
        light: colors.successLight,
        dark: colors.successDark,
        contrastText: '#FFFFFF',
    },
    error: {
        main: colors.error,
        light: colors.errorLight,
        dark: colors.errorDark,
        contrastText: '#FFFFFF',
    },
    warning: {
        main: colors.warning,
        light: colors.warningLight,
        dark: colors.warningDark,
        contrastText: '#FFFFFF',
    },
    info: {
        main: colors.info,
        light: colors.infoLight,
        dark: colors.infoDark,
        contrastText: '#FFFFFF',
    },
    divider: colors.border,
};

export default palette;
