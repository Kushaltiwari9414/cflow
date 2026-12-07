from django.contrib import admin
from django.urls import path
from django.conf import settings
from django.conf.urls.static import static
from api.views import (
    CSRFTokenView,
    LoginView,
    GoogleLoginView,
    LogoutView,
    RegisterView,
    CategoryListCreateView,
    CategoryDetailView,
    TransactionListCreateView,
    TransactionDetailUpdateDeleteView,
    DashboardView,
    BudgetListCreateView,
    BudgetDetailUpdateDeleteView,
    MonthlyReportView,
    NotificationListView,
    SettingsView,
    CSVImportView
)

urlpatterns = [
    path('admin/', admin.site.urls),
    
    path('api/csrf/', CSRFTokenView.as_view(), name='csrf_token'),
    
    path('auth/login/', LoginView.as_view(), name='login'),
    path('auth/google/', GoogleLoginView.as_view(), name='google_login'),
    path('auth/logout/', LogoutView.as_view(), name='logout'),
    path('register/', RegisterView.as_view(), name='register'),
    
    path('api/categories/', CategoryListCreateView.as_view(), name='category_list_create'),
    path('api/categories/<int:pk>/', CategoryDetailView.as_view(), name='category_detail'),
    
    path('dashboard/', DashboardView.as_view(), name='dashboard'),
    
    path('transactions/', TransactionListCreateView.as_view(), name='transaction_list_create'),
    path('transactions/create/', TransactionListCreateView.as_view(), name='transaction_create'),
    path('transactions/<int:pk>/', TransactionDetailUpdateDeleteView.as_view(), name='transaction_detail'),
    path('transactions/<int:pk>/edit/', TransactionDetailUpdateDeleteView.as_view(), name='transaction_update'),
    path('transactions/<int:pk>/delete/', TransactionDetailUpdateDeleteView.as_view(), name='transaction_delete'),
    path('transactions/import/', CSVImportView.as_view(), name='transaction_import'),
    
    path('budgets/', BudgetListCreateView.as_view(), name='budget_list_create'),
    path('budgets/create/', BudgetListCreateView.as_view(), name='budget_create'),
    path('budgets/<int:pk>/edit/', BudgetDetailUpdateDeleteView.as_view(), name='budget_update'),
    path('budgets/<int:pk>/delete/', BudgetDetailUpdateDeleteView.as_view(), name='budget_delete'),
    
    path('reports/monthly/', MonthlyReportView.as_view(), name='monthly_report'),
    
    path('notifications/', NotificationListView.as_view(), name='notifications'),
    
    path('settings/', SettingsView.as_view(), name='settings'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)