import logging
import csv
import io
import datetime
import requests
from decimal import Decimal, InvalidOperation
from django.db.models import Sum, DecimalField, Q, Value
from django.db.models.functions import Coalesce, TruncMonth
from django.shortcuts import get_object_or_404, redirect
from django.utils.decorators import method_decorator
from django.utils.timezone import localdate
from django.views.decorators.csrf import ensure_csrf_cookie
from django.middleware.csrf import get_token
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.parsers import MultiPartParser

from .models import Category, Transaction, Budget, Notification, UserProfile
from .serializers import (
    CategorySerializer, 
    TransactionSerializer, 
    BudgetSerializer, 
    NotificationSerializer, 
    UserProfileSerializer
)
from .utils.currency import (
    convert_currency, 
    get_currency_symbol, 
    get_usd_rates, 
    _rates_cache_file_path
)
from .services import (
    ensure_default_categories,
    build_budget_status_and_sync_notifications,
    clear_all_notifications_and_suppress
)

from django.conf import settings

logger = logging.getLogger(__name__)
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie

@method_decorator(csrf_exempt, name='dispatch')
class CSRFTokenView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        token = get_token(request)
        response = Response({'csrfToken': token})
        response.set_cookie(
            'csrftoken',
            token,
            secure=settings.CSRF_COOKIE_SECURE,
            samesite=settings.CSRF_COOKIE_SAMESITE,
            httponly=False
        )
        return response

@method_decorator(csrf_exempt, name='dispatch')
class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        user = authenticate(request, username=username, password=password)

        if user is not None:
            login(request, user)
            ensure_default_categories(user)
            token = get_token(request)
            response = Response({
                "username": user.username,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "csrfToken": token
            }, status=status.HTTP_200_OK)
            response.set_cookie(
                'csrftoken',
                token,
                secure=settings.CSRF_COOKIE_SECURE,
                samesite=settings.CSRF_COOKIE_SAMESITE,
                httponly=False
            )
            return response
        return Response({"error": "Invalid credentials"}, status=status.HTTP_400_BAD_REQUEST)

