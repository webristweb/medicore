from datetime import date, timedelta
from decimal import Decimal
import random
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.utils import timezone

from apps.patients.models import Patient
from apps.doctors.models import Department, Doctor
from apps.appointments.models import Appointment
from apps.opd.models import OPDVisit
from apps.ipd.models import IPDAdmission
from apps.medical_records.models import MedicalRecord
from apps.pharmacy.models import Medicine
from apps.laboratory.models import LabOrder
from apps.radiology.models import RadiologyOrder
from apps.billing.models import Invoice
from apps.inventory.models import InventoryItem
from apps.staff.models import StaffMember
from apps.notifications.models import Notification
from apps.reports.models import HospitalSetting

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed MediCore HMS with realistic multi-specialty hospital data (idempotent).'

    def handle(self, *args, **options):
        today = timezone.localdate()
        now = timezone.now()

        # 1. Hospital Settings
        HospitalSetting.get_solo()

        # 2. Users (Demo accounts)
        users_spec = [
            ('admin@medicore.com', 'admin', 'Admin@1234', 'Abhishek', 'Sharma', User.Role.SUPER_ADMIN, True, True),
            ('doctor@medicore.com', 'dr_rajesh', 'Doctor@1234', 'Rajesh', 'Mehta', User.Role.DOCTOR, False, False),
            ('reception@medicore.com', 'reception', 'Reception@1234', 'Priya', 'Nair', User.Role.RECEPTIONIST, False, False),
            ('pharmacist@medicore.com', 'pharmacist', 'Pharma@1234', 'Karan', 'Verma', User.Role.PHARMACIST, False, False),
        ]
        for email, username, pwd, fn, ln, role, is_staff, is_super in users_spec:
            if not User.objects.filter(email=email).exists():
                user = User.objects.create_user(
                    email=email, username=username, password=pwd,
                    first_name=fn, last_name=ln, role=role,
                    is_verified=True, is_staff=is_staff, is_superuser=is_super,
                )
                self.stdout.write(f'Created user: {user.email} ({role})')

        # 3. Departments
        depts_data = [
            ('Cardiology', 'Heart, vascular diagnostics & interventional cardiology', 'Dr. Rajesh Mehta', 'Floor 3 - Wing A'),
            ('Neurology', 'Brain, spine, stroke & neuromuscular disorders', 'Dr. Ananya Rao', 'Floor 4 - Wing B'),
            ('Orthopedics', 'Joint replacement, sports injury & trauma surgery', 'Dr. Vikram Patel', 'Floor 2 - Wing A'),
            ('Pediatrics', 'Newborn, infant, child & adolescent medicine', 'Dr. Neha Kapoor', 'Floor 2 - Wing B'),
            ('General Medicine', 'Internal medicine, fever clinic & chronic care', 'Dr. Suresh Iyer', 'Floor 1 - Wing A'),
            ('Dermatology', 'Clinical skin, hair & allergy treatments', 'Dr. Kavita Joshi', 'Floor 1 - Wing B'),
            ('Gynecology', 'Maternity, obstetrics & women healthcare', 'Dr. Sunita Desai', 'Floor 3 - Wing B'),
            ('Emergency & ICU', '24x7 acute trauma, critical care & emergency', 'Dr. Arjun Singh', 'Ground Floor'),
        ]
        depts = {}
        for name, desc, head, floor in depts_data:
            obj, _ = Department.objects.get_or_create(
                name=name,
                defaults={'description': desc, 'head_name': head, 'floor': floor},
            )
            depts[name] = obj

        # 4. Doctors
        doctors_data = [
            ('Rajesh Mehta', 'Cardiology', 'Interventional Cardiologist', 'MBBS, MD, DM (Cardiology)', 16, 1200, '+91 98201 11001', 'rajesh.mehta@medicore.in', '301'),
            ('Ananya Rao', 'Neurology', 'Senior Neurologist', 'MBBS, MD, DM (Neurology)', 12, 1100, '+91 98201 11002', 'ananya.rao@medicore.in', '402'),
            ('Vikram Patel', 'Orthopedics', 'Joint Replacement Surgeon', 'MBBS, MS (Ortho), MCh', 14, 900, '+91 98201 11003', 'vikram.patel@medicore.in', '205'),
            ('Neha Kapoor', 'Pediatrics', 'Consultant Pediatrician', 'MBBS, MD (Pediatrics)', 9, 700, '+91 98201 11004', 'neha.kapoor@medicore.in', '210'),
            ('Suresh Iyer', 'General Medicine', 'Chief Physician', 'MBBS, MD (Internal Med)', 18, 600, '+91 98201 11005', 'suresh.iyer@medicore.in', '104'),
            ('Kavita Joshi', 'Dermatology', 'Consultant Dermatologist', 'MBBS, DVD, MD', 8, 750, '+91 98201 11006', 'kavita.joshi@medicore.in', '112'),
            ('Sunita Desai', 'Gynecology', 'OB-GYN Specialist', 'MBBS, MS (OB-GYN)', 15, 850, '+91 98201 11007', 'sunita.desai@medicore.in', '314'),
            ('Arjun Singh', 'Emergency & ICU', 'Intensivist & Trauma Lead', 'MBBS, MD (Anesth), IDCCM', 11, 1000, '+91 98201 11008', 'arjun.singh@medicore.in', 'ER-01'),
            ('Rohan Kulkarni', 'Cardiology', 'Cardiac Electrophysiologist', 'MBBS, MD, DM', 7, 1000, '+91 98201 11009', 'rohan.k@medicore.in', '303'),
            ('Meera Nair', 'General Medicine', 'Diabetologist & Physician', 'MBBS, MD (Medicine)', 10, 650, '+91 98201 11010', 'meera.nair@medicore.in', '106'),
        ]
        doctors = []
        for fn, dept_name, spec, qual, exp, fee, phone, email, room in doctors_data:
            doc, _ = Doctor.objects.get_or_create(
                full_name=fn,
                defaults={
                    'department': depts[dept_name],
                    'specialization': spec,
                    'qualification': qual,
                    'experience_years': exp,
                    'consultation_fee': Decimal(str(fee)),
                    'phone': phone,
                    'email': email,
                    'room_number': room,
                    'available_days': 'Mon-Sat',
                    'available_time': '09:30 AM - 05:30 PM',
                },
            )
            doctors.append(doc)

        # 5. Patients
        patients_data = [
            ('Aarav Sharma', date(1992, 4, 15), 'Male', 'B+', '+91 98111 22001', 'aarav@example.com', 'Andheri West, Mumbai', 'Penicillin', 'Hypertension', 'Star Health', 'SH-98421'),
            ('Diya Patel', date(1988, 9, 22), 'Female', 'O+', '+91 98111 22002', 'diya@example.com', 'Vashi, Navi Mumbai', 'None', 'Migraine', 'HDFC Ergo', 'HE-55210'),
            ('Vihaan Gupta', date(2018, 2, 10), 'Male', 'A+', '+91 98111 22003', 'vihaan.p@example.com', 'Powai, Mumbai', 'Dust', 'Childhood Asthma', '', ''),
            ('Anika Reddy', date(1975, 11, 3), 'Female', 'AB+', '+91 98111 22004', 'anika.r@example.com', 'Thane West', 'Sulfa drugs', 'Type 2 Diabetes', 'ICICI Lombard', 'IL-77812'),
            ('Kabir Verma', date(1965, 7, 19), 'Male', 'O-', '+91 98111 22005', 'kabir.v@example.com', 'Bandra East, Mumbai', 'None', 'Coronary Artery Disease', 'Max Bupa', 'MB-30192'),
            ('Ishita Jain', date(1996, 1, 28), 'Female', 'B-', '+91 98111 22006', 'ishita.j@example.com', 'Kharghar, Navi Mumbai', 'Latex', 'Thyroid Disorder', '', ''),
            ('Aditya Deshmukh', date(1983, 6, 12), 'Male', 'A+', '+91 98111 22007', 'aditya.d@example.com', 'Chembur, Mumbai', 'None', 'Lower Back Pain', 'Bajaj Allianz', 'BA-11904'),
            ('Sneha Kulkarni', date(1990, 12, 5), 'Female', 'O+', '+91 98111 22008', 'sneha.k@example.com', 'Belapur, Navi Mumbai', 'None', 'PCOS', 'Star Health', 'SH-66120'),
            ('Rohan Malhotra', date(1979, 3, 17), 'Male', 'AB-', '+91 98111 22009', 'rohan.m@example.com', 'Dadar West, Mumbai', 'Aspirin', 'Hypertension, Dyslipidemia', 'Niva Bupa', 'NB-44123'),
            ('Pooja Singh', date(2000, 8, 25), 'Female', 'A-', '+91 98111 22010', 'pooja.s@example.com', 'Airoli, Navi Mumbai', 'None', 'Seasonal Allergy', '', ''),
            ('Manish Agarwal', date(1958, 5, 30), 'Male', 'B+', '+91 98111 22011', 'manish.a@example.com', 'Colaba, Mumbai', 'None', 'Osteoarthritis', 'LIC Health', 'LH-90812'),
            ('Ritu Saxena', date(1985, 10, 14), 'Female', 'O+', '+91 98111 22012', 'ritu.s@example.com', 'Nerul, Navi Mumbai', 'Peanuts', 'Anemia', 'HDFC Ergo', 'HE-88341'),
            ('Siddharth Rao', date(1994, 7, 7), 'Male', 'A+', '+91 98111 22013', 'sid.rao@example.com', 'Ghatkopar, Mumbai', 'None', 'None', '', ''),
            ('Tanvi Bansal', date(2015, 3, 2), 'Female', 'B+', '+91 98111 22014', 'tanvi.b@example.com', 'Malad West, Mumbai', 'None', 'Viral Fever History', '', ''),
            ('Harshvardhan Tiwari', date(1971, 11, 20), 'Male', 'O+', '+91 98111 22015', 'harsh.t@example.com', 'Panvel, Navi Mumbai', 'Iodine contrast', 'Chronic Kidney Disease', 'New India', 'NI-50021'),
        ]
        patients = []
        for fn, dob, gender, bg, phone, email, addr, allergy, cond, ins, pol in patients_data:
            pat, _ = Patient.objects.get_or_create(
                full_name=fn,
                defaults={
                    'date_of_birth': dob, 'gender': gender, 'blood_group': bg,
                    'phone': phone, 'email': email, 'address': addr,
                    'emergency_contact': phone, 'allergies': allergy,
                    'medical_conditions': cond, 'insurance_provider': ins,
                    'insurance_policy_no': pol,
                },
            )
            patients.append(pat)

        # 6. Appointments (only seed if empty so re-run is idempotent)
        if Appointment.objects.count() == 0:
            slots = ['09:30 AM', '10:00 AM', '10:30 AM', '11:15 AM', '12:00 PM', '02:00 PM', '03:30 PM', '04:15 PM']
            statuses = ['Confirmed', 'Checked-In', 'In Consultation', 'Completed', 'Pending', 'Completed', 'Confirmed']
            reasons = ['Routine checkup', 'Chest discomfort evaluation', 'Follow-up consultation', 'Joint stiffness', 'Persistent headache', 'Fever & fatigue', 'Blood sugar review', 'Skin rash evaluation']
            for idx in range(20):
                p = patients[idx % len(patients)]
                d = doctors[idx % len(doctors)]
                apt_date = today - timedelta(days=max(0, (idx - 8) * 3)) if idx > 8 else today + timedelta(days=(idx % 3))
                Appointment.objects.create(
                    patient=p,
                    doctor=d,
                    department=d.department,
                    appointment_date=apt_date,
                    time_slot=slots[idx % len(slots)],
                    token_number=(idx % 5) + 1,
                    status=statuses[idx % len(statuses)] if apt_date >= today else 'Completed',
                    reason=reasons[idx % len(reasons)],
                )

        # 7. OPD Visits (spread over last 6 months for realistic trend charts!)
        if OPDVisit.objects.count() == 0:
            opd_samples = [
                ('Fever, chills, body ache', 'Viral Pyrexia', 'Paracetamol 650mg TID x 5d, ORS, Rest', '118/76', '101.2°F', '92 bpm', '98%', 'Waiting'),
                ('Chest tightness on exertion', 'Stable Angina - Suspected', 'Aspirin 75mg OD, ECG & Troponin-I ordered', '142/90', '98.4°F', '84 bpm', '97%', 'In Consultation'),
                ('Right knee pain climbing stairs', 'Early Osteoarthritis', 'Calcium + Vit D3, Physiotherapy, Aceclofenac PRN', '126/82', '98.6°F', '76 bpm', '99%', 'Completed'),
                ('Throbbing unilateral headache', 'Migraine without aura', 'Sumatriptan 50mg PRN, Hydration', '120/78', '98.2°F', '74 bpm', '99%', 'Waiting'),
                ('Dry cough & wheezing', 'Allergic Bronchitis', 'Levocetirizine 5mg HS, Montelukast 10mg OD', '116/74', '98.8°F', '88 bpm', '96%', 'Completed'),
                ('Elevated fasting glucose', 'Type 2 Diabetes Follow-Up', 'Metformin 500mg BD, HbA1c in 3 months', '132/84', '98.4°F', '78 bpm', '98%', 'Completed'),
            ]
            # Spread 24 visits across 6 months
            for idx in range(24):
                sym, diag, rx, bp, temp, pulse, spo2, st = opd_samples[idx % len(opd_samples)]
                visit = OPDVisit.objects.create(
                    patient=patients[idx % len(patients)],
                    doctor=doctors[idx % len(doctors)],
                    symptoms=sym, diagnosis=diag, prescription=rx,
                    vitals_bp=bp, vitals_temp=temp, vitals_pulse=pulse, vitals_spo2=spo2,
                    status=st if idx < 6 else 'Completed',
                    follow_up_date=today + timedelta(days=7 + (idx % 14)),
                )
                months_ago = idx // 4
                target_dt = now - timedelta(days=months_ago * 28 + (idx % 7))
                OPDVisit.objects.filter(pk=visit.pk).update(visit_date=target_dt)

        # 8. IPD Admissions
        if IPDAdmission.objects.count() == 0:
            admissions = [
                (patients[4], doctors[0], 'ICU', 'ICU-02', 'Acute Coronary Syndrome', 'Chest pain & elevated troponin', 9500, 'Critical', 1),
                (patients[14], doctors[7], 'ICU', 'ICU-05', 'Acute Renal Failure', 'Fluid overload monitoring', 9500, 'Admitted', 3),
                (patients[0], doctors[2], 'Private Ward', 'PW-102', 'ACL Ligament Repair', 'Post-op orthopedic recovery', 4500, 'Admitted', 2),
                (patients[6], doctors[4], 'General Ward', 'GW-104', 'Dengue Fever', 'Low platelet count monitoring', 1500, 'Admitted', 4),
                (patients[11], doctors[6], 'Private Ward', 'PW-105', 'Observation - Anemia', 'IV iron infusion therapy', 4500, 'Admitted', 1),
                (patients[3], doctors[4], 'Emergency', 'ER-03', 'Diabetic Ketoacidosis', 'Stabilization & insulin drip', 3000, 'Critical', 0),
                (patients[10], doctors[2], 'General Ward', 'GW-108', 'Knee Replacement Recovery', 'Discharged in stable condition', 1500, 'Discharged', 35),
                (patients[1], doctors[1], 'Private Ward', 'PW-101', 'Severe Migraine Workup', 'MRI normal, pain controlled', 4500, 'Discharged', 65),
                (patients[8], doctors[0], 'ICU', 'ICU-01', 'Hypertensive Crisis', 'BP stabilized and shifted out', 9500, 'Discharged', 95),
            ]
            for pat, doc, ward, bed, diag, reason, rate, st, days_ago in admissions:
                adm = IPDAdmission.objects.create(
                    patient=pat, doctor=doc, ward=ward, bed_number=bed,
                    diagnosis=diag, admission_reason=reason,
                    room_charge_per_day=Decimal(str(rate)), status=st,
                    discharge_date=(now - timedelta(days=max(0, days_ago - 4))) if st == 'Discharged' else None,
                    discharge_summary='Patient stabilized and discharged with oral medications & 7-day follow-up.' if st == 'Discharged' else '',
                )
                IPDAdmission.objects.filter(pk=adm.pk).update(admitted_at=now - timedelta(days=days_ago))

        # 9. Medical Records (EMR)
        if MedicalRecord.objects.count() == 0:
            emr_samples = [
                (patients[0], doctors[4], 'OPD', 'Fever & body ache for 3 days', 'Acute Viral Infection', 'Antipyretics, hydration, CBC monitoring', 'Tab Paracetamol 650mg TDS x 5 days\nTab Pantoprazole 40mg OD x 5 days', '120/78', '88', '100.8°F', '98%', '72 kg'),
                (patients[4], doctors[0], 'Emergency', 'Radiating left chest pain', 'Non-ST Elevation MI', 'ICU admission, dual antiplatelet therapy, coronary angiography planned', 'Tab Aspirin 325mg stat\nTab Clopidogrel 75mg OD\nInj Enoxaparin 40mg SC BD', '156/96', '102', '98.4°F', '95%', '78 kg'),
                (patients[3], doctors[9], 'Follow-Up', 'Quarterly glycemic control check', 'Type 2 Diabetes Mellitus (Uncontrolled)', 'HbA1c review, diet counseling, dose adjustment', 'Tab Metformin 1000mg BD\nTab Glimepiride 1mg OD before breakfast', '134/86', '78', '98.2°F', '99%', '68 kg'),
                (patients[1], doctors[1], 'OPD', 'Recurrent throbbing headache with photophobia', 'Classic Migraine', 'Trigger diary, prophylactic therapy initiated', 'Tab Propranolol 40mg OD\nTab Naproxen 500mg SOS', '118/76', '72', '98.4°F', '99%', '59 kg'),
                (patients[2], doctors[3], 'OPD', 'Nighttime coughing & mild wheezing', 'Intermittent Asthma', 'Nebulization done, inhaler technique taught', 'Inhaler Salbutamol 100mcg SOS\nSyp Montelukast 4mg HS', '102/68', '96', '98.6°F', '97%', '24 kg'),
            ]
            for pat, doc, vtype, cc, diag, plan, rx, bp, pulse, temp, spo2, wt in emr_samples:
                MedicalRecord.objects.create(
                    patient=pat, doctor=doc, visit_type=vtype,
                    chief_complaint=cc, diagnosis=diag, treatment_plan=plan,
                    prescription=rx, vitals_bp=bp, vitals_pulse=pulse,
                    vitals_temp=temp, vitals_spo2=spo2, weight_kg=wt,
                    follow_up_date=today + timedelta(days=10),
                )

        # 10. Pharmacy Medicines
        if Medicine.objects.count() == 0:
            meds = [
                ('Paracetamol 650mg', 'Tablet', 'PCM-26A1', 420, 100, 3.50, today + timedelta(days=340), 'Cipla'),
                ('Amoxicillin + Clavulanate 625mg', 'Tablet', 'AMX-26B2', 180, 60, 22.00, today + timedelta(days=260), 'GSK'),
                ('Pantoprazole 40mg', 'Tablet', 'PAN-26C3', 310, 80, 8.50, today + timedelta(days=400), 'Sun Pharma'),
                ('Azithromycin 500mg', 'Tablet', 'AZI-26D4', 18, 40, 24.00, today + timedelta(days=190), 'Lupin'),
                ('Metformin 500mg SR', 'Tablet', 'MET-26E5', 260, 80, 4.20, today + timedelta(days=300), 'USV'),
                ('Atorvastatin 10mg', 'Tablet', 'ATO-26F6', 145, 50, 9.80, today + timedelta(days=210), 'Dr. Reddy’s'),
                ('Ceftriaxone 1g Vial', 'Injection', 'CEF-26G7', 12, 30, 88.00, today + timedelta(days=45), 'Alkem'),
                ('Normal Saline 500ml', 'IV Fluid', 'NS-26H8', 95, 40, 42.00, today + timedelta(days=180), 'Baxter'),
                ('Salbutamol Inhaler 100mcg', 'Inhaler', 'SAL-26I9', 9, 15, 165.00, today + timedelta(days=240), 'Cipla'),
                ('Cough Syrup Dextromethorphan', 'Syrup', 'CS-26J0', 64, 20, 95.00, today + timedelta(days=35), 'Abbott'),
                ('Insulin Glargine Pen', 'Injection', 'INS-26K1', 6, 15, 640.00, today + timedelta(days=150), 'Sanofi'),
                ('Aspirin 75mg', 'Tablet', 'ASP-26L2', 520, 100, 1.80, today + timedelta(days=500), 'Bayer'),
                ('Vitamin D3 60K Sachets', 'Other', 'VD3-26M3', 110, 30, 34.00, today - timedelta(days=5), 'Mankind'),
                ('Ondansetron 4mg', 'Injection', 'OND-26N4', 75, 25, 28.00, today + timedelta(days=290), 'Zydus'),
            ]
            for name, cat, batch, qty, reord, price, exp, mfg in meds:
                Medicine.objects.create(
                    name=name, category=cat, batch_number=batch,
                    stock_quantity=qty, reorder_level=reord,
                    unit_price=Decimal(str(price)), expiry_date=exp, manufacturer=mfg,
                )

        # 11. Laboratory Orders
        if LabOrder.objects.count() == 0:
            labs = [
                (patients[0], doctors[4], 'Complete Blood Count (CBC)', 'Blood', 'Routine', 450, 'Hb: 13.8 g/dL, WBC: 11,200/uL, Platelets: 2.1L/uL', 'Hb 13-17 g/dL', 'Completed'),
                (patients[4], doctors[0], 'Troponin-I (Quantitative)', 'Serum', 'STAT', 1200, '0.84 ng/mL (Elevated - Cardiac consult alerted)', '< 0.04 ng/mL', 'Completed'),
                (patients[3], doctors[9], 'HbA1c (Glycated Hemoglobin)', 'Blood', 'Routine', 650, '', '4.0% - 5.6%', 'Sample Collected'),
                (patients[6], doctors[4], 'Dengue NS1 & IgM', 'Serum', 'Urgent', 1100, 'NS1 Reactive, Platelets monitoring advised', 'Non-Reactive', 'Completed'),
                (patients[14], doctors[7], 'Renal Function Test (RFT)', 'Serum', 'STAT', 850, '', 'Creatinine 0.7-1.3 mg/dL', 'Processing'),
                (patients[8], doctors[0], 'Lipid Profile', 'Blood', 'Routine', 700, '', 'LDL < 100 mg/dL', 'Pending'),
                (patients[11], doctors[6], 'Iron Studies & Ferritin', 'Serum', 'Routine', 950, 'Ferritin: 11 ng/mL (Low)', '15-150 ng/mL', 'Completed'),
            ]
            for pat, doc, test, samp, prio, charge, res, ref, st in labs:
                LabOrder.objects.create(
                    patient=pat, ordered_by=doc, test_name=test, sample_type=samp,
                    priority=prio, charge=Decimal(str(charge)), result=res,
                    reference_range=ref, status=st,
                    completed_at=now if st == 'Completed' else None,
                )

        # 12. Radiology Orders
        if RadiologyOrder.objects.count() == 0:
            rads = [
                (patients[0], doctors[2], 'MRI', 'Right Knee', 'Routine', 6500, 'Complete tear of anterior cruciate ligament (ACL) noted.', 'Full-thickness ACL tear; intact meniscus.', 'Completed'),
                (patients[4], doctors[0], 'X-Ray', 'Chest PA View', 'STAT', 600, 'Mild cardiomegaly, clear lung fields.', 'Follow-up Echo advised.', 'Completed'),
                (patients[1], doctors[1], 'MRI', 'Brain Plain', 'Urgent', 7200, '', '', 'In Progress'),
                (patients[10], doctors[2], 'X-Ray', 'Bilateral Knees', 'Routine', 800, 'Grade 3 joint space narrowing.', 'Moderate bilateral OA.', 'Completed'),
                (patients[14], doctors[7], 'Ultrasound', 'KUB / Abdomen', 'Urgent', 1800, '', '', 'Scheduled'),
                (patients[6], doctors[4], 'CT Scan', 'Chest HRCT', 'Routine', 4200, '', '', 'Scheduled'),
            ]
            for pat, doc, stype, part, prio, charge, notes, imp, st in rads:
                RadiologyOrder.objects.create(
                    patient=pat, ordered_by=doc, scan_type=stype, body_part=part,
                    priority=prio, charge=Decimal(str(charge)), report_notes=notes,
                    impression=imp, status=st,
                    completed_at=now if st == 'Completed' else None,
                )

        # 13. Billing Invoices (spread across 6 months for revenue charts!)
        if Invoice.objects.count() == 0:
            inv_samples = [
                (patients[4], 'IPD', 'ICU Admission & Cardiac Stabilization Package', 48500, 2000, 0, 48500 - 2000, 'Insurance', 'Paid'),
                (patients[0], 'IPD', 'ACL Arthroscopy & Private Ward (2 Days)', 62000, 0, 0, 35000, 'Card', 'Partial'),
                (patients[1], 'Radiology', 'MRI Brain Plain + Neurology Consult', 8300, 300, 0, 8000, 'UPI', 'Paid'),
                (patients[3], 'OPD', 'Diabetes Management & Lab Panel', 2450, 0, 0, 2450, 'UPI', 'Paid'),
                (patients[6], 'IPD', 'Dengue Ward Care & Platelet Transfusion', 18500, 500, 0, 0, 'Cash', 'Pending'),
                (patients[10], 'Pharmacy', 'Post-Op Orthopedic Medications', 4820, 120, 0, 4700, 'Card', 'Paid'),
                (patients[11], 'Laboratory', 'Iron Profile & IV Iron Infusion', 3650, 0, 0, 3650, 'UPI', 'Paid'),
                (patients[8], 'Consultation', 'Cardiology Consultation & ECG', 1800, 0, 0, 1800, 'UPI', 'Paid'),
                (patients[14], 'IPD', 'ICU Renal Monitoring & Dialysis Session 1', 28000, 0, 0, 15000, 'Bank Transfer', 'Partial'),
                (patients[2], 'OPD', 'Pediatric Consultation & Nebulization', 1200, 0, 0, 1200, 'Cash', 'Paid'),
                (patients[5], 'Laboratory', 'Thyroid Panel (TSH, T3, T4)', 950, 0, 0, 950, 'UPI', 'Paid'),
                (patients[7], 'Consultation', 'Gynecology Wellness Check', 1500, 0, 0, 0, 'UPI', 'Pending'),
                (patients[12], 'OPD', 'General Physician Consultation', 600, 0, 0, 600, 'UPI', 'Paid'),
                (patients[13], 'Pharmacy', 'Pediatric Fever & Cough Kit', 480, 0, 0, 480, 'Cash', 'Paid'),
            ]
            for idx, (pat, itype, desc, amt, disc, tax, paid, method, st) in enumerate(inv_samples):
                inv = Invoice.objects.create(
                    patient=pat, invoice_type=itype, service_description=desc,
                    amount=Decimal(str(amt)), discount=Decimal(str(disc)),
                    tax=Decimal(str(tax)), paid_amount=Decimal(str(paid)),
                    payment_method=method, status=st,
                    payment_date=now if paid > 0 else None,
                )
                months_ago = idx % 6
                Invoice.objects.filter(pk=inv.pk).update(created_at=now - timedelta(days=months_ago * 28 + idx))

        # 14. Inventory Items
        if InventoryItem.objects.count() == 0:
            items = [
                ('Surgical Gloves (Nitrile)', 'PPE & Safety', 180, 'Boxes', 320, 'MedSafe Supplies', 'Central Store', 40),
                ('N95 Respirator Masks', 'PPE & Safety', 22, 'Boxes', 450, '3M Healthcare', 'ICU Store', 30),
                ('Disposable Syringes 5ml', 'Consumables', 450, 'Packs', 140, 'BD Medical', 'Central Store', 100),
                ('Oxygen Cylinders (B-Type)', 'Equipment', 8, 'Units', 6500, 'Inox Air Products', 'Oxygen Bank', 12),
                ('ECG Electrodes', 'Diagnostics', 14, 'Packs', 280, 'Philips Med', 'Cardiology Store', 20),
                ('Sterile Gauze Pads', 'Consumables', 210, 'Packs', 95, 'Johnson & Johnson', 'OT Store', 50),
                ('Hand Sanitizer 5L', 'Housekeeping', 16, 'Cans', 680, 'Dettol Pro', 'Central Store', 15),
                ('IV Cannula 20G', 'Consumables', 95, 'Boxes', 380, 'Romsons', 'ER Store', 30),
                ('Pulse Oximeter Probes', 'Equipment', 12, 'Units', 1450, 'Dräger Med', 'ICU Store', 10),
                ('Surgical Face Shields', 'PPE & Safety', 60, 'Units', 120, 'MedSafe Supplies', 'Central Store', 25),
            ]
            for name, cat, qty, unit, cost, sup, loc, reord in items:
                InventoryItem.objects.create(
                    name=name, category=cat, quantity=qty, unit=unit,
                    unit_cost=Decimal(str(cost)), supplier=sup,
                    location=loc, reorder_level=reord,
                )

        # 15. Staff & HR
        if StaffMember.objects.count() == 0:
            staff_list = [
                ('Priya Nair', 'Head Receptionist', 'Front Desk', 'B.Com, Hosp Admin', '+91 98330 11001', 'priya.n@medicore.in', 'Morning', 'Active', 32000),
                ('Anjali Menon', 'Senior ICU Nurse', 'Emergency & ICU', 'B.Sc Nursing', '+91 98330 11002', 'anjali.m@medicore.in', 'Night', 'Active', 44000),
                ('Deepak Yadav', 'Lab Technician', 'Pathology', 'B.Sc MLT', '+91 98330 11003', 'deepak.y@medicore.in', 'Morning', 'Active', 30000),
                ('Karan Verma', 'Chief Pharmacist', 'Pharmacy', 'M.Pharm', '+91 98330 11004', 'karan.v@medicore.in', 'Morning', 'Active', 48000),
                ('Swati Pawar', 'Ward Nurse', 'Private Ward', 'GNM', '+91 98330 11005', 'swati.p@medicore.in', 'Evening', 'Active', 28000),
                ('Rakesh Sharma', 'Radiology Tech', 'Radiology', 'B.Sc RIT', '+91 98330 11006', 'rakesh.s@medicore.in', 'Morning', 'Active', 36000),
                ('Sunil Kamble', 'Hospital Accountant', 'Finance & Billing', 'M.Com, CA Inter', '+91 98330 11007', 'sunil.k@medicore.in', 'Morning', 'Active', 52000),
                ('Geeta Deshpande', 'HR Manager', 'Human Resources', 'MBA (HR)', '+91 98330 11008', 'geeta.d@medicore.in', 'Morning', 'On Leave', 58000),
                ('Mohit Rathore', 'Inventory Officer', 'Central Store', 'B.Sc', '+91 98330 11009', 'mohit.r@medicore.in', 'Evening', 'Active', 29000),
                ('Rekha Chauhan', 'OT Nurse', 'Orthopedics', 'B.Sc Nursing', '+91 98330 11010', 'rekha.c@medicore.in', 'Evening', 'Active', 38000),
            ]
            for fn, role, dept, qual, phone, email, shift, st, sal in staff_list:
                StaffMember.objects.create(
                    full_name=fn, role=role, department=dept, qualification=qual,
                    phone=phone, email=email, shift=shift, status=st, salary=Decimal(str(sal)),
                )

        # 16. Notifications
        if Notification.objects.count() == 0:
            notifs = [
                ('Critical ICU Alert: Bed ICU-02', 'Troponin-I elevated (0.84 ng/mL) for patient Kabir Verma. Cardiology team notified.', 'Lab', 'Critical', '/laboratory', False),
                ('Low Stock Warning: Insulin Glargine Pen', 'Only 6 units remaining in pharmacy (reorder level: 15).', 'Inventory', 'High', '/pharmacy', False),
                ('Oxygen Cylinder Stock Low', 'Only 8 B-Type oxygen cylinders left in Oxygen Bank (reorder level: 12).', 'Inventory', 'High', '/inventory', False),
                ('Expired Medicine Flagged', 'Vitamin D3 60K Sachets (batch VD3-26M3) passed expiry date. Please quarantine.', 'Inventory', 'Critical', '/pharmacy', False),
                ('Pending Invoice Follow-up', 'Invoice for Dengue Ward Care (₹18,500) is awaiting settlement.', 'Billing', 'Normal', '/billing', False),
                ('Welcome to MediCore HMS v2.0', 'All 15 hospital modules are active and connected to live analytics.', 'System', 'Low', '/dashboard', True),
            ]
            for title, msg, cat, prio, link, is_read in notifs:
                Notification.objects.create(
                    title=title, message=msg, category=cat, priority=prio, link=link, is_read=is_read,
                )

        self.stdout.write(self.style.SUCCESS('✅ MediCore HMS seed data populated successfully!'))
