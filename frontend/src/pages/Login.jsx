import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Chip, Paper, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../auth';
import { errorText } from '../api';

const DEMO = [
  { label: 'Admin demo', u: 'admin', p: 'Admin@123' },
  { label: 'Reception demo', u: 'reception', p: 'Reception@123' },
];

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      await login(form.username.trim(), form.password);
      nav('/');
    } catch (ex) {
      setErr(ex.response?.status === 401 ? 'Wrong username or password.' : errorText(ex));
    } finally { setBusy(false); }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: { md: '1.1fr 1fr' } }}>
      <Box sx={{
        display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'center', p: 8,
        color: '#fff', background: 'linear-gradient(140deg,#0b3b37 0%,#0f766e 60%,#14b8a6 100%)',
      }}>
        <Box component="img" src="/favicon.svg" sx={{ width: 56, mb: 3 }} />
        <Typography sx={{ fontSize: 40, fontWeight: 800, lineHeight: 1.15 }}>
          Run your clinic&apos;s front desk<br />in one simple screen.
        </Typography>
        <Typography sx={{ mt: 2, opacity: 0.85, maxWidth: 460 }}>
          Patient registration, token-based appointments, billing with printable invoices and a live revenue dashboard.
        </Typography>
      </Box>
      <Box sx={{ display: 'grid', placeItems: 'center', p: 3 }}>
        <Paper component="form" onSubmit={submit} sx={{ p: 4, width: '100%', maxWidth: 380 }}>
          <Typography variant="h5">Sign in</Typography>
          <Typography sx={{ color: 'text.secondary', fontSize: 14, mb: 3 }}>Welcome back to ClinicDesk</Typography>
          <Stack spacing={2}>
            {err && <Alert severity="error">{err}</Alert>}
            <TextField label="Username" autoFocus required value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })} />
            <TextField label="Password" type="password" required value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <Button type="submit" variant="contained" size="large" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'center' }}>
              {DEMO.map((d) => (
                <Chip key={d.u} label={d.label} variant="outlined" onClick={() => setForm({ username: d.u, password: d.p })} />
              ))}
            </Stack>
          </Stack>
        </Paper>
      </Box>
    </Box>
  );
}
