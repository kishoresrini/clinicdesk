import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, MenuItem, Paper, Snackbar,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, ToggleButton,
  ToggleButtonGroup, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import api, { errorText, today } from '../api';
import PageHeader from '../components/PageHeader';
import PatientPicker from '../components/PatientPicker';
import PatientDialog from '../components/PatientDialog';
import StatusChip from '../components/StatusChip';

function BookDialog({ initialPatient, date, doctors, onClose, onBooked }) {
  const [patient, setPatient] = useState(initialPatient || null);
  const [doctor, setDoctor] = useState('');
  const [day, setDay] = useState(date < today() ? today() : date);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [newPatient, setNewPatient] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (!patient) { setErr('Pick a patient.'); return; }
    setBusy(true); setErr('');
    try {
      const r = await api.post('/appointments/', { patient: patient.id, doctor, date: day, reason });
      onBooked(r.data);
    } catch (ex) { setErr(errorText(ex)); } finally { setBusy(false); }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <form onSubmit={save}>
        <DialogTitle>Book appointment</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {err && <Alert severity="error">{err}</Alert>}
            <PatientPicker value={patient} onChange={setPatient} autoFocus={!initialPatient} />
            <Link component="button" type="button" onClick={() => setNewPatient(true)} sx={{ alignSelf: 'flex-start', fontSize: 13 }}>
              + New patient
            </Link>
            <TextField select label="Doctor" required value={doctor} onChange={(e) => setDoctor(e.target.value)}>
              {doctors.map((d) => (
                <MenuItem key={d.id} value={d.id}>{d.name} — {d.specialization}</MenuItem>
              ))}
            </TextField>
            <TextField label="Date" type="date" required value={day} onChange={(e) => setDay(e.target.value)}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today() } }} />
            <TextField label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 255 } }} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={busy}>Book & get token</Button>
        </DialogActions>
      </form>
      {newPatient && (
        <PatientDialog open onClose={() => setNewPatient(false)} onSaved={(p) => { setPatient(p); setNewPatient(false); }} />
      )}
    </Dialog>
  );
}

const NEXT = {
  BOOKED: [['CHECKED_IN', 'Check in', 'primary'], ['CANCELLED', 'Cancel', 'error']],
  CHECKED_IN: [['COMPLETED', 'Complete', 'success'], ['CANCELLED', 'Cancel', 'error']],
};

export default function Appointments() {
  const nav = useNavigate();
  const loc = useLocation();
  const [date, setDate] = useState(today());
  const [doctor, setDoctor] = useState('');
  const [statusF, setStatusF] = useState('ALL');
  const [rows, setRows] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [book, setBook] = useState(loc.state?.bookFor ? { patient: loc.state.bookFor } : null);
  const [toast, setToast] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => { api.get('/doctors/', { params: { active: 1 } }).then((r) => setDoctors(r.data)); }, []);

  const load = useCallback(() => {
    api.get('/appointments/', { params: { date, doctor: doctor || undefined } })
      .then((r) => { setRows(r.data); setErr(''); }).catch((e) => setErr(errorText(e)));
  }, [date, doctor]);
  useEffect(load, [load]);

  const move = async (a, status) => {
    try {
      await api.post(`/appointments/${a.id}/status/`, { status });
      load();
    } catch (ex) { setToast(errorText(ex)); }
  };

  const shown = statusF === 'ALL' ? rows : rows.filter((r) => r.status === statusF);
  const counts = rows.reduce((m, r) => ({ ...m, [r.status]: (m[r.status] || 0) + 1 }), {});

  return (
    <>
      <PageHeader
        title="Appointments" subtitle="Token queue per doctor"
        action={<Button variant="contained" startIcon={<AddIcon />} onClick={() => setBook({ patient: null })}>Book appointment</Button>}
      />
      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
      <Paper>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ p: 2, alignItems: { md: 'center' } }}>
          <TextField type="date" label="Date" value={date} onChange={(e) => setDate(e.target.value || today())}
            slotProps={{ inputLabel: { shrink: true } }} />
          <TextField select label="Doctor" value={doctor} onChange={(e) => setDoctor(e.target.value)} sx={{ minWidth: 220 }}>
            <MenuItem value="">All doctors</MenuItem>
            {doctors.map((d) => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
          </TextField>
          <ToggleButtonGroup size="small" exclusive value={statusF} onChange={(_, v) => v && setStatusF(v)} sx={{ flexWrap: 'wrap' }}>
            <ToggleButton value="ALL">All ({rows.length})</ToggleButton>
            <ToggleButton value="BOOKED">Booked ({counts.BOOKED || 0})</ToggleButton>
            <ToggleButton value="CHECKED_IN">Waiting ({counts.CHECKED_IN || 0})</ToggleButton>
            <ToggleButton value="COMPLETED">Done ({counts.COMPLETED || 0})</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Token</TableCell><TableCell>Patient</TableCell><TableCell>Doctor</TableCell>
                <TableCell>Reason</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((a) => (
                <TableRow key={a.id} hover>
                  <TableCell>
                    <Box sx={{ width: 36, height: 36, borderRadius: 2, display: 'grid', placeItems: 'center', fontWeight: 800,
                      bgcolor: a.status === 'CHECKED_IN' ? '#fef3c7' : '#ecfdf5', color: '#0b3b37' }}>{a.token_no}</Box>
                  </TableCell>
                  <TableCell>
                    <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{a.patient_name}</Typography>
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{a.patient_uhid} · {a.patient_phone}</Typography>
                  </TableCell>
                  <TableCell>{a.doctor_name}</TableCell>
                  <TableCell>{a.reason || '—'}</TableCell>
                  <TableCell><StatusChip status={a.status} /></TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
                      {(NEXT[a.status] || []).map(([s, label, color]) => (
                        <Button key={s} size="small" color={color} variant={s === 'CANCELLED' ? 'text' : 'outlined'} onClick={() => move(a, s)}>
                          {label}
                        </Button>
                      ))}
                      {a.status !== 'CANCELLED' && (a.is_billed
                        ? <Button size="small" disabled>Billed</Button>
                        : <Button size="small" variant="contained" onClick={() => nav('/billing/new', { state: { appointment: a } })}>Bill</Button>)}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {shown.length === 0 && (
                <TableRow><TableCell colSpan={6} align="center" sx={{ py: 5, color: 'text.secondary' }}>No appointments for this day.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
      {book && (
        <BookDialog
          initialPatient={book.patient} date={date} doctors={doctors} onClose={() => setBook(null)}
          onBooked={(a) => { setBook(null); setToast(`Token ${a.token_no} booked for ${a.patient_name} with ${a.doctor_name}`); setDate(a.date); load(); }}
        />
      )}
      <Snackbar open={!!toast} autoHideDuration={3500} onClose={() => setToast('')} message={toast} />
    </>
  );
}
