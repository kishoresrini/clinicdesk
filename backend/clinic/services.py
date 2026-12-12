"""Business rules live here so views stay thin."""
from decimal import Decimal

from django.db import transaction
from django.db.models import Max
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Appointment, Bill, BillItem, Doctor, Patient, Sequence, Service

TWO = Decimal("0.01")


@transaction.atomic
def create_patient(**data):
    n = Sequence.next("uhid")
    return Patient.objects.create(uhid=f"CD{n:06d}", **data)


@transaction.atomic
def book_appointment(*, patient, doctor, date, reason=""):
    if not doctor.is_active:
        raise ValidationError({"doctor": "This doctor is not active."})
    if date < timezone.localdate():
        raise ValidationError({"date": "Cannot book an appointment in the past."})
    if Appointment.objects.filter(
        patient=patient, doctor=doctor, date=date,
        status__in=[Appointment.BOOKED, Appointment.CHECKED_IN],
    ).exists():
        raise ValidationError({"patient": "Patient already has an open appointment with this doctor on this date."})
    # lock the doctor row so two bookings can't get the same token
    Doctor.objects.select_for_update().get(pk=doctor.pk)
    last = Appointment.objects.filter(doctor=doctor, date=date).aggregate(m=Max("token_no"))["m"] or 0
    return Appointment.objects.create(
        patient=patient, doctor=doctor, date=date, reason=reason, token_no=last + 1
    )


@transaction.atomic
def change_status(appointment, new_status):
    appt = Appointment.objects.select_for_update().get(pk=appointment.pk)
    if new_status not in Appointment.FLOW.get(appt.status, set()):
        raise ValidationError({"status": f"Cannot move from {appt.status} to {new_status}."})
    appt.status = new_status
    appt.save(update_fields=["status"])
    return appt


@transaction.atomic
def create_bill(*, user, patient, appointment=None, include_consultation=False,
                items=(), discount=Decimal("0"), payment_mode="CASH"):
    lines = []
    if appointment is not None:
        appointment = Appointment.objects.select_for_update().get(pk=appointment.pk)
        if appointment.patient_id != patient.id:
            raise ValidationError({"appointment": "Appointment belongs to another patient."})
        if appointment.status == Appointment.CANCELLED:
            raise ValidationError({"appointment": "Appointment is cancelled."})
    if include_consultation:
        if appointment is None:
            raise ValidationError({"appointment": "Pick the appointment to bill consultation."})
        already = BillItem.objects.filter(
            bill__appointment=appointment, bill__status=Bill.PAID, service__isnull=True
        ).exists()
        if already:
            raise ValidationError({"appointment": "Consultation for this appointment is already billed."})
        fee = appointment.doctor.consultation_fee
        lines.append((None, f"Consultation - {appointment.doctor.name}", 1, fee))

    for row in items:
        service = Service.objects.filter(pk=row.get("service"), is_active=True).first()
        if service is None:
            raise ValidationError({"items": f"Service {row.get('service')} not found or inactive."})
        qty = int(row.get("qty") or 0)
        if qty < 1 or qty > 100:
            raise ValidationError({"items": f"Quantity for {service.name} must be 1-100."})
        lines.append((service, service.name, qty, service.price))  # price from master, never client

    if not lines:
        raise ValidationError({"items": "Add at least one item."})

    subtotal = sum((rate * qty for _, _, qty, rate in lines), Decimal("0")).quantize(TWO)
    discount = Decimal(discount or 0).quantize(TWO)
    if discount < 0 or discount > subtotal:
        raise ValidationError({"discount": "Discount must be between 0 and the subtotal."})

    n = Sequence.next(f"bill-{timezone.localdate():%Y%m%d}")
    bill = Bill.objects.create(
        bill_no=f"INV-{timezone.localdate():%Y%m%d}-{n:04d}",
        patient=patient, appointment=appointment, subtotal=subtotal,
        discount=discount, total=subtotal - discount,
        payment_mode=payment_mode, created_by=user,
    )
    BillItem.objects.bulk_create([
        BillItem(bill=bill, service=s, description=d, qty=q, rate=r, amount=(r * q).quantize(TWO))
        for s, d, q, r in lines
    ])
    return bill


@transaction.atomic
def cancel_bill(bill, reason):
    bill = Bill.objects.select_for_update().get(pk=bill.pk)
    if bill.status == Bill.CANCELLED:
        raise ValidationError({"status": "Bill is already cancelled."})
    if not (reason or "").strip():
        raise ValidationError({"reason": "Reason is required."})
    bill.status = Bill.CANCELLED
    bill.cancel_reason = reason.strip()
    bill.save(update_fields=["status", "cancel_reason"])
    return bill
