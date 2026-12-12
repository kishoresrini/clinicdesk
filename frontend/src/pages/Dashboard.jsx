import { useEffect, useState } from 'react';
import { Alert, Box, Paper, Skeleton, Typography } from '@mui/material';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import api, { errorText, money } from '../api';
import PageHeader from '../components/PageHeader';

const COLORS = ['#0f766e', '#6366f1', '#f59e0b', '#ec4899'];

function Stat({ label, value, hint, color }) {
  return (
    <Paper sx={{ p: 2.5, borderTop: `3px solid ${color}` }}>
      <Typography sx={{ fontSize: 13, color: 'text.secondary', fontWeight: 600 }}>{label}</Typography>
      <Typography sx={{ fontSize: 28, fontWeight: 800, mt: 0.5 }}>{value}</Typography>
      {hint && <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{hint}</Typography>}
    </Paper>
  );
}

function Card({ title, children }) {
  return (
    <Paper sx={{ p: 2.5 }}>
      <Typography sx={{ fontWeight: 700, mb: 2 }}>{title}</Typography>
      {children}
    </Paper>
  );
}

// respect OS 'reduce motion' setting (accessibility)
const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const dayLabel = (iso) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/dashboard/').then((r) => setD(r.data)).catch((e) => setErr(errorText(e)));
  }, []);

  if (err) return <Alert severity="error">{err}</Alert>;

  return (
    <>
      <PageHeader title="Dashboard" subtitle={new Date().toLocaleDateString('en-IN', { dateStyle: 'full' })} />
      {!d ? <Skeleton variant="rounded" height={420} /> : (
        <Box sx={{ display: 'grid', gap: 2.5 }}>
          <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr 1fr', lg: 'repeat(4,1fr)' } }}>
            <Stat label="Today's revenue" value={money(d.today_revenue)} hint={`${d.today_bills} bills`} color="#0f766e" />
            <Stat label="Appointments today" value={d.today_appointments} hint={`${d.completed} completed`} color="#6366f1" />
            <Stat label="Waiting now" value={d.waiting} hint="booked + checked in" color="#f59e0b" />
            <Stat label="New patients" value={d.new_patients} hint="registered today" color="#ec4899" />
          </Box>
          <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: '2fr 1fr' } }}>
            <Card title="Revenue — last 7 days">
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={d.revenue_7d}>
                  <defs>
                    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0f766e" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#0f766e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={dayLabel} fontSize={12} />
                  <YAxis fontSize={12} width={60} tickFormatter={(v) => `₹${v / 1000}k`} />
                  <Tooltip formatter={(v) => money(v)} labelFormatter={dayLabel} />
                  <Area isAnimationActive={animate} type="monotone" dataKey="total" name="Revenue" stroke="#0f766e" strokeWidth={2.5} fill="url(#g)" />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
            <Card title="Today's collection by mode">
              {d.payment_modes.length === 0 ? <Typography color="text.secondary">No bills yet today.</Typography> : (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie isAnimationActive={animate} data={d.payment_modes} dataKey="total" nameKey="mode" innerRadius={55} outerRadius={85} paddingAngle={3}
                      label={({ percent }) => `${Math.round(percent * 100)}%`}>
                      {d.payment_modes.map((m, i) => <Cell key={m.mode} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => money(v)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </Card>
          </Box>
          <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
            <Card title="Top services — last 7 days">
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={d.top_services} layout="vertical" margin={{ left: 20 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={170} fontSize={12} />
                  <Tooltip formatter={(v) => money(v)} />
                  <Bar dataKey="total" isAnimationActive={animate} name="Revenue" fill="#6366f1" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
            <Card title="Doctor load today">
              {d.doctor_load.length === 0 ? <Typography color="text.secondary">No appointments today.</Typography> : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={d.doctor_load}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" fontSize={11} tickFormatter={(n) => n.replace('Dr. ', '')} />
                    <YAxis allowDecimals={false} fontSize={12} width={30} />
                    <Tooltip />
                    <Bar dataKey="count" isAnimationActive={animate} name="Appointments" fill="#0f766e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Card>
          </Box>
        </Box>
      )}
    </>
  );
}
