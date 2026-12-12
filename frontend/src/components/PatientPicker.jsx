import { useEffect, useState } from 'react';
import { Autocomplete, Box, TextField, Typography } from '@mui/material';
import api from '../api';

/** Search patients by name / UHID / phone (server-side). */
export default function PatientPicker({ value, onChange, label = 'Patient', autoFocus }) {
  const [input, setInput] = useState('');
  const [options, setOptions] = useState([]);

  useEffect(() => {
    const t = setTimeout(() => {
      api.get('/patients/', { params: { search: input } }).then((r) => setOptions(r.data.results));
    }, 250);
    return () => clearTimeout(t);
  }, [input]);

  return (
    <Autocomplete
      value={value} onChange={(_, v) => onChange(v)}
      inputValue={input} onInputChange={(_, v) => setInput(v)}
      options={value && !options.some((o) => o.id === value.id) ? [value, ...options] : options}
      filterOptions={(x) => x}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      getOptionLabel={(p) => `${p.name} (${p.uhid})`}
      renderOption={({ key, ...props }, p) => (
        <Box component="li" key={key} {...props}>
          <Box>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{p.name}</Typography>
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{p.uhid} · {p.phone} · {p.age}{p.gender}</Typography>
          </Box>
        </Box>
      )}
      renderInput={(params) => <TextField {...params} label={label} placeholder="Name, UHID or mobile" autoFocus={autoFocus} />}
    />
  );
}
