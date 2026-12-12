from rest_framework import serializers

from .models import Appointment, Bill, BillItem, Doctor, Patient, Service


class DoctorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Doctor
        fields = "__all__"


class ServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = "__all__"


class PatientSerializer(serializers.ModelSerializer):
    class Meta:
        model = Patient
        fields = "__all__"

    def validate_name(self, v):
        v = v.strip()
        if len(v) < 2:
            raise serializers.ValidationError("Name is too short.")
        return v

    def validate_age(self, v):
        if v > 120:
            raise serializers.ValidationError("Age must be 0-120.")
        return v


class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.name", read_only=True)
    patient_uhid = serializers.CharField(source="patient.uhid", read_only=True)
    patient_phone = serializers.CharField(source="patient.phone", read_only=True)
    doctor_name = serializers.CharField(source="doctor.name", read_only=True)
    is_billed = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = "__all__"
        read_only_fields = ["token_no", "status"]

    def get_is_billed(self, obj):
        return any(b.status == Bill.PAID for b in obj.bills.all())


class BillItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = BillItem
        fields = ["id", "service", "description", "qty", "rate", "amount"]


class BillSerializer(serializers.ModelSerializer):
    items = BillItemSerializer(many=True, read_only=True)
    patient_name = serializers.CharField(source="patient.name", read_only=True)
    patient_uhid = serializers.CharField(source="patient.uhid", read_only=True)
    patient_phone = serializers.CharField(source="patient.phone", read_only=True)
    patient_age = serializers.IntegerField(source="patient.age", read_only=True)
    patient_gender = serializers.CharField(source="patient.get_gender_display", read_only=True)
    doctor_name = serializers.CharField(source="appointment.doctor.name", read_only=True, default=None)
    created_by_name = serializers.CharField(source="created_by.username", read_only=True)

    class Meta:
        model = Bill
        fields = "__all__"


class BillCreateSerializer(serializers.Serializer):
    patient = serializers.PrimaryKeyRelatedField(queryset=Patient.objects.all())
    appointment = serializers.PrimaryKeyRelatedField(
        queryset=Appointment.objects.all(), required=False, allow_null=True
    )
    include_consultation = serializers.BooleanField(default=False)
    items = serializers.ListField(child=serializers.DictField(), required=False, default=list)
    discount = serializers.DecimalField(max_digits=12, decimal_places=2, default=0)
    payment_mode = serializers.ChoiceField(choices=[m[0] for m in Bill.MODES])

