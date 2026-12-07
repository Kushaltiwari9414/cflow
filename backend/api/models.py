from decimal import Decimal

from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.db import models

from .utils.currency import convert_currency_precise


class Category(models.Model):
	class TransactionType(models.TextChoices):
		INCOME = 'income', 'Income'
		EXPENSE = 'expense', 'Expense'

	user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
	name = models.CharField(max_length=100)
	type = models.CharField(max_length=10, choices=TransactionType.choices)

	class Meta:
		db_table = 'cflow_category'
		constraints = [
			models.UniqueConstraint(
				fields=['user', 'name', 'type'],
				name='unique_category_per_user_name_type',
			)
		]
		ordering = ['name']

	def __str__(self):
		return f'{self.name} ({self.type})'


class Transaction(models.Model):
	class TransactionType(models.TextChoices):
		INCOME = 'income', 'Income'
		EXPENSE = 'expense', 'Expense'

	CURRENCY_CHOICES = (
		('INR', 'INR'),
		('USD', 'USD'),
		('EUR', 'EUR'),
	)

	CURRENCY_SYMBOLS = {
		'INR': '₹',
		'USD': '$',
		'EUR': '€',
	}

	user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
	category = models.ForeignKey(
		Category,
		on_delete=models.SET_NULL,
		null=True,
		blank=True,
		related_name='transactions',
	)
	amount = models.DecimalField(max_digits=10, decimal_places=2)
	amount_in_usd = models.DecimalField(max_digits=20, decimal_places=8, default=0)
	date = models.DateField()
	description = models.TextField(blank=True)
	type = models.CharField(max_length=10, choices=TransactionType.choices)
	currency = models.CharField(max_length=3, choices=CURRENCY_CHOICES, default='INR')
	receipt = models.FileField(
		upload_to='receipts/',
		blank=True,
		null=True,
		validators=[FileExtensionValidator(allowed_extensions=['pdf', 'jpg', 'jpeg', 'png'])],
	)
	created_at = models.DateTimeField(auto_now_add=True)

	class Meta:
		db_table = 'cflow_transaction'
		ordering = ['-date', '-created_at']

	def __str__(self):
		category_name = self.category.name if self.category else 'Uncategorized'
		return f'{self.user} - {self.amount} {self.currency} ({category_name})'

	def save(self, *args, **kwargs):
		self.amount_in_usd = convert_currency_precise(self.amount, self.currency, 'USD').quantize(Decimal('0.00000001'))
		super().save(*args, **kwargs)

	@property
	def currency_symbol(self):
		return self.CURRENCY_SYMBOLS.get(self.currency, self.currency)


class UserProfile(models.Model):
	user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='profile')
	preferred_currency = models.CharField(max_length=3, choices=Transaction.CURRENCY_CHOICES, default='INR')
	email_notifications_enabled = models.BooleanField(default=True)

	class Meta:
		db_table = 'cflow_userprofile'

	def __str__(self):
		return f'{self.user} profile'

class Notification(models.Model):
	class NotificationType(models.TextChoices):
		BUDGET_NEAR_LIMIT = 'budget_near_limit', 'Budget Near Limit'
		BUDGET_EXCEEDED = 'budget_exceeded', 'Budget Exceeded'

	class NotificationLevel(models.TextChoices):
		INFO = 'info', 'Info'
		WARNING = 'warning', 'Warning'
		DANGER = 'danger', 'Danger'

	user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
	budget = models.ForeignKey('Budget', on_delete=models.CASCADE, related_name='notifications', null=True, blank=True)
	notification_type = models.CharField(max_length=32, choices=NotificationType.choices)
	level = models.CharField(max_length=10, choices=NotificationLevel.choices, default=NotificationLevel.INFO)
	title = models.CharField(max_length=150)
	message = models.TextField()
	is_read = models.BooleanField(default=False)
	resolved = models.BooleanField(default=False)
	created_at = models.DateTimeField(auto_now_add=True)

	class Meta:
		db_table = 'cflow_notification'
		ordering = ['-created_at']
		constraints = [
			models.UniqueConstraint(
				fields=['user', 'budget', 'notification_type', 'resolved'],
				condition=models.Q(resolved=False),
				name='unique_active_notification_per_budget_type',
			)
		]

	def __str__(self):
		return f'{self.user} - {self.title}'


class NotificationSuppression(models.Model):
	user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notification_suppressions')
	budget = models.ForeignKey('Budget', on_delete=models.CASCADE, related_name='notification_suppressions')
	notification_type = models.CharField(max_length=32, choices=Notification.NotificationType.choices)
	created_at = models.DateTimeField(auto_now_add=True)

	class Meta:
		db_table = 'cflow_notificationsuppression'
		constraints = [
			models.UniqueConstraint(
				fields=['user', 'budget', 'notification_type'],
				name='unique_notification_suppression_per_budget_type',
			)
		]

	def __str__(self):
		return f'{self.user} suppressed {self.notification_type} for {self.budget_id}'


class Budget(models.Model):
	user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
	category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='budgets')
	limit_amount = models.DecimalField(max_digits=10, decimal_places=2)
	currency = models.CharField(max_length=3, choices=Transaction.CURRENCY_CHOICES, default='INR')
	limit_amount_in_usd = models.DecimalField(max_digits=20, decimal_places=8, default=0)

	class Meta:
		db_table = 'cflow_budget'
		constraints = [
			models.UniqueConstraint(
				fields=['user', 'category'],
				name='unique_budget_per_user_category',
			)
		]
		ordering = ['category__name']

	def save(self, *args, **kwargs):
		self.limit_amount_in_usd = convert_currency_precise(self.limit_amount, self.currency, 'USD').quantize(Decimal('0.00000001'))
		super().save(*args, **kwargs)

	def __str__(self):
		return f'{self.user} - {self.category.name}: {self.limit_amount} {self.currency}'