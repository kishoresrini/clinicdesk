import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert, Button, IconButton, InputAdornment, Paper, Snackbar, Table, TableBody, TableCell, TableContainer,
  TableHead, TablePagination, TableRow, TextField, Tooltip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import SearchIcon from '@mui/icons-material/Search';
import EditIcon from '@mui/icons-material/EditOutlined';
import EventIcon from '@mui/icons-material/EventAvailableOutlined';
import api, { errorText } from '../api';
import PageHeader from '../components/PageHeader';
import PatientDialog from '../components/PatientDialog';

const GENDER = { M: 'Male', F: 'Female', O: 'Other' };

export default function Patients() {
  const nav = useNavigate();
  const [rows, setRows] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(null); // {patient} | null
  const [toast, setToast] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    api.get('/patients/', { params: { page: page + 1, search } })
      .then((r) => { setRows(r.data.results); setCount(r.data.count); setErr(''); })
      .catch((e) => setErr(errorText(e)));
  }, [page, search]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  return (
    <>
      <PageHeader
        title="Patients" subtitle={`${count} registered`}
        action={<Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialog({ patient: null })}>Register patient</Button>}
      />
      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
      <Paper>
        <TextField
          placeholder="Search name, UHID or mobile" value={search} sx={{ m: 2, width: 340, maxWidth: 'calc(100% - 32px)' }}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }}
        />
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>UHID</TableCell><TableCell>Name</TableCell><TableCell>Age / Gender</TableCell>
                <TableCell>Mobile</TableCell><TableCell>Area</TableCell><TableCell>Registered</TableCell><TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id} hover>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{p.uhid}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{p.name}</TableCell>
                  <TableCell>{p.age} / {GENDER[p.gender]}</TableCell>
                  <TableCell>{p.phone}</TableCell>
                  <TableCell>{p.address || '—'}</TableCell>
                  <TableCell>{new Date(p.created_at).toLocaleDateString('en-IN')}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title="Book appointment">
                      <IconButton size="small" onClick={() => nav('/appointments', { state: { bookFor: p } })}><EventIcon fontSize="small" /></IconButton>
                    </Tooltip>
                    <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => setDialog({ patient: p })}><EditIcon fontSize="small" /></IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow><TableCell colSpan={7} align="center" sx={{ py: 5, color: 'text.secondary' }}>No patients found.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination component="div" count={count} page={page} rowsPerPage={20} rowsPerPageOptions={[20]}
          onPageChange={(_, p) => setPage(p)} />
      </Paper>
      {dialog && (
        <PatientDialog
          open patient={dialog.patient} onClose={() => setDialog(null)}
          onSaved={(p) => { setDialog(null); setToast(`Saved ${p.name} (${p.uhid})`); load(); }}
        />
      )}
      <Snackbar open={!!toast} autoHideDuration={3000} onClose={() => setToast('')} message={toast} />
    </>
  );
}
