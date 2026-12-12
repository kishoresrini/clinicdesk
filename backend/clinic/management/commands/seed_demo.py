"""python manage.py seed_demo [--reset] : realistic demo data for screenshots / live demo."""
import random
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from clinic import services
from clinic.models import Appointment, Bill, BillItem, Doctor, Patient, Sequence, Service

DOCTORS = [
    ("Dr. Anitha Raman", "General Medicine", 400),
    ("Dr. Karthik Subramanian", "Orthopaedics", 600),
    ("Dr. Meena Lakshmi", "Paediatrics", 500),
    ("Dr. Vignesh Kumar", "Dermatology", 550),
]
SERVICES = [
    ("ECG", 300), ("Dressing", 150), ("Injection", 100), ("Nebulization", 200),
    ("Blood Sugar (RBS)", 80), ("BP Check", 50), ("X-Ray Review", 250), ("Suture Removal", 200),
]
FIRST = ["Arun", "Priya", "Suresh", "Divya", "Ravi", "Kavya", "Manoj", "Lakshmi", "Prakash",
         "Deepa", "Senthil", "Revathi", "Gokul", "Nithya", "Bala", "Sangeetha", "Hari", "Janani"]
LAST = ["Kumar", "R", "S", "Murugan", "Natarajan", "Krishnan", "Selvam", "Rajan"]
REASONS = ["Fever", "Back pain", "Skin rash", "Follow-up", "Cough & cold", "Knee pain", "Headache", ""]


class Command(BaseCommand):
    help = "Load demo data"

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true")
        parser.add_argument("--refresh-if-stale", action="store_true",
                            help="Live demo: reload data when there are no appointments today")

    @transaction.atomic
    def handle(self, *args, **opts):
        if opts["refresh_if_stale"] and not Appointment.objects.filter(date=timezone.localdate()).exists():
            opts["reset"] = True
        if opts["reset"]:
            BillItem.objects.all().delete(); Bill.objects.all().delete()
            Appointment.objects.all().delete(); Patient.objects.all().delete()
            Doctor.objects.all().delete(); Service.objects.all().delete()
            Sequence.objects.all().delete()

        admin, _ = User.objects.get_or_create(username="admin", defaults={
            "first_name": "Clinic", "last_name": "Admin", "is_staff": True, "is_superuser": True})
        admin.set_password("Admin@123"); admin.save()
        recep, _ = User.objects.get_or_create(username="reception", defaults={"first_name": "Front Desk"})
        recep.set_password("Reception@123"); recep.save()

        if Doctor.objects.exists():
            self.stdout.write("Data exists; use --reset to reload."); return

        rnd = random.Random(42)
        docs = [Doctor.objects.create(name=n, specialization=s, consultation_fee=f) for n, s, f in DOCTORS]
        svcs = [Service.objects.create(name=n, price=p) for n, p in SERVICES]
        patients = [services.create_patient(
            name=f"{rnd.choice(FIRST)} {rnd.choice(LAST)}", gender=rnd.choice("MF"),
            age=rnd.randint(2, 78), phone=f"9{rnd.randint(100000000, 999999999)}",
            address=rnd.choice(["Coimbatore", "Tiruppur", "Erode", "Pollachi", "Salem"]))
            for _ in range(40)]
        # spread registrations over the last 60 days; keep 3 as "today"
        now = timezone.now()
        for i, p in enumerate(patients[3:]):
            Patient.objects.filter(pk=p.pk).update(created_at=now - timedelta(days=rnd.randint(1, 60), hours=rnd.randint(0, 8)))

        today = timezone.localdate()
        day_count = {}
        for back in range(6, -1, -1):
            day = today - timedelta(days=back)
            for p in rnd.sample(patients, rnd.randint(8, 14)):
                doc = rnd.choice(docs)
                # bypass the "no past date" rule for history
                last = Appointment.objects.filter(doctor=doc, date=day).count()
                appt = Appointment.objects.create(patient=p, doctor=doc, date=day,
                                                  token_no=last + 1, reason=rnd.choice(REASONS))
                if back == 0 and rnd.random() < 0.45:
                    appt.status = rnd.choice([Appointment.BOOKED, Appointment.CHECKED_IN]); appt.save()
                    continue
                if rnd.random() < 0.07:
                    appt.status = Appointment.CANCELLED; appt.save(); continue
                appt.status = Appointment.COMPLETED; appt.save()
                extra = [{"service": s.id, "qty": 1} for s in rnd.sample(svcs, rnd.choice([0, 0, 1, 2]))]
                bill = services.create_bill(
                    user=recep, patient=p, appointment=appt, include_consultation=True, items=extra,
                    discount=Decimal(rnd.choice([0, 0, 0, 50])),
                    payment_mode=rnd.choice(["CASH", "UPI", "UPI", "CARD"]))
                day_count[day] = day_count.get(day, 0) + 1
                Bill.objects.filter(pk=bill.pk).update(bill_no=f"INV-{day:%Y%m%d}-{day_count[day]:04d}")
        Sequence.objects.filter(key=f"bill-{today:%Y%m%d}").update(value=day_count.get(today, 0))
        # give each day's bills increasing clinic-hour times, in bill-number order
        for back in range(7):
            day = today - timedelta(days=back)
            bills = list(Bill.objects.filter(bill_no__startswith=f"INV-{day:%Y%m%d}").order_by("bill_no"))
            start = timezone.make_aware(timezone.datetime.combine(day, timezone.datetime.min.time())) + timedelta(hours=9)
            end = min(start + timedelta(hours=11), timezone.now()) if back == 0 else start + timedelta(hours=11)
            mins = sorted(rnd.randint(0, max(int((end - start).total_seconds() // 60), 1)) for _ in bills)
            for b, m in zip(bills, mins):
                Bill.objects.filter(pk=b.pk).update(created_at=start + timedelta(minutes=m))
        self.stdout.write(self.style.SUCCESS(
            f"Seeded {len(docs)} doctors, {len(svcs)} services, {len(patients)} patients, "
            f"{Appointment.objects.count()} appointments, {Bill.objects.count()} bills."))
