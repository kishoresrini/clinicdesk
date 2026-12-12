import { createTheme } from '@mui/material/styles';

export default createTheme({
  palette: {
    primary: { main: '#0f766e' },
    secondary: { main: '#6366f1' },
    background: { default: '#f6f8fa' },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Plus Jakarta Sans Variable", system-ui, sans-serif',
    h5: { fontWeight: 700 },
    h6: { fontWeight: 700 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { border: '1px solid #e5e7eb' } } },
    MuiAppBar: { styleOverrides: { root: { border: 'none' } } },
    MuiTableCell: { styleOverrides: { head: { fontWeight: 700, background: '#f9fafb' } } },
    MuiTextField: { defaultProps: { size: 'small' } },
  },
});
