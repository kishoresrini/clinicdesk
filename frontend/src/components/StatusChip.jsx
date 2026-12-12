import { Chip } from '@mui/material';

const MAP = {
  BOOKED: ['Booked', 'default'],
  CHECKED_IN: ['Waiting', 'warning'],
  COMPLETED: ['Completed', 'success'],
  CANCELLED: ['Cancelled', 'error'],
  PAID: ['Paid', 'success'],
};

export default function StatusChip({ status }) {
  const [label, color] = MAP[status] || [status, 'default'];
  return <Chip size="small" label={label} color={color} variant={color === 'default' ? 'outlined' : 'filled'} />;
}
