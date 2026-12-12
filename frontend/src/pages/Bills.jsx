import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, Paper, Snackbar,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Tooltip,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import PrintIcon from '@mui/icons-material/PrintOutlined';
import CancelIcon from '@mui/icons-material/BlockOutlined';
import AddIcon from '@mui/icons-material/Add';
import api, { errorText, money, today } from '../api';
import { useAuth } from '../auth';
import PageHeader from '../components/PageHeader';
import StatusChip from '../components/StatusChip';

export default function Bills() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [rows, setRows] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [cancel, setCancel] = useState(null);
  const [reason, setReason] = useState('');
  const [toast, setToast] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    api.get('/bills/', { params: { page: page + 1, search, from, to } })
      .then((r) => { setRows(r.data.results); setCount(r.data.count); setErr(''); })
      .catch((e) => setErr(errorText(e)));
  }, [page, search, from, to]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const total = rows.filter((r) => r.status === 'PAID').reduce((t, r) => t + Number(r.total), 0);

  const doCancel = async () => {
    try {
      await api.post(`/bills/${cancel.id}/cancel/`, { reason });
      setToast(`${cancel.bill_no} cancelled`); setCancel(null); setReason(''); load();
    } catch (ex) { setToast(errorText(ex)); }
  };

  return (
    <>
      <PageHeader title="Bills" subtitle={`${count} bills · ${money(total)} collected on this page`}
        action={<Button variant="contained" startIcon={<AddIcon />} onClick={() => nav('/billing/new')}>New bill</Button>} />
      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
      <Paper>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ p: 2 }}>
          <TextField placeholder="Bill no, patient or UHID" value={search} sx={{ minWidth: 280 }}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }} />
          <TextField type="date" label="From" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="date" label="To" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} slotProps={{ inputLabel: { shrink: true } }} />
        </Stack>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Bill no</TableCell><TableCell>Date</TableCell><TableCell>Patient</TableCell>
                <TableCell>Mode</TableCell><TableCell align="right">Total</TableCell><TableCell>Status</TableCell><TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((b) => (
                <TableRow key={b.id} hover sx={{ opacity: b.status === 'CANCELLED' ? 0.6 : 1 }}>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{b.bill_no}</TableCell>
                  <TableCell>{new Date(b.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</TableCell>
                  <TableCell>{b.patient_name} <span style={{ color: '#6b7280', fontSize: 12 }}>({b.patient_uhid})</span></TableCell>
                  <TableCell>{b.payment_mode}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>{money(b.total)}</TableCell>
                  <TableCell><StatusChip status={b.status} /></TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title="Print"><IconButton size="small" onClick={() => nav(`/bills/${b.id}/print`)}><PrintIcon fontSize="small" /></IconButton></Tooltip>
                    {user.role === 'ADMIN' && b.status === 'PAID' && (
                      <Tooltip title="Cancel bill"><IconButton size="small" color="error" onClick={() => setCancel(b)}><CancelIcon fontSize="small" /></IconButton></Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow><TableCell colSpan={7} align="center" sx={{ py: 5, color: 'text.secondary' }}>No bills in this range.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination component="div" count={count} page={page} rowsPerPage={20} rowsPerPageOptions={[20]}
          onPageChange={(_, p) => setPage(p)} />
      </Paper>
      <Dialog open={!!cancel} onClose={() => setCancel(null)} fullWidth maxWidth="xs">
        <DialogTitle>Cancel {cancel?.bill_no}?</DialogTitle>
        <DialogContent>
          <TextField label="Reason" required fullWidth autoFocus sx={{ mt: 1 }} value={reason} onChange={(e) => setReason(e.target.value)} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setCancel(null)}>Keep bill</Button>
          <Button color="error" variant="contained" disabled={!reason.trim()} onClick={doCancel}>Cancel bill</Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={!!toast} autoHideDuration={3000} onClose={() => setToast('')} message={toast} />
    </>
  );
}
