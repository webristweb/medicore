from urllib.parse import parse_qs, urlparse
from django.contrib.auth import get_user_model
from django.core import mail
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    FRONTEND_URL='http://localhost:5173',
)
class PasswordResetFlowTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='Patient@Gmail.com',
            username='patient_demo',
            first_name='Aarav',
            password='OldPassword@123',
            role=User.Role.PATIENT,
        )
        self.forgot_url = reverse('forgot_password')
        self.validate_url = reverse('reset_password_validate')
        self.confirm_url = reverse('reset_password_confirm')
        self.login_url = reverse('token_obtain_pair')
        self.register_url = reverse('register')

    def _extract_uid_token(self, email_body):
        for token in email_body.split():
            if '/reset-password?' in token:
                qs = parse_qs(urlparse(token).query)
                return qs['uid'][0], qs['token'][0]
        self.fail('Reset URL not found in email body')

    def test_forgot_validate_reset_and_login_case_insensitive(self):
        # 1. Request reset link (lowercase + spaces, DB has mixed case)
        res = self.client.post(self.forgot_url, {'email': '  patient@gmail.com  '}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.user.email])

        uid, token = self._extract_uid_token(mail.outbox[0].body)

        # 2. Validate token
        val_res = self.client.get(self.validate_url, {'uid': uid, 'token': token})
        self.assertEqual(val_res.status_code, status.HTTP_200_OK)
        self.assertTrue(val_res.data['valid'])
        self.assertEqual(val_res.data['email'], self.user.email)

        # 3. Reset password mismatch rejected
        mismatch_res = self.client.post(
            self.confirm_url,
            {
                'uid': uid,
                'token': token,
                'new_password': 'NewStrongPassword@99',
                'confirm_password': 'DifferentPassword@99',
            },
            format='json',
        )
        self.assertEqual(mismatch_res.status_code, status.HTTP_400_BAD_REQUEST)

        # 4. Reset password succeeds
        confirm_res = self.client.post(
            self.confirm_url,
            {
                'uid': uid,
                'token': token,
                'new_password': 'NewStrongPassword@99',
                'confirm_password': 'NewStrongPassword@99',
            },
            format='json',
        )
        self.assertEqual(confirm_res.status_code, status.HTTP_200_OK)

        # 5. Old password rejected with clear message (not "No active account")
        old_login = self.client.post(
            self.login_url,
            {'email': 'patient@gmail.com', 'password': 'OldPassword@123'},
            format='json',
        )
        self.assertEqual(old_login.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertIn('Invalid email or password', str(old_login.data.get('detail', '')))

        # 6. New password logs in smoothly even with different email casing + whitespace
        new_login = self.client.post(
            self.login_url,
            {'email': '  patient@gmail.com ', 'password': 'NewStrongPassword@99'},
            format='json',
        )
        self.assertEqual(new_login.status_code, status.HTTP_200_OK)
        self.assertIn('access', new_login.data)
        self.assertIn('refresh', new_login.data)

        # 7. Token is single-use and invalidated after password change
        reuse_res = self.client.get(self.validate_url, {'uid': uid, 'token': token})
        self.assertEqual(reuse_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(reuse_res.data['valid'])

    def test_forgot_password_unknown_email_prod_does_not_leak(self):
        res = self.client.post(self.forgot_url, {'email': 'nobody@gmail.com'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 0)
        self.assertNotIn('reset_url', res.data)

    @override_settings(DEBUG=True)
    def test_forgot_password_unknown_email_dev_returns_clear_not_found(self):
        res = self.client.post(self.forgot_url, {'email': 'nobody@gmail.com'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(res.data.get('account_status'), 'not_found')
        self.assertEqual(len(mail.outbox), 0)

    def test_inactive_account_clear_error_on_login_and_forgot_dev(self):
        self.user.is_active = False
        self.user.save(update_fields=['is_active'])

        login_res = self.client.post(
            self.login_url,
            {'email': 'patient@gmail.com', 'password': 'OldPassword@123'},
            format='json',
        )
        self.assertEqual(login_res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertIn('deactivated', str(login_res.data.get('detail', '')).lower())

        with override_settings(DEBUG=True):
            forgot_dev = self.client.post(self.forgot_url, {'email': 'patient@gmail.com'}, format='json')
            self.assertEqual(forgot_dev.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertEqual(forgot_dev.data.get('account_status'), 'inactive')

        with override_settings(DEBUG=False):
            forgot_prod = self.client.post(self.forgot_url, {'email': 'patient@gmail.com'}, format='json')
            self.assertEqual(forgot_prod.status_code, status.HTTP_200_OK)
            self.assertNotIn('account_status', forgot_prod.data)

    def test_register_normalizes_email_and_blocks_case_duplicate(self):
        res = self.client.post(
            self.register_url,
            {
                'email': '  NewUser@Gmail.com ',
                'username': 'newuser1',
                'password': 'StrongPassword@123',
                'first_name': 'Neha',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(User.objects.filter(email='newuser@gmail.com').exists())

        dup = self.client.post(
            self.register_url,
            {
                'email': 'NEWUSER@GMAIL.COM',
                'username': 'newuser2',
                'password': 'StrongPassword@123',
                'first_name': 'Neha',
            },
            format='json',
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(
        DEBUG=True,
        EMAIL_BACKEND='django.core.mail.backends.console.EmailBackend',
    )
    def test_forgot_password_console_dev_returns_preview_url(self):
        res = self.client.post(self.forgot_url, {'email': 'patient@gmail.com'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data.get('email_sent_via'), 'console')
        self.assertIn('/reset-password?uid=', res.data.get('reset_url', ''))

    @override_settings(
        DEBUG=False,
        EMAIL_BACKEND='django.core.mail.backends.console.EmailBackend',
    )
    def test_forgot_password_hides_preview_url_when_debug_false(self):
        res = self.client.post(self.forgot_url, {'email': 'patient@gmail.com'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertNotIn('reset_url', res.data)
        self.assertNotIn('email_sent_via', res.data)
