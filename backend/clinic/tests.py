from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Appointment, Doctor, Service


class ClinicApiTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user("a", password="x", is_staff=True)
        self.recep = User.objects.create_user("r", password="x")
        self.doc = Doctor.objects.create(name="Dr X", specialization="GP", consultation_fee=400)
        self.svc = Service.objects.create(name="ECG", price=300)
        self.client.force_authenticate(self.recep)
        self.patient = self.client.post("/api/patients/", {
            "name": "Ravi", "gender": "M", "age": 30, "phone": "9876543210"}).data

    def book(self, **kw):
        data = {"patient": self.patient["id"], "doctor": self.doc.id,
                "date": timezone.localdate().isoformat(), **kw}
        return self.client.post("/api/appointments/", data)

    def test_uhid_and_phone_validation(self):
        self.assertEqual(self.patient["uhid"], "CD000001")
        r = self.client.post("/api/patients/", {"name": "A B", "gender": "M", "age": 3, "phone": "12345"})
        self.assertEqual(r.status_code, 400)

    def test_tokens_increment_and_no_duplicate_open_booking(self):
        self.assertEqual(self.book().data["token_no"], 1)
        self.assertEqual(self.book().status_code, 400)  # same patient, same doctor, same day
        p2 = self.client.post("/api/patients/", {"name": "Kavya", "gender": "F", "age": 25,
                                                 "phone": "9876500000"}).data
        r = self.client.post("/api/appointments/", {"patient": p2["id"], "doctor": self.doc.id,
                                                    "date": timezone.localdate().isoformat()})
        self.assertEqual(r.data["token_no"], 2)

    def test_past_date_rejected(self):
        r = self.book(date=(timezone.localdate() - timedelta(days=1)).isoformat())
        self.assertEqual(r.status_code, 400)

    def test_status_flow(self):
        a = self.book().data
        url = f"/api/appointments/{a['id']}/status/"
        self.assertEqual(self.client.post(url, {"status": "COMPLETED"}).status_code, 400)
        self.assertEqual(self.client.post(url, {"status": "CHECKED_IN"}).status_code, 200)
        self.assertEqual(self.client.post(url, {"status": "COMPLETED"}).status_code, 200)

    def test_bill_uses_master_price_and_blocks_double_consultation(self):
        a = self.book().data
        body = {"patient": self.patient["id"], "appointment": a["id"], "include_consultation": True,
                "items": [{"service": self.svc.id, "qty": 2, "rate": 1}], "discount": "100",
                "payment_mode": "UPI"}
        r = self.client.post("/api/bills/", body, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(Decimal(r.data["subtotal"]), Decimal("1000"))  # 400 + 2*300, client rate ignored
        self.assertEqual(Decimal(r.data["total"]), Decimal("900"))
        self.assertTrue(r.data["bill_no"].startswith("INV-"))
        self.assertEqual(self.client.post("/api/bills/", body, format="json").status_code, 400)

    def test_discount_cannot_exceed_subtotal(self):
        r = self.client.post("/api/bills/", {"patient": self.patient["id"], "payment_mode": "CASH",
                                             "items": [{"service": self.svc.id, "qty": 1}],
                                             "discount": "500"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_only_admin_cancels_bill_and_edits_masters(self):
        bill = self.client.post("/api/bills/", {"patient": self.patient["id"], "payment_mode": "CASH",
                                                "items": [{"service": self.svc.id, "qty": 1}]},
                                format="json").data
        self.assertEqual(self.client.post(f"/api/bills/{bill['id']}/cancel/", {"reason": "x"}).status_code, 403)
        self.assertEqual(self.client.post("/api/services/", {"name": "Y", "price": 1}).status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post(f"/api/bills/{bill['id']}/cancel/", {"reason": ""}).status_code, 400)
        self.assertEqual(self.client.post(f"/api/bills/{bill['id']}/cancel/", {"reason": "wrong"}).status_code, 200)

    def test_dashboard(self):
        r = self.client.get("/api/dashboard/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(r.data["revenue_7d"]), 7)

    def test_requires_login(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/patients/").status_code, 401)
