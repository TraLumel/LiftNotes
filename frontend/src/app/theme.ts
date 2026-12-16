import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  palette: {
    primary: {
      main: '#126448',
      light: '#e2f3eb',
      dark: '#104e3b',
    },
    background: {
      default: '#f5f7f6',
      paper: '#ffffff',
    },
    text: {
      primary: '#192a26',
      secondary: '#596b64',
    },
    divider: '#dfe6e2',
  },
  typography: {
    fontFamily: '"Segoe UI", system-ui, sans-serif',
    button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0 },
  },
  shape: { borderRadius: 9 },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
  },
})
