from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.db.models.functions import TruncDate
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.response import Response

from . import services
from .models import Appointment, Bill, BillItem, Doctor, Patient, Service
from .permissions import IsAdmin, IsAdminOrReadOnly
from .serializers import (
    AppointmentSerializer, BillCreateSerializer, BillSerializer, DoctorSerializer,
    PatientSerializer, ServiceSerializer,
)


@api_view(["GET"])
def me(request):
    u = request.user
    return Response({"username": u.username, "name": u.get_full_name() or u.username,
                     "role": "ADMIN" if u.is_staff else "RECEPTION"})


class MasterViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin,
                    mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """No delete: deactivate instead (history stays intact)."""

    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        if self.request.query_params.get("active") == "1":
            qs = qs.filter(is_active=True)
        q = self.request.query_params.get("search")
        return qs.filter(name__icontains=q) if q else qs


class DoctorViewSet(MasterViewSet):
    queryset = Doctor.objects.all()
    serializer_class = DoctorSerializer
    pagination_class = None


class ServiceViewSet(MasterViewSet):
    queryset = Service.objects.all()
    serializer_class = ServiceSerializer
    pagination_class = None


class PatientViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin,
                     mixins.UpdateModelMixin, viewsets.GenericViewSet):
    queryset = Patient.objects.all()
    serializer_class = PatientSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        q = (self.request.query_params.get("search") or "").strip()
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(uhid__icontains=q) | Q(phone__icontains=q))
        return qs

    def perform_create(self, serializer):
        serializer.instance = services.create_patient(**serializer.validated_data)


class AppointmentViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin,
                         viewsets.GenericViewSet):
    serializer_class = AppointmentSerializer
    pagination_class = None

    def get_queryset(self):
        qs = Appointment.objects.select_related("patient", "doctor").prefetch_related("bills")
        p = self.request.query_params
        day = parse_date(p.get("date") or "") or timezone.localdate()
        qs = qs.filter(date=day)
        if p.get("doctor"):
            qs = qs.filter(doctor_id=p["doctor"])
        if p.get("patient"):
            qs = qs.filter(patient_id=p["patient"])
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        return qs

    def perform_create(self, serializer):
        d = serializer.validated_data
        serializer.instance = services.book_appointment(
            patient=d["patient"], doctor=d["doctor"], date=d["date"], reason=d.get("reason", "")
        )

    @action(detail=True, methods=["post"])
    def status(self, request, pk=None):
        appt = services.change_status(self.get_object(), request.data.get("status"))
        return Response(AppointmentSerializer(appt).data)


class BillViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = BillSerializer

    def get_queryset(self):
        qs = Bill.objects.select_related("patient", "appointment__doctor", "created_by") \
            .prefetch_related("items")
        p = self.request.query_params
        if p.get("from"):
            qs = qs.filter(created_at__date__gte=p["from"])
        if p.get("to"):
            qs = qs.filter(created_at__date__lte=p["to"])
        q = (p.get("search") or "").strip()
        if q:
            qs = qs.filter(Q(bill_no__icontains=q) | Q(patient__name__icontains=q)
                           | Q(patient__uhid__icontains=q))
        return qs

    def create(self, request):
        s = BillCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        bill = services.create_bill(user=request.user, **s.validated_data)
        bill = self.get_queryset().get(pk=bill.pk)
        return Response(BillSerializer(bill).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], permission_classes=[IsAdmin])
    def cancel(self, request, pk=None):
        bill = services.cancel_bill(self.get_object(), request.data.get("reason"))
        return Response(BillSerializer(self.get_queryset().get(pk=bill.pk)).data)


@api_view(["GET"])
def dashboard(request):
    today = timezone.localdate()
    paid = Bill.objects.filter(status=Bill.PAID)
    appts = Appointment.objects.filter(date=today)

    by_status = dict(appts.values_list("status").annotate(c=Count("id")))
    start = today - timedelta(days=6)
    daily = dict(
        paid.filter(created_at__date__gte=start)
        .annotate(d=TruncDate("created_at", tzinfo=timezone.get_current_timezone()))
        .values_list("d").annotate(t=Sum("total"))
    )
    revenue_7d = [
        {"date": (start + timedelta(days=i)).isoformat(),
         "total": float(daily.get(start + timedelta(days=i)) or 0)}
        for i in range(7)
    ]
    today_paid = paid.filter(created_at__date=today)
    modes = [{"mode": m, "total": float(t or 0)}
             for m, t in today_paid.values_list("payment_mode").annotate(t=Sum("total"))]
    top = (BillItem.objects.filter(bill__status=Bill.PAID, bill__created_at__date__gte=start)
           .annotate(label=Coalesce("service__name", Value("Consultation")))
           .values("label").annotate(count=Sum("qty"), total=Sum("amount"))
           .order_by("-total")[:5])
    doctors = (appts.exclude(status=Appointment.CANCELLED).values("doctor__name")
               .annotate(count=Count("id")).order_by("-count"))

    return Response({
        "today_revenue": float(today_paid.aggregate(t=Sum("total"))["t"] or Decimal("0")),
        "today_bills": today_paid.count(),
        "today_appointments": appts.exclude(status=Appointment.CANCELLED).count(),
        "waiting": by_status.get(Appointment.CHECKED_IN, 0) + by_status.get(Appointment.BOOKED, 0),
        "completed": by_status.get(Appointment.COMPLETED, 0),
        "new_patients": Patient.objects.filter(created_at__date=today).count(),
        "revenue_7d": revenue_7d,
        "payment_modes": modes,
        "top_services": [{"name": t["label"], "count": t["count"], "total": float(t["total"])}
                         for t in top],
        "doctor_load": [{"name": d["doctor__name"], "count": d["count"]} for d in doctors],
    })
