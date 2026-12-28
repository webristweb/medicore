from django.conf import settings
from django.db import models


class StaffMember(models.Model):
    SHIFT_CHOICES = [('Morning', 'Morning'), ('Evening', 'Evening'), ('Night', 'Night')]
    STATUS_CHOICES = [('Active', 'Active'), ('On Leave', 'On Leave'), ('Inactive', 'Inactive')]

    employee_id = models.CharField(max_length=25, unique=True, editable=False)
    full_name = models.CharField(max_length=150)
    role = models.CharField(max_length=100)
    department = models.CharField(max_length=100)
    qualification = models.CharField(max_length=150, blank=True)
    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True)
    emergency_contact = models.CharField(max_length=50, blank=True)
    address = models.TextField(blank=True)
    shift = models.CharField(max_length=20, choices=SHIFT_CHOICES, default='Morning')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Active')
    salary = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        null=True, blank=True, related_name='created_staff_members',
    )
    joined_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.employee_id:
            prefix = "EMP-"
            last = StaffMember.objects.filter(employee_id__startswith=prefix).order_by('-employee_id').first()
            if last:
                try:
                    next_num = int(last.employee_id.split('-')[-1]) + 1
                except ValueError:
                    next_num = StaffMember.objects.count() + 1
            else:
                next_num = 1
            self.employee_id = f"{prefix}{next_num:04d}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.employee_id} - {self.full_name} ({self.role})"
