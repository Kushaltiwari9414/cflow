import logging
import datetime
from decimal import Decimal
from django.db.models import Sum, DecimalField, Case, When, F, Value, ExpressionWrapper
from django.db.models.functions import Coalesce
from django.core.mail import send_mail
from django.conf import settings
from django.utils.html import escape

from .models import Category, Transaction, Budget, Notification, NotificationSuppression, UserProfile
from .utils.currency import get_usd_rates, get_currency_symbol

logger = logging.getLogger(__name__)
NEAR_LIMIT_THRESHOLD = Decimal('80.00')

DEFAULT_CATEGORIES = {
    'income': ['Salary', 'Freelance', 'Interest'],
    'expense': ['Food', 'Transport', 'Rent', 'Utilities'],
}

def ensure_default_categories(user):
    for category_type, names in DEFAULT_CATEGORIES.items():
        for name in names:
            Category.objects.get_or_create(
                user=user,
                name=name,
                type=category_type,
            )

def _converted_amount_expression(display_currency):
    rates = get_usd_rates()
    target_rate = Decimal(str(rates.get(display_currency, Decimal('1'))))
    return Case(
        When(currency=display_currency, then=F('amount')),
        default=ExpressionWrapper(
            F('amount_in_usd') * Value(target_rate, output_field=DecimalField(max_digits=20, decimal_places=8)),
            output_field=DecimalField(max_digits=20, decimal_places=8),
        ),
        output_field=DecimalField(max_digits=20, decimal_places=8),
    )

from .tasks import send_notification_email_async

def _send_notification_email(user, title, message):
    profile, _ = UserProfile.objects.get_or_create(user=user)
    if not profile.email_notifications_enabled:
        logger.info('Email notifications disabled for user=%s; skipping email.', user.pk)
        return

    if not user.email:
        logger.warning('Skipping notification email for user=%s because email is not set.', user.pk)
        return

    html_message = f"<p>{escape(message)}</p>"
    try:
        send_notification_email_async.delay(user.email, title, message, html_message)
    except Exception as e:
        logger.warning('Celery queue unavailable (%s); falling back to direct send_mail.', e)
        try:
            send_mail(
                subject=title,
                message=message,
                from_email=f"cflow Alerts <{settings.DEFAULT_FROM_EMAIL}>",
                recipient_list=[user.email],
                html_message=html_message,
                fail_silently=True,
            )
        except Exception:
            pass
        return

    logger.info('Notification email queued via Celery for user=%s title=%s', user.pk, title)

def _create_notification_once(user, budget, notification_type, level, title, message):
    notification, created = Notification.objects.get_or_create(
        user=user,
        budget=budget,
        notification_type=notification_type,
        resolved=False,
        defaults={
            'level': level,
            'title': title,
            'message': message,
        },
    )
    if created:
        _send_notification_email(user, title, message)

def _is_notification_suppressed(user, budget, notification_type):
    return NotificationSuppression.objects.filter(
        user=user,
        budget=budget,
        notification_type=notification_type,
    ).exists()

def _set_notification_suppression(user, budget, notification_type):
    NotificationSuppression.objects.get_or_create(
        user=user,
        budget=budget,
        notification_type=notification_type,
    )

def _clear_notification_suppressions(user, budget, notification_types=None):
    queryset = NotificationSuppression.objects.filter(user=user, budget=budget)
    if notification_types:
        queryset = queryset.filter(notification_type__in=notification_types)
    queryset.delete()

def _resolve_budget_notifications(user, budget, notification_types):
    Notification.objects.filter(
        user=user,
        budget=budget,
        notification_type__in=notification_types,
        resolved=False,
    ).update(resolved=True, is_read=True)