@method_decorator(csrf_exempt, name='dispatch')
class GoogleLoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        access_token = request.data.get('access_token')
        if not access_token:
            return Response({'error': 'Missing access token'}, status=status.HTTP_400_BAD_REQUEST)

        # Step 1: Verify Google OAuth Access Token via Google's tokeninfo/userinfo API endpoint
        resp = requests.get(
            'https://www.googleapis.com/oauth2/v3/userinfo',
            headers={'Authorization': f'Bearer {access_token}'}
        )
        if resp.status_code != 200:
            return Response({'error': 'Invalid Google token'}, status=status.HTTP_400_BAD_REQUEST)

        user_info = resp.json()
        email = user_info.get('email')
        if not email:
            return Response({'error': 'Email not provided by Google'}, status=status.HTTP_400_BAD_REQUEST)

        # Step 2: Security Best Practice - Reject unverified Google email addresses to prevent account takeover attacks
        email_verified = user_info.get('email_verified', False)
        if not email_verified:
            logger.warning("Rejected Google OAuth login for unverified email: %s", email)
            return Response(
                {'error': 'Google email is not verified. Account linking rejected for security reasons.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Step 3: Account Linking - Case-insensitive lookup to find and link to existing local user account
        user = User.objects.filter(email__iexact=email).first()
        if not user:
            # Step 4: Safely generate unique username and create new User if no account exists
            username = email.split('@')[0]
            base_username = username
            count = 1
            while User.objects.filter(username=username).exists():
                username = f"{base_username}{count}"
                count += 1
            user = User.objects.create_user(
                username=username,
                email=email,
                first_name=user_info.get('given_name', ''),
                last_name=user_info.get('family_name', '')
            )
            UserProfile.objects.create(user=user)

        # Step 5: Establish Django Session & Issue CSRF Cookie Token for authenticated user
        login(request, user)
        ensure_default_categories(user)
        token = get_token(request)

        response = Response({
            "username": user.username,
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "csrfToken": token
        }, status=status.HTTP_200_OK)
        response.set_cookie(
            'csrftoken',
            token,
            secure=settings.CSRF_COOKIE_SECURE,
            samesite=settings.CSRF_COOKIE_SAMESITE,
            httponly=False
        )
        return response

class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response({'message': "Logout successful"}, status=status.HTTP_200_OK)

@method_decorator(csrf_exempt, name='dispatch')
class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = request.data.get('username')
        email = request.data.get('email')
        password = request.data.get('password') or request.data.get('password1')
        password_confirm = request.data.get('password_confirm') or request.data.get('password2')

        if not username or not email or not password:
            return Response({"error": "Username, email, and password are required"}, status=status.HTTP_400_BAD_REQUEST)

        if password_confirm and password != password_confirm:
            return Response({"error": "Passwords do not match"}, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(username=username).exists():
            return Response({"error": "Username already exists"}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email=email).exists():
            return Response({"error": "Email already exists"}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(username=username, email=email, password=password)
        UserProfile.objects.create(user=user)
        ensure_default_categories(user)
        
        return Response({"success": True}, status=status.HTTP_201_CREATED)


class CategoryListCreateView(ListCreateAPIView):
    serializer_class = CategorySerializer

    def get_queryset(self):
        ensure_default_categories(self.request.user)
        return Category.objects.filter(user=self.request.user).order_by('name')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

class CategoryDetailView(RetrieveUpdateDestroyAPIView):
    serializer_class = CategorySerializer

    def get_queryset(self):
        return Category.objects.filter(user=self.request.user)


class TransactionListCreateView(ListCreateAPIView):
    serializer_class = TransactionSerializer

    def get_queryset(self):
        return Transaction.objects.filter(user=self.request.user).order_by('-date', '-created_at')

    def list(self, request, *args, **kwargs):
        try:
            queryset = self.get_queryset()
            
            profile, _ = UserProfile.objects.get_or_create(user=request.user)
            pref_curr = profile.preferred_currency
            symbol = get_currency_symbol(pref_curr)

            context = self.get_serializer_context()
            serializer = self.get_serializer(queryset, many=True, context=context)

            try:
                build_budget_status_and_sync_notifications(request.user, pref_curr)
            except Exception as b_err:
                logger.warning("Non-fatal budget sync error in TransactionListCreateView list: %s", b_err)

            return Response({
                "transactions": serializer.data,
                "transaction_rows": serializer.data,
                "display_currency": pref_curr,
                "display_currency_symbol": symbol
            })
        except Exception as e:
            logger.exception("Error in TransactionListCreateView list: %s", e)
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
        try:
            profile, _ = UserProfile.objects.get_or_create(user=self.request.user)
            build_budget_status_and_sync_notifications(self.request.user, profile.preferred_currency)
        except Exception as b_err:
            logger.warning("Non-fatal budget sync error in TransactionListCreateView perform_create: %s", b_err)

    def get_serializer_context(self):
        context = super().get_serializer_context()
        try:
            profile, _ = UserProfile.objects.get_or_create(user=self.request.user)
            context['preferred_currency'] = profile.preferred_currency
        except Exception:
            context['preferred_currency'] = 'USD'
        return context

class TransactionDetailUpdateDeleteView(RetrieveUpdateDestroyAPIView):
    serializer_class = TransactionSerializer

    def get_queryset(self):
        return Transaction.objects.filter(user=self.request.user)

    def get_serializer_context(self):
        context = super().get_serializer_context()
        try:
            profile, _ = UserProfile.objects.get_or_create(user=self.request.user)
            context['preferred_currency'] = profile.preferred_currency
        except Exception:
            context['preferred_currency'] = 'USD'
        return context

    def post(self, request, *args, **kwargs):
        if request.path.endswith('/delete/'):
            return self.destroy(request, *args, **kwargs)
        return self.update(request, *args, **kwargs)

    def perform_update(self, serializer):
        serializer.save()
        profile, _ = UserProfile.objects.get_or_create(user=self.request.user)
        build_budget_status_and_sync_notifications(self.request.user, profile.preferred_currency)

    def perform_destroy(self, instance):
        user = instance.user
        instance.delete()
        profile, _ = UserProfile.objects.get_or_create(user=user)
        build_budget_status_and_sync_notifications(user, profile.preferred_currency)

    def get_serializer_context(self):
        context = super().get_serializer_context()
        profile, _ = UserProfile.objects.get_or_create(user=self.request.user)
        context['preferred_currency'] = profile.preferred_currency
        return context


class DashboardView(APIView):
    def get(self, request):
        try:
            user = request.user
            time_window = request.query_params.get('window', 'current_month')

            profile, _ = UserProfile.objects.get_or_create(user=user)
            pref_curr = profile.preferred_currency
            symbol = get_currency_symbol(pref_curr)

            queryset = Transaction.objects.filter(user=user)

            today = localdate()
            if time_window == 'current_month':
                start_date = today.replace(day=1)
                queryset = queryset.filter(date__gte=start_date)
            elif time_window == '3_months':
                start_date = today - datetime.timedelta(days=90)
                queryset = queryset.filter(date__gte=start_date)
            elif time_window == '6_months':
                start_date = today - datetime.timedelta(days=180)
                queryset = queryset.filter(date__gte=start_date)
            elif time_window == '12_months':
                start_date = today - datetime.timedelta(days=365)
                queryset = queryset.filter(date__gte=start_date)

            totals = queryset.aggregate(
                income=Coalesce(Sum('amount_in_usd', filter=Q(type='income')), Value(Decimal('0.00'))),
                expense=Coalesce(Sum('amount_in_usd', filter=Q(type='expense')), Value(Decimal('0.00')))
            )
            income_usd = totals['income']
            expense_usd = totals['expense']

            income = convert_currency(income_usd, 'USD', pref_curr)
            expense = convert_currency(expense_usd, 'USD', pref_curr)

            expense_breakdown_qs = queryset.filter(type='expense').values('category__name').annotate(
                total_usd=Coalesce(Sum('amount_in_usd'), Value(Decimal('0.00')))
            ).order_by('-total_usd')

            expense_category_breakdown = []
            for item in expense_breakdown_qs:
                name = item['category__name'] or 'Uncategorized'
                total_amount = convert_currency(item['total_usd'], 'USD', pref_curr)
                expense_category_breakdown.append({
                    "category_name": name,
                    "type": "expense",
                    "total_amount": float(total_amount)
                })

            income_breakdown_qs = queryset.filter(type='income').values('category__name').annotate(
                total_usd=Coalesce(Sum('amount_in_usd'), Value(Decimal('0.00')))
            ).order_by('-total_usd')

            income_category_breakdown = []
            for item in income_breakdown_qs:
                name = item['category__name'] or 'Uncategorized'
                total_amount = convert_currency(item['total_usd'], 'USD', pref_curr)
                income_category_breakdown.append({
                    "category_name": name,
                    "type": "income",
                    "total_amount": float(total_amount)
                })

            all_breakdown_qs = queryset.values('category__name', 'type').annotate(
                total_usd=Coalesce(Sum('amount_in_usd'), Value(Decimal('0.00')))
            ).order_by('-total_usd')

            all_category_breakdown = []
            for item in all_breakdown_qs:
                name = item['category__name'] or 'Uncategorized'
                total_amount = convert_currency(item['total_usd'], 'USD', pref_curr)
                all_category_breakdown.append({
                    "category_name": name,
                    "type": item['type'],
                    "total_amount": float(total_amount)
                })

            try:
                build_budget_status_and_sync_notifications(user, pref_curr)
            except Exception as b_err:
                logger.warning("Non-fatal budget sync error in DashboardView: %s", b_err)

            return Response({
                "total_income": float(income),
                "total_expense": float(expense),
                "savings": float(income - expense),
                "category_breakdown": all_category_breakdown,
                "expense_category_breakdown": expense_category_breakdown,
                "income_category_breakdown": income_category_breakdown,
                "chart_labels": [c['category_name'] for c in expense_category_breakdown],
                "chart_values": [c['total_amount'] for c in expense_category_breakdown],
                "display_currency": pref_curr,
                "display_currency_symbol": symbol
            })
        except Exception as e:
            logger.exception("Error in DashboardView: %s", e)
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class BudgetListCreateView(APIView):
    def get(self, request):
        try:
            profile, _ = UserProfile.objects.get_or_create(user=request.user)
            pref_curr = profile.preferred_currency
            symbol = get_currency_symbol(pref_curr)

            status_rows = build_budget_status_and_sync_notifications(request.user, pref_curr)

            serialized_rows = []
            for row in status_rows:
                serialized_rows.append({
                    "budget": BudgetSerializer(row['budget'], context={'request': request}).data,
                    "limit_amount": float(row['limit_amount']),
                    "spent": float(row['spent']),
                    "remaining": float(row['remaining']),
                    "spent_percentage": float(row['spent_percentage']),
                    "exceeded": row['exceeded'],
                    "near_limit": row['near_limit']
                })

            all_budgets = Budget.objects.filter(user=request.user)
            return Response({
                "budgets": BudgetSerializer(all_budgets, many=True, context={'request': request}).data,
                "budget_status_rows": serialized_rows,
                "display_currency": pref_curr,
                "display_currency_symbol": symbol
            })
        except Exception as e:
            logger.exception("Error in BudgetListCreateView get: %s", e)
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    def post(self, request):
        serializer = BudgetSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            serializer.save(user=request.user)
            profile, _ = UserProfile.objects.get_or_create(user=request.user)
            build_budget_status_and_sync_notifications(request.user, profile.preferred_currency)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class BudgetDetailUpdateDeleteView(RetrieveUpdateDestroyAPIView):
    serializer_class = BudgetSerializer

    def get_queryset(self):
        return Budget.objects.filter(user=self.request.user)

    def post(self, request, *args, **kwargs):
        if request.path.endswith('/delete/'):
            return self.destroy(request, *args, **kwargs)
        return self.update(request, *args, **kwargs)

    def perform_update(self, serializer):
        serializer.save()
        profile, _ = UserProfile.objects.get_or_create(user=self.request.user)
        build_budget_status_and_sync_notifications(self.request.user, profile.preferred_currency)

    def perform_destroy(self, instance):
        user = instance.user
        instance.delete()
        profile, _ = UserProfile.objects.get_or_create(user=user)
        build_budget_status_and_sync_notifications(user, profile.preferred_currency)


class MonthlyReportView(APIView):
    def get(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        pref_curr = profile.preferred_currency
        symbol = get_currency_symbol(pref_curr)

        monthly_qs = Transaction.objects.filter(user=request.user).annotate(
            month=TruncMonth('date')
        ).values('month').annotate(
            income_usd=Coalesce(Sum('amount_in_usd', filter=Q(type='income')), Value(Decimal('0.00'))),
            expense_usd=Coalesce(Sum('amount_in_usd', filter=Q(type='expense')), Value(Decimal('0.00')))
        ).order_by('month')

        monthly_rows = []
        report_labels = []
        report_income_values = []
        report_expense_values = []

        for item in monthly_qs:
            month_dt = item['month']
            if not month_dt:
                continue
            month_label = month_dt.strftime('%b %Y')
            report_labels.append(month_label)

            income = convert_currency(item['income_usd'], 'USD', pref_curr)
            expense = convert_currency(item['expense_usd'], 'USD', pref_curr)
            net = income - expense

            monthly_rows.append({
                "month": month_dt.strftime('%Y-%m'),
                "total_income": float(income),
                "total_expense": float(expense),
                "net": float(net)
            })
            report_income_values.append(float(income))
            report_expense_values.append(float(expense))

        return Response({
            "monthly_rows": monthly_rows,
            "report_labels": report_labels,
            "report_income_values": report_income_values,
            "report_expense_values": report_expense_values,
            "display_currency": pref_curr,
            "display_currency_symbol": symbol
        })


class NotificationListView(APIView):
    def get(self, request):
        notifications = Notification.objects.filter(user=request.user)[:50]
        serializer = NotificationSerializer(notifications, many=True)
        return Response(serializer.data)

    def post(self, request):
        action = request.data.get('action', 'mark_all_read')
        if action == 'mark_one_read':
            notification_id = request.data.get('id')
            Notification.objects.filter(user=request.user, id=notification_id).update(is_read=True)
        elif action == 'clear_all':
            clear_all_notifications_and_suppress(request.user)
        else:
            Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        
        notifications = Notification.objects.filter(user=request.user)[:50]
        serializer = NotificationSerializer(notifications, many=True)
        return Response(serializer.data)


class SettingsView(APIView):
    def get(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        serializer = UserProfileSerializer(profile)
        data = dict(serializer.data)

        rates = get_usd_rates()
        cache_file = _rates_cache_file_path()
        fetched_at = None
        if cache_file.exists():
            try:
                payload = json.loads(cache_file.read_text(encoding='utf-8'))
                fetched_at = payload.get('fetched_at')
            except Exception:
                pass

        data['exchange_rates'] = {code: float(rate) for code, rate in rates.items()}
        data['rates_updated_at'] = fetched_at
        return Response(data)

    def post(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        serializer = UserProfileSerializer(profile, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            pref_curr = request.data.get('preferred_currency')
            if pref_curr and pref_curr in ['USD', 'INR', 'EUR']:
                profile.preferred_currency = pref_curr
                profile.save()

            try:
                build_budget_status_and_sync_notifications(request.user, profile.preferred_currency)
            except Exception as b_err:
                logger.warning("Non-fatal budget sync error in SettingsView: %s", b_err)
            
            resp_data = dict(UserProfileSerializer(profile).data)
            rates = get_usd_rates()
            cache_file = _rates_cache_file_path()
            fetched_at = None
            if cache_file.exists():
                try:
                    payload = json.loads(cache_file.read_text(encoding='utf-8'))
                    fetched_at = payload.get('fetched_at')
                except Exception:
                    pass
            resp_data['exchange_rates'] = {code: float(rate) for code, rate in rates.items()}
            resp_data['rates_updated_at'] = fetched_at
            return Response(resp_data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class CSVImportView(APIView):
    parser_classes = [MultiPartParser]

    def post(self, request):
        csv_file = request.FILES.get('csv_file')
        if not csv_file:
            return Response({"error": "No file uploaded"}, status=status.HTTP_400_BAD_REQUEST)

        file_data = csv_file.read().decode("utf-8")
        io_string = io.StringIO(file_data)
        reader = csv.DictReader(io_string)

        created_count = 0
        skipped = []

        ensure_default_categories(request.user)
        user_categories = {c.name.lower(): c for c in Category.objects.filter(user=request.user)}

        for row_idx, row in enumerate(reader, start=2):
            try:
                date_str = row.get('date')
                amount_str = row.get('amount')
                description = row.get('description', '')
                t_type = row.get('type', '').strip().lower()
                cat_name = row.get('category', '').strip()

                if not date_str or not amount_str or not t_type:
                    raise ValueError("Missing required fields: date, amount, type")

                if t_type not in ['income', 'expense']:
                    raise ValueError(f"Invalid transaction type: {t_type}")

                try:
                    amount = Decimal(amount_str)
                except InvalidOperation:
                    raise ValueError(f"Invalid numeric amount: {amount_str}")

                try:
                    date = datetime.datetime.strptime(date_str, '%Y-%m-%d').date()
                except ValueError:
                    raise ValueError(f"Invalid date format: {date_str}. Must be YYYY-MM-DD.")

                category = None
                if cat_name:
                    cat_key = cat_name.lower()
                    if cat_key in user_categories:
                        category = user_categories[cat_key]
                        if category.type != t_type:
                            raise ValueError(f"Category type mismatch. Category '{cat_name}' is {category.type}, transaction is {t_type}")
                    else:
                        category = Category.objects.create(
                            user=request.user,
                            name=cat_name,
                            type=t_type
                        )
                        user_categories[cat_key] = category

                Transaction.objects.create(
                    user=request.user,
                    date=date,
                    amount=amount,
                    description=description,
                    type=t_type,
                    category=category,
                    currency=request.user.profile.preferred_currency
                )
                created_count += 1
            except Exception as e:
                skipped.append({"row": row_idx, "reason": str(e)})

        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        build_budget_status_and_sync_notifications(request.user, profile.preferred_currency)

        return Response({
            "created_count": created_count,
            "skipped_count": len(skipped),
            "error_rows": skipped
        }, status=status.HTTP_200_OK)