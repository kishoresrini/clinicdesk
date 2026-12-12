import { useState } from 'react';
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField,
} from '@mui/material';
import api, { errorText } from '../api';

const EMPTY = { name: '', gender: '', age: '', phone: '', address: '' };

/** Add (patient = null) or edit a patient. Calls onSaved(patient). */
export default function PatientDialog({ open, patient, onClose, onSaved }) {
  const [form, setForm] = useState(patient || EMPTY);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const phoneBad = form.phone && !/^[6-9]\d{9}$/.test(form.phone);
  const ageBad = form.age !== '' && (Number(form.age) < 0 || Number(form.age) > 120);

  const save = async (e) => {
    e.preventDefault();
    if (phoneBad || ageBad) return;
    setBusy(true); setErr('');
    try {
      const body = { ...form, name: form.name.trim(), age: Number(form.age) };
      const r = patient ? await api.patch(`/patients/${patient.id}/`, body) : await api.post('/patients/', body);
      onSaved(r.data);
    } catch (ex) { setErr(errorText(ex)); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={save}>
        <DialogTitle>{patient ? `Edit ${patient.uhid}` : 'Register patient'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {err && <Alert severity="error">{err}</Alert>}
            <TextField label="Full name" required autoFocus value={form.name} onChange={set('name')}
              slotProps={{ htmlInput: { maxLength: 120 } }} />
            <Stack direction="row" spacing={2}>
              <TextField select label="Gender" required value={form.gender} onChange={set('gender')} sx={{ flex: 1 }}>
                <MenuItem value="M">Male</MenuItem><MenuItem value="F">Female</MenuItem><MenuItem value="O">Other</MenuItem>
              </TextField>
              <TextField label="Age" required type="number" value={form.age} onChange={set('age')} sx={{ flex: 1 }}
                error={ageBad} helperText={ageBad ? '0 – 120' : ''} />
            </Stack>
            <TextField label="Mobile" required value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              error={!!phoneBad} helperText={phoneBad ? '10 digits, starts with 6-9' : ''} />
            <TextField label="Address / Area" value={form.address} onChange={set('address')} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={busy}>Save</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
