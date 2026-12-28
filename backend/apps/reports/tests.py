from datetime import date, timedelta
from decimal import Decimal
from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.patients.models import Patient
from apps.doctors.models import Department, Doctor
from apps.appointments.models import Appointment
from apps.ipd.models import IPDAdmission
from apps.pharmacy.models import Medicine
from apps.billing.models import Invoice
from apps.medical_records.models import MedicalRecord
from apps.notifications.models import Notification

User = get_user_model()


class MediCoreAPITestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            email='testadmin@medicore.com',
            username='testadmin',
            password='StrongPassword123!',
            role=User.Role.SUPER_ADMIN,
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(user=self.admin)

        self.dept = Department.objects.create(name='Cardiology', floor='Floor 3')
        self.doctor = Doctor.objects.create(
            full_name='Rajesh Mehta',
            department=self.dept,
            specialization='Cardiologist',
            consultation_fee=Decimal('1000.00'),
            phone='9876543210',
        )
        self.patient = Patient.objects.create(
            full_name='Aarav Sharma',
            gender='Male',
            blood_group='O+',
            phone='9811122233',
            date_of_birth=date(1995, 5, 20),
        )

    def test_health_check_endpoint(self):
        anon = APIClient()
        res = anon.get('/api/v1/health/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data if hasattr(res, 'data') else res.json()['status'], 'healthy')

    def test_auth_login_and_profile(self):
        anon = APIClient()
        res = anon.post('/api/v1/auth/login/', {
            'email': 'testadmin@medicore.com',
            'password': 'StrongPassword123!',
        }, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertIn('access', res.data)
        self.assertIn('refresh', res.data)

        profile = self.client.get('/api/v1/auth/profile/')
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.data['email'], 'testadmin@medicore.com')

    def test_patient_history_endpoint(self):
        Appointment.objects.create(
            patient=self.patient, doctor=self.doctor,
            appointment_date=date.today(), time_slot='10:00 AM',
        )
        MedicalRecord.objects.create(
            patient=self.patient, doctor=self.doctor,
            chief_complaint='Chest pain', diagnosis='GERD',
        )
        res = self.client.get(f'/api/v1/patients/{self.patient.id}/history/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.data['appointments']), 1)
        self.assertEqual(len(res.data['medical_records']), 1)

    def test_ipd_bed_conflict_and_discharge(self):
        adm = IPDAdmission.objects.create(
            patient=self.patient, doctor=self.doctor,
            ward='ICU', bed_number='ICU-01', room_charge_per_day=Decimal('9500.00'),
        )
        conflict_res = self.client.post('/api/v1/ipd/', {
            'patient': self.patient.id, 'doctor': self.doctor.id,
            'ward': 'ICU', 'bed_number': 'ICU-01', 'status': 'Admitted',
        }, format='json')
        self.assertEqual(conflict_res.status_code, 400)

        discharge = self.client.post(f'/api/v1/ipd/{adm.id}/discharge/', {
            'discharge_summary': 'Recovered well.',
        }, format='json')
        self.assertEqual(discharge.status_code, 200)
        self.assertEqual(discharge.data['status'], 'Discharged')

    def test_pharmacy_adjust_stock_creates_alert(self):
        med = Medicine.objects.create(
            name='Test Med', category='Tablet', batch_number='B01',
            stock_quantity=25, reorder_level=20,
            unit_price=Decimal('10.00'), expiry_date=date.today() + timedelta(days=100),
        )
        res = self.client.post(f'/api/v1/pharmacy/{med.id}/adjust_stock/', {'delta': -10}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['stock_quantity'], 15)
        self.assertTrue(Notification.objects.filter(category='Inventory').exists())

    def test_billing_record_payment(self):
        inv = Invoice.objects.create(
            patient=self.patient, invoice_type='OPD',
            service_description='Consult', amount=Decimal('1000.00'),
            paid_amount=Decimal('0.00'), status='Pending',
        )
        p1 = self.client.post(f'/api/v1/billing/{inv.id}/record_payment/', {'amount': 400, 'payment_method': 'UPI'}, format='json')
        self.assertEqual(p1.status_code, 200)
        self.assertEqual(p1.data['status'], 'Partial')

        p2 = self.client.post(f'/api/v1/billing/{inv.id}/record_payment/', {'amount': 600, 'payment_method': 'Cash'}, format='json')
        self.assertEqual(p2.status_code, 200)
        self.assertEqual(p2.data['status'], 'Paid')

    def test_dashboard_analytics_search_settings(self):
        dash = self.client.get('/api/v1/reports/dashboard/')
        self.assertEqual(dash.status_code, 200)
        self.assertEqual(dash.data['kpis']['total_patients'], 1)
        self.assertEqual(len(dash.data['monthly_trend']), 6)

        analytics = self.client.get('/api/v1/reports/analytics/')
        self.assertEqual(analytics.status_code, 200)
        self.assertIn('financials', analytics.data)

        search = self.client.get('/api/v1/reports/search/?q=Aarav')
        self.assertEqual(search.status_code, 200)
        self.assertEqual(len(search.data['patients']), 1)

        s_patch = self.client.patch('/api/v1/reports/settings/', {'hospital_name': 'MediCore Test'}, format='json')
        self.assertEqual(s_patch.status_code, 200)
        self.assertEqual(s_patch.data['hospital_name'], 'MediCore Test')

    def test_rbac_owner_and_delegated_permissions(self):
        # Register a regular user (PATIENT role, zero delegated permissions)
        anon = APIClient()
        reg = anon.post('/api/v1/auth/register/', {
            'email': 'newuser@medicore.com',
            'username': 'newuser',
            'password': 'UserPass123!',
            'first_name': 'New',
            'last_name': 'User',
        }, format='json')
        self.assertEqual(reg.status_code, 201)
        new_user = User.objects.get(email='newuser@medicore.com')
        self.assertEqual(new_user.role, User.Role.PATIENT)
        self.assertEqual(new_user.custom_permissions, {})

        user_client = APIClient()
        user_client.force_authenticate(user=new_user)

        # 1. Can VIEW hospital records
        self.assertEqual(user_client.get('/api/v1/patients/').status_code, 200)

        # 2. Cannot EDIT or DELETE another user's / admin's patient
        self.assertEqual(
            user_client.patch(f'/api/v1/patients/{self.patient.id}/', {'phone': '9999999999'}, format='json').status_code,
            403,
        )
        self.assertEqual(
            user_client.delete(f'/api/v1/patients/{self.patient.id}/').status_code,
            403,
        )

        # 3. Cannot manage users or edit hospital settings
        self.assertEqual(user_client.get('/api/v1/auth/users/').status_code, 403)
        self.assertEqual(
            user_client.patch('/api/v1/reports/settings/', {'hospital_name': 'Hacked'}, format='json').status_code,
            403,
        )

        # 4. Cannot run mutation actions on another user's records
        apt = Appointment.objects.create(
            patient=self.patient, doctor=self.doctor,
            appointment_date=date.today(), time_slot='11:00 AM',
            created_by=self.admin,
        )
        self.assertEqual(
            user_client.post(f'/api/v1/appointments/{apt.id}/update_status/', {'status': 'Cancelled'}, format='json').status_code,
            403,
        )
        inv = Invoice.objects.create(
            patient=self.patient, invoice_type='OPD',
            service_description='Admin Inv', amount=Decimal('500.00'),
            created_by=self.admin,
        )
        self.assertEqual(
            user_client.post(f'/api/v1/billing/{inv.id}/record_payment/', {'amount': 500}, format='json').status_code,
            403,
        )

        # 5. Can CREATE, EDIT, and DELETE their OWN patient record
        own_res = user_client.post('/api/v1/patients/', {
            'full_name': 'Self Patient',
            'gender': 'Female',
            'blood_group': 'A+',
            'phone': '9000011111',
        }, format='json')
        self.assertEqual(own_res.status_code, 201)
        own_id = own_res.data['id']
        self.assertEqual(own_res.data['created_by'], new_user.id)

        self.assertEqual(
            user_client.patch(f'/api/v1/patients/{own_id}/', {'phone': '9000022222'}, format='json').status_code,
            200,
        )
        self.assertEqual(user_client.delete(f'/api/v1/patients/{own_id}/').status_code, 204)

        # 6. Super Admin GRANTS `can_edit` ONLY on `patients`
        grant = self.client.patch(
            f'/api/v1/auth/users/{new_user.id}/permissions/',
            {'custom_permissions': {'patients': {'can_edit': True, 'can_delete': False}}},
            format='json',
        )
        self.assertEqual(grant.status_code, 200)
        new_user.refresh_from_db()
        user_client.force_authenticate(user=new_user)

        # Now CAN edit admin's patient, STILL CANNOT delete it, STILL CANNOT edit billing
        self.assertEqual(
            user_client.patch(f'/api/v1/patients/{self.patient.id}/', {'phone': '8888877777'}, format='json').status_code,
            200,
        )
        self.assertEqual(
            user_client.delete(f'/api/v1/patients/{self.patient.id}/').status_code,
            403,
        )
        self.assertEqual(
            user_client.post(f'/api/v1/billing/{inv.id}/record_payment/', {'amount': 100}, format='json').status_code,
            403,
        )

        # 7. Super Admin REVOKES permission -> blocked again immediately
        self.client.patch(
            f'/api/v1/auth/users/{new_user.id}/permissions/',
            {'custom_permissions': {}},
            format='json',
        )
        new_user.refresh_from_db()
        user_client.force_authenticate(user=new_user)
        self.assertEqual(
            user_client.patch(f'/api/v1/patients/{self.patient.id}/', {'phone': '7777766666'}, format='json').status_code,
            403,
        )
