from django.conf import settings
from django.db import models
from apps.patients.models import Patient
from apps.doctors.models import Doctor, Department


class Appointment(models.Model):
    STATUS_CHOICES = [
        ('Pending', 'Pending'),
        ('Confirmed', 'Confirmed'),
        ('Checked-In', 'Checked-In'),
        ('In Consultation', 'In Consultation'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
        ('No Show', 'No Show'),
    ]

    appointment_id = models.CharField(max_length=25, unique=True, editable=False)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='appointments')
    doctor = models.ForeignKey(Doctor, on_delete=models.CASCADE, related_name='appointments')
    department = models.ForeignKey(Department, on_delete=models.SET_NULL, null=True, blank=True)
    appointment_date = models.DateField()
    time_slot = models.CharField(max_length=30)
    token_number = models.PositiveIntegerField(default=1)
    consultation_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Confirmed')
    reason = models.TextField(blank=True)
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_appointments',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        is_new = self.pk is None
        if not self.department_id and self.doctor_id and self.doctor.department_id:
            self.department = self.doctor.department
        if not self.consultation_fee and self.doctor_id:
            self.consultation_fee = self.doctor.consultation_fee
        if is_new and (not self.token_number or self.token_number == 1):
            existing_max = (
                Appointment.objects.filter(
                    doctor_id=self.doctor_id, appointment_date=self.appointment_date
                ).aggregate(m=models.Max('token_number'))['m'] or 0
            )
            self.token_number = existing_max + 1
        if not self.appointment_id:
            prefix = "APT-"
            last = Appointment.objects.filter(appointment_id__startswith=prefix).order_by('-appointment_id').first()
            if last:
                try:
                    next_num = int(last.appointment_id.split('-')[-1]) + 1
                except ValueError:
                    next_num = Appointment.objects.count() + 1
            else:
                next_num = 1
            self.appointment_id = f"{prefix}{next_num:05d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.appointment_id} - {self.patient.full_name}"
