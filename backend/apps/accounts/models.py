from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        SUPER_ADMIN = 'SUPER_ADMIN', 'Super Admin'
        HOSPITAL_ADMIN = 'HOSPITAL_ADMIN', 'Hospital Admin'
        RECEPTIONIST = 'RECEPTIONIST', 'Receptionist'
        DOCTOR = 'DOCTOR', 'Doctor'
        NURSE = 'NURSE', 'Nurse'
        PHARMACIST = 'PHARMACIST', 'Pharmacist'
        LAB_TECHNICIAN = 'LAB_TECHNICIAN', 'Lab Technician'
        RADIOLOGIST = 'RADIOLOGIST', 'Radiologist'
        ACCOUNTANT = 'ACCOUNTANT', 'Accountant'
        HR_MANAGER = 'HR_MANAGER', 'HR Manager'
        INVENTORY_MANAGER = 'INVENTORY_MANAGER', 'Inventory Manager'
        PATIENT = 'PATIENT', 'Patient'

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=30, choices=Role.choices, default=Role.PATIENT)
    phone = models.CharField(max_length=20, blank=True, null=True)
    is_verified = models.BooleanField(default=False)
    custom_permissions = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    @property
    def is_super_admin(self):
        return bool(self.is_superuser or self.role == self.Role.SUPER_ADMIN)

    def __str__(self):
        return f"{self.email} ({self.role})"
