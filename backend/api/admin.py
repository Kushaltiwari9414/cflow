from django.contrib import admin
from .models import (
    Category,
    Transaction,
    UserProfile,
    Notification,
    NotificationSuppression,
    Budget,
)


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'type', 'user')
    list_filter = ('type', 'user')
    search_fields = ('name', 'user__username', 'user__email')
    ordering = ('name',)


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'category', 'amount', 'currency', 'amount_in_usd', 'type', 'date')
    list_filter = ('type', 'currency', 'date', 'user')
    search_fields = ('description', 'user__username', 'user__email', 'category__name')
    date_hierarchy = 'date'
    ordering = ('-date', '-created_at')


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'preferred_currency', 'email_notifications_enabled')
    list_filter = ('preferred_currency', 'email_notifications_enabled')
    search_fields = ('user__username', 'user__email')


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'title', 'level', 'notification_type', 'is_read', 'resolved', 'created_at')
    list_filter = ('level', 'notification_type', 'is_read', 'resolved', 'created_at')
    search_fields = ('title', 'message', 'user__username', 'user__email')
    ordering = ('-created_at',)


@admin.register(NotificationSuppression)
class NotificationSuppressionAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'budget', 'notification_type', 'created_at')
    list_filter = ('notification_type', 'created_at')
    search_fields = ('user__username', 'user__email')
    ordering = ('-created_at',)


@admin.register(Budget)
class BudgetAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'category', 'limit_amount', 'currency', 'limit_amount_in_usd')
    list_filter = ('currency', 'user')
    search_fields = ('category__name', 'user__username', 'user__email')
    ordering = ('category__name',)