import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AppBar, Avatar, Box, Chip, Drawer, IconButton, List, ListItemButton, ListItemIcon,
  ListItemText, Toolbar, Tooltip, Typography, useMediaQuery,
} from '@mui/material';
import { useState } from 'react';
import DashboardIcon from '@mui/icons-material/SpaceDashboardOutlined';
import PeopleIcon from '@mui/icons-material/PeopleAltOutlined';
import EventIcon from '@mui/icons-material/EventNoteOutlined';
import ReceiptIcon from '@mui/icons-material/ReceiptLongOutlined';
import AddCardIcon from '@mui/icons-material/PostAddOutlined';
import SettingsIcon from '@mui/icons-material/TuneOutlined';
import LogoutIcon from '@mui/icons-material/LogoutOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import { useAuth } from '../auth';

const W = 232;
const NAV = [
  { to: '/', label: 'Dashboard', icon: <DashboardIcon /> },
  { to: '/appointments', label: 'Appointments', icon: <EventIcon /> },
  { to: '/patients', label: 'Patients', icon: <PeopleIcon /> },
  { to: '/billing/new', label: 'New Bill', icon: <AddCardIcon /> },
  { to: '/bills', label: 'Bills', icon: <ReceiptIcon /> },
  { to: '/masters', label: 'Doctors & Services', icon: <SettingsIcon />, admin: true },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const wide = useMediaQuery('(min-width:900px)');
  const [open, setOpen] = useState(false);

  const menu = (
    <Box sx={{ width: W, display: 'flex', flexDirection: 'column', height: '100%', bgcolor: '#0b3b37', color: '#e6fffb' }}>
      <Box sx={{ px: 2.5, py: 2.5, display: 'flex', alignItems: 'center', gap: 1.2 }}>
        <Box component="img" src="/favicon.svg" sx={{ width: 32 }} />
        <Typography sx={{ fontWeight: 800, fontSize: 19 }}>ClinicDesk</Typography>
      </Box>
      <List sx={{ px: 1.2, flex: 1 }}>
        {NAV.filter((n) => !n.admin || user.role === 'ADMIN').map((n) => (
          <ListItemButton
            key={n.to} component={NavLink} to={n.to} end={n.to === '/'} onClick={() => setOpen(false)}
            sx={{
              borderRadius: 2, mb: 0.5, color: '#b7d9d4',
              '&.active': { bgcolor: 'rgba(255,255,255,0.12)', color: '#fff' },
            }}
          >
            <ListItemIcon sx={{ color: 'inherit', minWidth: 38 }}>{n.icon}</ListItemIcon>
            <ListItemText primary={n.label} slotProps={{ primary: { sx: { fontSize: 14, fontWeight: 600 } } }} />
          </ListItemButton>
        ))}
      </List>
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.2, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
        <Avatar sx={{ width: 34, height: 34, bgcolor: '#14b8a6', fontSize: 15 }}>{user.name[0]}</Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 13, fontWeight: 700 }}>{user.name}</Typography>
          <Typography sx={{ fontSize: 11, color: '#8fbcb5' }}>{user.role === 'ADMIN' ? 'Administrator' : 'Reception'}</Typography>
        </Box>
        <Tooltip title="Logout">
          <IconButton size="small" sx={{ color: '#b7d9d4' }} onClick={() => { logout(); nav('/login'); }}>
            <LogoutIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {wide ? (
        <Drawer variant="permanent" sx={{ width: W, '& .MuiDrawer-paper': { width: W, border: 'none' } }}>{menu}</Drawer>
      ) : (
        <>
          <AppBar position="fixed" sx={{ bgcolor: '#0b3b37' }} className="no-print">
            <Toolbar>
              <IconButton color="inherit" onClick={() => setOpen(true)}><MenuIcon /></IconButton>
              <Typography sx={{ fontWeight: 800, ml: 1 }}>ClinicDesk</Typography>
              <Chip size="small" label={user.role} sx={{ ml: 'auto', color: '#fff', bgcolor: 'rgba(255,255,255,.15)' }} />
            </Toolbar>
          </AppBar>
          <Drawer open={open} onClose={() => setOpen(false)} sx={{ '& .MuiDrawer-paper': { border: 'none' } }}>{menu}</Drawer>
        </>
      )}
      <Box component="main" sx={{ flex: 1, minWidth: 0, p: { xs: 2, md: 3.5 }, pt: { xs: 10, md: 3.5 } }}>
        <Outlet />
      </Box>
    </Box>
  );
}
