from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("doctors", views.DoctorViewSet)
router.register("services", views.ServiceViewSet)
router.register("patients", views.PatientViewSet)
router.register("appointments", views.AppointmentViewSet, basename="appointment")
router.register("bills", views.BillViewSet, basename="bill")

urlpatterns = [
    path("me/", views.me),
    path("dashboard/", views.dashboard),
] + router.urls
