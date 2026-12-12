from django.contrib import admin

from .models import Appointment, Bill, BillItem, Doctor, Patient, Service

admin.site.register([Doctor, Service, Patient, Appointment])


class BillItemInline(admin.TabularInline):
    model = BillItem
    extra = 0


@admin.register(Bill)
class BillAdmin(admin.ModelAdmin):
    list_display = ["bill_no", "patient", "total", "payment_mode", "status", "created_at"]
    inlines = [BillItemInline]
