import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Alert, Box, Button, Checkbox, Divider, FormControlLabel, IconButton, MenuItem, Paper, Stack, Table,
  TableBody, TableCell, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import AddIcon from '@mui/icons-material/Add';
import api, { errorText, money, today } from '../api';
import PageHeader from '../components/PageHeader';
import PatientPicker from '../components/PatientPicker';

export default function NewBill() {
  const nav = useNavigate();
  const fromAppt = useLocation().state?.appointment || null;

  const [patient, setPatient] = useState(
    fromAppt ? { id: fromAppt.patient, name: fromAppt.patient_name, uhid: fromAppt.patient_uhid, phone: fromAppt.patient_phone } : null,
  );
  const [appts, setAppts] = useState(fromAppt ? [fromAppt] : []);
  const [apptId, setApptId] = useState(fromAppt?.id || '');
  const [consult, setConsult] = useState(!!fromAppt);
  const [services, setServices] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [lines, setLines] = useState([]); // {service, qty}
  const [discount, setDiscount] = useState('');
  const [mode, setMode] = useState('CASH');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/services/', { params: { active: 1 } }).then((r) => setServices(r.data));
    api.get('/doctors/').then((r) => setDoctors(r.data));
  }, []);

  // patient's open appointments today (to attach consultation)
  useEffect(() => {
    if (!patient || fromAppt) return;
    api.get('/appointments/', { params: { patient: patient.id, date: today() } })
      .then((r) => setAppts(r.data.filter((a) => a.status !== 'CANCELLED' && !a.is_billed)));
  }, [patient, fromAppt]);

  const appt = appts.find((a) => a.id === apptId);
  const fee = useMemo(() => {
    const d = appt && doctors.find((x) => x.id === appt.doctor);
    return d ? Number(d.consultation_fee) : 0;
  }, [appt, doctors]);

  const rows = [
    ...(consult && appt ? [{ key: 'c', name: `Consultation - ${appt.doctor_name}`, qty: 1, rate: fee, fixed: true }] : []),
    ...lines.map((l, i) => {
      const s = services.find((x) => x.id === l.service);
      return { key: i, idx: i, name: s?.name, service: l.service, qty: l.qty, rate: s ? Number(s.price) : 0 };
    }),
  ];
  const subtotal = rows.reduce((t, r) => t + r.rate * (Number(r.qty) || 0), 0);
  const disc = Number(discount) || 0;
  const discBad = disc < 0 || disc > subtotal;
  const total = Math.max(subtotal - disc, 0);

  const setLine = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const save = async () => {
    setErr('');
    if (!patient) return setErr('Pick a patient.');
    if (rows.length === 0) return setErr('Add at least one item.');
    if (lines.some((l) => !l.service || !(l.qty >= 1))) return setErr('Every line needs a service and quantity.');
    if (discBad) return setErr('Discount must be between 0 and the subtotal.');
    setBusy(true);
    try {
      const r = await api.post('/bills/', {
        patient: patient.id, appointment: apptId || null, include_consultation: consult && !!apptId,
        items: lines.map((l) => ({ service: l.service, qty: Number(l.qty) })), discount: disc, payment_mode: mode,
      });
      nav(`/bills/${r.data.id}/print`);
    } catch (ex) { setErr(errorText(ex)); setBusy(false); }
  };

  return (
    <>
      <PageHeader title="New bill" subtitle="Rates come from the service master" />
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: '2fr 1fr' }, alignItems: 'start' }}>
        <Paper sx={{ p: 2.5 }}>
          <Stack spacing={2}>
            {fromAppt ? (
              <Alert severity="info">
                Billing token {fromAppt.token_no} — <b>{fromAppt.patient_name}</b> ({fromAppt.patient_uhid}) with {fromAppt.doctor_name}
              </Alert>
            ) : (
              <PatientPicker value={patient} autoFocus
                onChange={(p) => { setPatient(p); setApptId(''); setConsult(false); setAppts([]); }} />
            )}
            {!fromAppt && patient && appts.length > 0 && (
              <TextField select label="Today's appointment (optional)" value={apptId}
                onChange={(e) => { setApptId(e.target.value); setConsult(!!e.target.value); }}>
                <MenuItem value="">None</MenuItem>
                {appts.map((a) => <MenuItem key={a.id} value={a.id}>Token {a.token_no} — {a.doctor_name}</MenuItem>)}
              </TextField>
            )}
            {appt && (
              <FormControlLabel control={<Checkbox checked={consult} onChange={(e) => setConsult(e.target.checked)} />}
                label={`Add consultation fee (${money(fee)})`} />
            )}
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Item</TableCell><TableCell width={90}>Qty</TableCell>
                  <TableCell align="right" width={110}>Rate</TableCell><TableCell align="right" width={120}>Amount</TableCell><TableCell width={40} />
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.key}>
                    <TableCell>
                      {r.fixed ? <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{r.name}</Typography> : (
                        <TextField select fullWidth value={r.service || ''} label="Service"
                          onChange={(e) => setLine(r.idx, { service: e.target.value })}>
                          {services.map((s) => (
                            <MenuItem key={s.id} value={s.id} disabled={lines.some((l, j) => l.service === s.id && j !== r.idx)}>
                              {s.name} — {money(s.price)}
                            </MenuItem>
                          ))}
                        </TextField>
                      )}
                    </TableCell>
                    <TableCell>
                      {r.fixed ? 1 : (
                        <TextField type="number" value={r.qty} slotProps={{ htmlInput: { min: 1, max: 100 } }}
                          onChange={(e) => setLine(r.idx, { qty: e.target.value })} />
                      )}
                    </TableCell>
                    <TableCell align="right">{money(r.rate)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>{money(r.rate * (Number(r.qty) || 0))}</TableCell>
                    <TableCell>
                      {!r.fixed && <IconButton size="small" onClick={() => setLines(lines.filter((_, j) => j !== r.idx))}><DeleteIcon fontSize="small" /></IconButton>}
                    </TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && (
                  <TableRow><TableCell colSpan={5} align="center" sx={{ py: 3, color: 'text.secondary' }}>No items yet.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
            <Button startIcon={<AddIcon />} sx={{ alignSelf: 'flex-start' }} onClick={() => setLines([...lines, { service: '', qty: 1 }])}>
              Add service
            </Button>
          </Stack>
        </Paper>

        <Paper sx={{ p: 2.5, position: { lg: 'sticky' }, top: 24 }}>
          <Typography sx={{ fontWeight: 700, mb: 2 }}>Summary</Typography>
          <Stack spacing={1.5}>
            <Stack direction="row" sx={{ justifyContent: 'space-between' }}><span>Subtotal</span><b>{money(subtotal)}</b></Stack>
            <TextField label="Discount (₹)" type="number" value={discount} onChange={(e) => setDiscount(e.target.value)}
              error={discBad} helperText={discBad ? `Max ${money(subtotal)}` : ''} slotProps={{ htmlInput: { min: 0 } }} />
            <Divider />
            <Stack direction="row" sx={{ justifyContent: 'space-between', fontSize: 20 }}><b>Total</b><b>{money(total)}</b></Stack>
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Payment mode</Typography>
            <ToggleButtonGroup exclusive fullWidth size="small" value={mode} onChange={(_, v) => v && setMode(v)}>
              <ToggleButton value="CASH">Cash</ToggleButton><ToggleButton value="UPI">UPI</ToggleButton><ToggleButton value="CARD">Card</ToggleButton>
            </ToggleButtonGroup>
            {err && <Alert severity="error">{err}</Alert>}
            <Button variant="contained" size="large" disabled={busy} onClick={save}>{busy ? 'Saving…' : `Collect ${money(total)} & print`}</Button>
          </Stack>
        </Paper>
      </Box>
    </>
  );
}