def build_budget_status_and_sync_notifications(user, display_currency):
    budgets = Budget.objects.filter(user=user).select_related('category')
    
    rates = get_usd_rates()
    target_rate = rates.get(display_currency, Decimal('1'))
    converted_amount_expr = _converted_amount_expression(display_currency)
    
    expense_totals = Transaction.objects.filter(
        user=user,
        type='expense',
        category__isnull=False,
    ).values('category_id').annotate(
        total_usd=Coalesce(Sum('amount_in_usd'), Value(Decimal('0.00'))),
        total_display=Coalesce(Sum(converted_amount_expr), Value(Decimal('0.00')))
    )

    expense_totals_usd_map = {row['category_id']: row['total_usd'] for row in expense_totals}
    expense_totals_display_map = {row['category_id']: row['total_display'] for row in expense_totals}

    budget_status_rows = []

    for budget in budgets:
        spent_usd = expense_totals_usd_map.get(budget.category_id, Decimal('0.00'))
        limit_usd = budget.limit_amount_in_usd or Decimal('0.00')

        spent = expense_totals_display_map.get(budget.category_id, Decimal('0.00')).quantize(Decimal('0.01'))
        if budget.currency == display_currency:
            limit_amount = budget.limit_amount.quantize(Decimal('0.01'))
        else:
            limit_amount = (limit_usd * target_rate).quantize(Decimal('0.01'))
        remaining = (limit_amount - spent).quantize(Decimal('0.01'))

        if limit_usd > Decimal('0.00'):
            spent_percentage = (spent_usd / limit_usd) * Decimal('100.00')
            spent_percentage = max(Decimal('0.00'), min(spent_percentage, Decimal('100.00')))
        else:
            spent_percentage = Decimal('0.00')

        exceeded = spent_usd > limit_usd
        near_limit = (not exceeded) and (spent_percentage >= NEAR_LIMIT_THRESHOLD)

        if exceeded:
            state = {
                'type': Notification.NotificationType.BUDGET_EXCEEDED,
                'level': Notification.NotificationLevel.DANGER,
                'title': f'Budget exceeded: {budget.category.name}',
                'message': f"Your {budget.category.name} budget has been exceeded. Spent {get_currency_symbol(display_currency)}{spent} {display_currency} against limit {get_currency_symbol(display_currency)}{limit_amount} {display_currency}.",
                'inactive': [Notification.NotificationType.BUDGET_NEAR_LIMIT],
            }
        elif near_limit:
            state = {
                'type': Notification.NotificationType.BUDGET_NEAR_LIMIT,
                'level': Notification.NotificationLevel.WARNING,
                'title': f'Budget near limit: {budget.category.name}',
                'message': f"Your {budget.category.name} budget is at {spent_percentage.quantize(Decimal('0.01'))}% usage. Spent {get_currency_symbol(display_currency)}{spent} {display_currency} of {get_currency_symbol(display_currency)}{limit_amount} {display_currency}.",
                'inactive': [Notification.NotificationType.BUDGET_EXCEEDED],
            }
        else:
            state = {
                'type': None,
                'inactive': [Notification.NotificationType.BUDGET_EXCEEDED, Notification.NotificationType.BUDGET_NEAR_LIMIT],
            }

        if state['type'] and not _is_notification_suppressed(user, budget, state['type']):
            _create_notification_once(
                user=user,
                budget=budget,
                notification_type=state['type'],
                level=state['level'],
                title=state['title'],
                message=state['message'],
            )

        _resolve_budget_notifications(user, budget, state['inactive'])
        _clear_notification_suppressions(user, budget, state['inactive'])

        budget_status_rows.append({
            'budget': budget,
            'limit_amount': limit_amount,
            'spent': spent,
            'remaining': remaining,
            'spent_percentage': spent_percentage,
            'exceeded': exceeded,
            'near_limit': near_limit,
        })

    return budget_status_rows

def clear_all_notifications_and_suppress(user):
    active_notifications = Notification.objects.filter(user=user, resolved=False, budget__isnull=False)
    for notification in active_notifications:
        _set_notification_suppression(user, notification.budget, notification.notification_type)
    Notification.objects.filter(user=user).delete()