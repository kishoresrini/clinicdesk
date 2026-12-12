import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, Paper, Snackbar,
  Stack, Switch, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import api, { errorText, money } from '../api';
import PageHeader from '../components/PageHeader';

const CONFIG = {
  doctors: {
    label: 'Doctors',
    empty: { name: '', specialization: '', consultation_fee: '', is_active: true },
    cols: [['name', 'Name'], ['specialization', 'Specialization'], ['consultation_fee', 'Fee', true]],
    priceKey: 'consultation_fee',
  },
  services: {
    label: 'Services',
    empty: { name: '', price: '', is_active: true },
    cols: [['name', 'Service'], ['price', 'Price', true]],
    priceKey: 'price',
  },
};

export default function Masters() {
  const [tab, setTab] = useState('doctors');
  const [rows, setRows] = useState([]);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');
  const [toast, setToast] = useState('');
  const cfg = CONFIG[tab];

  const load = useCallback(() => { api.get(`/${tab}/`).then((r) => setRows(r.data)); }, [tab]);
  useEffect(load, [load]);

  const save = async (e) => {
    e.preventDefault();
    if (Number(edit[cfg.priceKey]) < 0) { setErr('Amount cannot be negative.'); return; }
    try {
      if (edit.id) await api.patch(`/${tab}/${edit.id}/`, edit); else await api.post(`/${tab}/`, edit);
      setEdit(null); setToast('Saved'); load();
    } catch (ex) { setErr(errorText(ex)); }
  };

  return (
    <>
      <PageHeader title="Doctors & Services" subtitle="Deactivate instead of delete — old bills keep their history"
        action={<Button variant="contained" startIcon={<AddIcon />} onClick={() => { setErr(''); setEdit({ ...cfg.empty }); }}>Add {cfg.label.slice(0, -1).toLowerCase()}</Button>} />
      <Paper>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ px: 2, borderBottom: '1px solid #e5e7eb' }}>
          <Tab value="doctors" label="Doctors" /><Tab value="services" label="Services" />
        </Tabs>
        <Table size="small">
          <TableHead>
            <TableRow>
              {cfg.cols.map(([k, l, num]) => <TableCell key={k} align={num ? 'right' : 'left'}>{l}</TableCell>)}
              <TableCell>Active</TableCell><TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id} hover sx={{ opacity: r.is_active ? 1 : 0.5 }}>
                {cfg.cols.map(([k, , num]) => <TableCell key={k} align={num ? 'right' : 'left'}>{num ? money(r[k]) : r[k]}</TableCell>)}
                <TableCell>{r.is_active ? 'Yes' : 'No'}</TableCell>
                <TableCell align="right"><IconButton size="small" onClick={() => { setErr(''); setEdit(r); }}><EditIcon fontSize="small" /></IconButton></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
      <Dialog open={!!edit} onClose={() => setEdit(null)} fullWidth maxWidth="xs">
        {edit && (
          <form onSubmit={save}>
            <DialogTitle>{edit.id ? 'Edit' : 'Add'} {cfg.label.slice(0, -1).toLowerCase()}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {err && <Alert severity="error">{err}</Alert>}
                {cfg.cols.map(([k, l, num]) => (
                  <TextField key={k} label={l} required type={num ? 'number' : 'text'} value={edit[k]}
                    slotProps={{ htmlInput: num ? { min: 0, step: '0.01' } : { maxLength: 120 } }}
                    onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />
                ))}
                <FormControlLabel label="Active" control={<Switch checked={edit.is_active} onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} />} />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setEdit(null)}>Cancel</Button>
              <Button type="submit" variant="contained">Save</Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
      <Snackbar open={!!toast} autoHideDuration={2500} onClose={() => setToast('')} message={toast} />
    </>
  );
}
