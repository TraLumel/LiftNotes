import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  palette: {
    primary: {
      main: '#28533f',
      light: '#e0efdc',
      dark: '#264332',
    },
    background: {
      default: '#fbfbf8',
      paper: '#ffffff',
    },
    text: {
      primary: '#202720',
      secondary: '#526053',
    },
    divider: '#dce3da',
  },
  typography: {
    fontFamily: 'system-ui, sans-serif',
    button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0 },
  },
  shape: { borderRadius: 7 },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
  },
})
