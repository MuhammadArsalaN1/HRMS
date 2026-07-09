import { createTheme, ThemeOptions } from '@mui/material/styles';

// Jira/ClickUp-inspired blue & white palette
const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';
const BLUE_LIGHT = '#60A5FA';
const BLUE_SOFT = '#EFF4FF'; // tint used for hovers/active backgrounds

const themeOptions: ThemeOptions = {
  palette: {
    mode: 'light',
    primary: {
      main: BLUE,
      light: BLUE_LIGHT,
      dark: BLUE_DARK,
      contrastText: '#fff',
    },
    secondary: {
      main: '#0EA5E9', // sky blue accent
      light: '#38BDF8',
      dark: '#0284C7',
      contrastText: '#fff',
    },
    success: {
      main: '#16A34A',
      light: '#4ADE80',
      dark: '#15803D',
    },
    error: {
      main: '#DC2626',
      light: '#F87171',
      dark: '#B91C1C',
    },
    warning: {
      main: '#D97706',
      light: '#FBBF24',
      dark: '#B45309',
    },
    info: {
      main: '#0284C7',
      light: '#38BDF8',
      dark: '#075985',
    },
    background: {
      default: '#F4F6FA',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#172B4D', // Jira-esque dark navy-gray
      secondary: '#5E6C84',
      disabled: '#B3BAC5',
    },
    divider: '#DFE4EA',
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontSize: '2.5rem', fontWeight: 700, letterSpacing: '-1px' },
    h2: { fontSize: '2rem', fontWeight: 700, letterSpacing: '-0.5px' },
    h3: { fontSize: '1.75rem', fontWeight: 600 },
    h4: { fontSize: '1.5rem', fontWeight: 700 },
    h5: { fontSize: '1.25rem', fontWeight: 600 },
    h6: { fontSize: '1rem', fontWeight: 600 },
    body1: { fontSize: '1rem', lineHeight: 1.5 },
    body2: { fontSize: '0.875rem', lineHeight: 1.43 },
    button: {
      textTransform: 'none',
      fontWeight: 600,
      fontSize: '0.9rem',
    },
  },
  shape: {
    borderRadius: 14,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          padding: '9px 20px',
          borderRadius: '10px',
          fontWeight: 600,
          transition: 'all 0.15s ease',
        },
        // Subtle raised/tactile look — light gradient + soft shadow that
        // lifts on hover and presses in on click, without full neumorphism.
        containedPrimary: {
          background: `linear-gradient(180deg, ${BLUE_LIGHT} 0%, ${BLUE} 100%)`,
          boxShadow: '0 1px 0 rgba(255,255,255,0.4) inset, 0 2px 4px rgba(37, 99, 235, 0.35)',
          border: `1px solid ${BLUE_DARK}`,
          '&:hover': {
            background: `linear-gradient(180deg, ${BLUE} 0%, ${BLUE_DARK} 100%)`,
            boxShadow: '0 1px 0 rgba(255,255,255,0.4) inset, 0 4px 10px rgba(37, 99, 235, 0.45)',
            transform: 'translateY(-1px)',
          },
          '&:active': {
            boxShadow: '0 2px 6px rgba(37, 99, 235, 0.3) inset',
            transform: 'translateY(0)',
          },
        },
        containedSecondary: {
          background: 'linear-gradient(180deg, #38BDF8 0%, #0EA5E9 100%)',
          boxShadow: '0 1px 0 rgba(255,255,255,0.4) inset, 0 2px 4px rgba(14, 165, 233, 0.35)',
          border: '1px solid #0284C7',
          '&:hover': {
            background: 'linear-gradient(180deg, #0EA5E9 0%, #0284C7 100%)',
            boxShadow: '0 1px 0 rgba(255,255,255,0.4) inset, 0 4px 10px rgba(14, 165, 233, 0.45)',
            transform: 'translateY(-1px)',
          },
          '&:active': {
            boxShadow: '0 2px 6px rgba(14, 165, 233, 0.3) inset',
            transform: 'translateY(0)',
          },
        },
        outlined: {
          borderWidth: '1.5px',
          '&:hover': {
            borderWidth: '1.5px',
            backgroundColor: BLUE_SOFT,
          },
        },
        outlinedPrimary: {
          color: BLUE,
          borderColor: BLUE,
          '&:hover': {
            backgroundColor: BLUE_SOFT,
            borderColor: BLUE_DARK,
          },
        },
        text: {
          '&:hover': {
            backgroundColor: BLUE_SOFT,
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: '10px',
          transition: 'all 0.15s ease',
          '&:hover': {
            backgroundColor: BLUE_SOFT,
          },
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: '10px',
            transition: 'all 0.15s ease',
            '&:hover fieldset': {
              borderColor: BLUE,
            },
            '&.Mui-focused fieldset': {
              borderColor: BLUE,
              boxShadow: `0 0 0 3px ${BLUE_SOFT}`,
            },
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: '16px',
          border: '1px solid #E4E9F2',
          boxShadow: '0 1px 3px rgba(23, 43, 77, 0.08)',
          transition: 'all 0.2s ease',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: '8px',
          fontWeight: 600,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: {
          borderRadius: '14px',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          background: '#FFFFFF',
          color: '#172B4D',
          boxShadow: '0 1px 3px rgba(23, 43, 77, 0.1)',
          borderBottom: '1px solid #E4E9F2',
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontWeight: 700,
          color: '#5E6C84',
          fontSize: '0.78rem',
          textTransform: 'uppercase',
          letterSpacing: '0.03em',
        },
      },
    },
  },
};

export const theme = createTheme(themeOptions);
