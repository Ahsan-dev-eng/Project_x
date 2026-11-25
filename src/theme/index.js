import { createTheme } from '@mui/material/styles';
import palette from './palette';
import typography from './typography';
import breakpoints from './breakpoints';
import shadows from './shadows';
import components from './components';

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
        borderRadius: 12,
    },
});

export default theme;
