import { createTheme } from '@mui/material/styles';
import palette from './palette';
import typography from './typography';
import breakpoints from './breakpoints';
import shadows from './shadows';
import components from './components';
import { colors, spacing, radii, elevation, layout } from './tokens';

/**
 * The single source of truth for visual style across MediMart.
 * MUI v7 `createTheme` with a clinical teal palette, Plus Jakarta Sans + Inter
 * typography, and component-level overrides.
 */
const theme = createTheme({
    palette,
    typography,
    breakpoints,
    shadows,
    components,
    shape: {
        borderRadius: radii.md,
    },
    // These values are exposed at the theme root for consumers that cannot
    // import the token module directly. MUI's standard `spacing` API remains
    // untouched so existing `theme.spacing(...)` calls keep working.
    colors,
    spacingTokens: spacing,
    radii,
    elevation,
    layout,
});

export default theme;
