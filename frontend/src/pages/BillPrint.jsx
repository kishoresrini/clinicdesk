import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert, Box, Button, CircularProgress, Divider, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import PrintIcon from '@mui/icons-material/Print';
import BackIcon from '@mui/icons-material/ArrowBack';
import api, { errorText, money } from '../api';

const CLINIC = {
  name: 'ClinicDesk Demo Clinic',
  address: '12, Main Road, Gandhipuram, Coimbatore - 641012',
  phone: '+91 90000 00000',
};

export default function BillPrint() {
  const { id } = useParams();
  const nav = useNavigate();
  const [b, setB] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => { api.get(`/bills/${id}/`).then((r) => setB(r.data)).catch((e) => setErr(errorText(e))); }, [id]);

  if (err) return <Alert severity="error" sx={{ m: 3 }}>{err}</Alert>;
  if (!b) return <Box sx={{ display: 'grid', placeItems: 'center', height: '100vh' }}><CircularProgress /></Box>;

  return (
    <Box sx={{ p: { xs: 1, md: 4 } }}>
      <Stack direction="row" spacing={1} className="no-print" sx={{ maxWidth: 760, mx: 'auto', mb: 2 }}>
        <Button startIcon={<BackIcon />} onClick={() => nav('/bills')}>Bills</Button>
        <Box sx={{ flex: 1 }} />
        <Button variant="outlined" onClick={() => nav('/billing/new')}>New bill</Button>
        <Button variant="contained" startIcon={<PrintIcon />} onClick={() => window.print()}>Print / Save PDF</Button>
      </Stack>
      <Paper className="print-area" sx={{ maxWidth: 760, mx: 'auto', p: { xs: 2, md: 5 }, position: 'relative', overflow: 'hidden' }}>
        {b.status === 'CANCELLED' && (
          <Typography sx={{ position: 'absolute', top: '40%', left: 0, right: 0, textAlign: 'center', fontSize: 80, fontWeight: 900,
            color: 'rgba(220,38,38,0.12)', transform: 'rotate(-20deg)', pointerEvents: 'none' }}>CANCELLED</Typography>
        )}
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Box component="img" src="/favicon.svg" sx={{ width: 44 }} />
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: 20 }}>{CLINIC.name}</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{CLINIC.address}</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{CLINIC.phone}</Typography>
            </Box>
          </Stack>
          <Box sx={{ textAlign: 'right' }}>
            <Typography sx={{ fontWeight: 800, color: 'primary.main', letterSpacing: 2 }}>INVOICE</Typography>
            <Typography sx={{ fontFamily: 'monospace', fontSize: 13 }}>{b.bill_no}</Typography>
            <Typography sx={{ fontSize: 12 }}>{new Date(b.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</Typography>
          </Box>
        </Stack>
        <Divider sx={{ my: 3 }} />
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, fontSize: 14 }}>
          <div><b>Patient:</b> {b.patient_name}</div>
          <div><b>UHID:</b> {b.patient_uhid}</div>
          <div><b>Age / Gender:</b> {b.patient_age} / {b.patient_gender}</div>
          <div><b>Mobile:</b> {b.patient_phone}</div>
          {b.doctor_name && <div><b>Doctor:</b> {b.doctor_name}</div>}
          <div><b>Payment:</b> {b.payment_mode}</div>
        </Box>
        <Table size="small" sx={{ mt: 3 }}>
          <TableHead>
            <TableRow>
              <TableCell>#</TableCell><TableCell>Description</TableCell><TableCell align="right">Qty</TableCell>
              <TableCell align="right">Rate</TableCell><TableCell align="right">Amount</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {b.items.map((it, i) => (
              <TableRow key={it.id}>
                <TableCell>{i + 1}</TableCell><TableCell>{it.description}</TableCell>
                <TableCell align="right">{it.qty}</TableCell><TableCell align="right">{money(it.rate)}</TableCell>
                <TableCell align="right">{money(it.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Box sx={{ ml: 'auto', width: 260, mt: 2, fontSize: 14 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', py: 0.5 }}><span>Subtotal</span><span>{money(b.subtotal)}</span></Stack>
          {Number(b.discount) > 0 && (
            <Stack direction="row" sx={{ justifyContent: 'space-between', py: 0.5 }}><span>Discount</span><span>− {money(b.discount)}</span></Stack>
          )}
          <Divider />
          <Stack direction="row" sx={{ justifyContent: 'space-between', py: 1, fontSize: 18, fontWeight: 800 }}><span>Total</span><span>{money(b.total)}</span></Stack>
        </Box>
        {b.status === 'CANCELLED' && <Alert severity="error" sx={{ mt: 2 }}>Cancelled: {b.cancel_reason}</Alert>}
        <Stack direction="row" sx={{ justifyContent: 'space-between', mt: 6, fontSize: 12, color: 'text.secondary' }}>
          <span>Billed by: {b.created_by_name}</span>
          <span>Thank you. Get well soon!</span>
        </Stack>
      </Paper>
    </Box>
  );
}
