import logging
from django.contrib.auth import get_user_model

try:
    from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
    from allauth.exceptions import ImmediateHttpResponse
except ImportError:
    class DefaultSocialAccountAdapter:
        pass
    class ImmediateHttpResponse(Exception):
        pass

User = get_user_model()
logger = logging.getLogger(__name__)


class CustomSocialAccountAdapter(DefaultSocialAccountAdapter):
    def is_email_verified(self, provider, sociallogin):
        # Step 1: Security Check - Extract explicit boolean email_verified flag from provider payload
        extra_data = getattr(sociallogin.account, 'extra_data', {}) or {}
        if provider == 'google':
            return bool(extra_data.get('email_verified', False))
        return bool(extra_data.get('verified_email', False) or extra_data.get('email_verified', False))

    def pre_social_login(self, request, sociallogin):
        # Step 2: Skip process if user is already authenticated in active session
        if getattr(sociallogin, 'is_existing', False):
            return

        # Step 3: Extract email address from social account data payload
        extra_data = getattr(sociallogin.account, 'extra_data', {}) or {}
        email = extra_data.get('email')
        if not email:
            logger.warning("OAuth login attempt rejected: No email provided by provider.")
            return

        # Step 4: Security Verification - Reject unverified OAuth email addresses to prevent account takeover attacks
        provider = getattr(sociallogin.account, 'provider', 'google')
        if not self.is_email_verified(provider, sociallogin):
            logger.warning("Security rejection: OAuth email %s is unverified by provider.", email)
            return

        # Step 5: Lookup existing local User by email address using case-insensitive lookup
        try:
            existing_user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return
        except User.MultipleObjectsReturned:
            existing_user = User.objects.filter(email__iexact=email).first()

        # Step 6: Atomic Account Linking - Connect social account to existing verified local user account
        if existing_user and hasattr(sociallogin, 'connect'):
            sociallogin.connect(request, existing_user)
            logger.info("Successfully linked Google OAuth account to existing user: %s", existing_user.email)
