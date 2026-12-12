import { Box, Typography } from '@mui/material';

export default function PageHeader({ title, subtitle, action }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3, flexWrap: 'wrap' }}>
      <Box sx={{ flex: 1 }}>
        <Typography variant="h5">{title}</Typography>
        {subtitle && <Typography sx={{ color: 'text.secondary', fontSize: 14 }}>{subtitle}</Typography>}
      </Box>
      {action}
    </Box>
  );
}
