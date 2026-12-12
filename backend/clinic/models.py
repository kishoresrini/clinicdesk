from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator, RegexValidator
from django.db import models

phone_validator = RegexValidator(r"^[6-9]\d{9}$", "Enter a valid 10-digit mobile number.")


class Sequence(models.Model):
    """Row-locked counter used for UHID, bill numbers etc."""

    key = models.CharField(max_length=50, unique=True)
    value = models.PositiveIntegerField(default=0)

    @classmethod
    def next(cls, key):
        """Call inside transaction.atomic()."""
        seq, _ = cls.objects.select_for_update().get_or_create(key=key)
        seq.value += 1
        seq.save(update_fields=["value"])
        return seq.value


class Doctor(models.Model):
    name = models.CharField(max_length=120)
    specialization = models.CharField(max_length=120)
    consultation_fee = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0"))]
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Service(models.Model):
    name = models.CharField(max_length=120, unique=True)
    price = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0"))]
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Patient(models.Model):
    GENDERS = [("M", "Male"), ("F", "Female"), ("O", "Other")]

    uhid = models.CharField(max_length=20, unique=True, editable=False)
    name = models.CharField(max_length=120)
    gender = models.CharField(max_length=1, choices=GENDERS)
    age = models.PositiveSmallIntegerField(validators=[MinValueValidator(0)])
    phone = models.CharField(max_length=10, validators=[phone_validator])
    address = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.uhid} {self.name}"


class Appointment(models.Model):
    BOOKED, CHECKED_IN, COMPLETED, CANCELLED = "BOOKED", "CHECKED_IN", "COMPLETED", "CANCELLED"
    STATUSES = [
        (BOOKED, "Booked"),
        (CHECKED_IN, "Checked in"),
        (COMPLETED, "Completed"),
        (CANCELLED, "Cancelled"),
    ]
    # allowed status moves
    FLOW = {
        BOOKED: {CHECKED_IN, CANCELLED},
        CHECKED_IN: {COMPLETED, CANCELLED},
        COMPLETED: set(),
        CANCELLED: set(),
    }

    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="appointments")
    doctor = models.ForeignKey(Doctor, on_delete=models.PROTECT, related_name="appointments")
    date = models.DateField()
    token_no = models.PositiveSmallIntegerField(editable=False)
    reason = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=12, choices=STATUSES, default=BOOKED)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date", "doctor__name", "token_no"]
        constraints = [
            models.UniqueConstraint(fields=["doctor", "date", "token_no"], name="uniq_token")
        ]


class Bill(models.Model):
    PAID, CANCELLED = "PAID", "CANCELLED"
    MODES = [("CASH", "Cash"), ("UPI", "UPI"), ("CARD", "Card")]

    bill_no = models.CharField(max_length=30, unique=True, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="bills")
    appointment = models.ForeignKey(
        Appointment, on_delete=models.PROTECT, null=True, blank=True, related_name="bills"
    )
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    payment_mode = models.CharField(max_length=4, choices=MODES)
    status = models.CharField(
        max_length=10, choices=[(PAID, "Paid"), (CANCELLED, "Cancelled")], default=PAID
    )
    cancel_reason = models.CharField(max_length=255, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class BillItem(models.Model):
    bill = models.ForeignKey(Bill, on_delete=models.CASCADE, related_name="items")
    service = models.ForeignKey(Service, on_delete=models.PROTECT, null=True, blank=True)
    description = models.CharField(max_length=160)
    qty = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)])
    rate = models.DecimalField(max_digits=10, decimal_places=2)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
