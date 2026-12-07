from celery import shared_task
from django.core.mail import send_mail
from django.conf import settings
import logging

logger = logging.getLogger(__name__)

@shared_task
def send_notification_email_async(user_email, title, message, html_message):
    try:
        send_mail(
            subject=title,
            message=message,
            from_email=f"cflow Alerts <{settings.DEFAULT_FROM_EMAIL}>",
            recipient_list=[user_email],
            html_message=html_message,
        )
        logger.info('Celery async notification email sent to %s with title: %s', user_email, title)
    except Exception:
        logger.exception('Failed Celery async notification email to %s with title: %s', user_email, title)