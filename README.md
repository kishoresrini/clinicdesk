# ClinicDesk: Clinic Appointments & Billing

A front-desk web app for small clinics: register patients, give token-based appointments for each doctor, bill consultations and services, print invoices, and track revenue on a live dashboard.

**Stack:** React 19 · Material UI · Recharts · Django 5 · Django REST Framework · JWT · PostgreSQL (SQLite locally)

**Live demo:** https://clinicdesk-indol.vercel.app (first load can take ~30s while the free API wakes up) · Demo logins: `admin / Admin@123` · `reception / Reception@123`

![Dashboard](docs/screenshots/01-dashboard.png)

| Token queue | New bill |
|---|---|
| ![Appointments](docs/screenshots/02-appointments.png) | ![New bill](docs/screenshots/04-new-bill.png) |
| **Printable invoice** | **Patients** |
| ![Invoice](docs/screenshots/06-invoice.png) | ![Patients](docs/screenshots/03-patients.png) |

## Features

- **Patients**: registration with auto UHID (`CD000001`), mobile validation, search by name, UHID or phone
- **Appointments**: per-doctor token queue, Booked → Checked in → Completed flow, no double booking, no past dates
- **Billing**: consultation fee plus services; rates always come from the master, never from the browser; discount guard; Cash/UPI/Card
- **Invoices**: printable / Save-as-PDF invoice; cancelled bills get a watermark
- **Dashboard**: today's revenue, queue status, 7-day revenue trend, payment-mode split, top services, doctor load
- **Roles**: Admin (masters, bill cancel with reason) vs Reception. Rules are enforced in the API, not just hidden in the UI
- **Data safety**: row-locked counters for UHID, token and bill numbers; masters are deactivated, never deleted

## Run locally

```bash
# backend
cd backend
python -m venv venv
venv\Scripts\activate            # mac/linux: source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo       # demo data + logins
python manage.py runserver

# frontend (new terminal)
cd frontend
npm install
npm run dev                      # http://localhost:5173
```

Demo logins: `admin / Admin@123` · `reception / Reception@123`

## Tests

```bash
cd backend && python manage.py test clinic
```

These cover UHID and phone validation, token numbering, the double-booking guard, the status flow, server-side pricing, the discount guard, role permissions and the dashboard.

## Deploy (free tier)

1. **Backend + database → Render**: New → Blueprint → pick this repo. `render.yaml` creates the API and a free PostgreSQL database. Demo data loads itself on start.
2. **Frontend → Vercel**: import this repo, set root directory to `frontend`, and add env `VITE_API_URL=https://<your-render-api>.onrender.com/api`. Name the project `clinicdesk…`: the API allows `https://clinicdesk*.vercel.app` by default.

## Project layout

```
backend/clinic/services.py   business rules (booking, billing, cancel)
backend/clinic/views.py      REST API + dashboard aggregates
frontend/src/pages/          Dashboard, Appointments, Patients, NewBill, Bills, BillPrint, Masters
```
