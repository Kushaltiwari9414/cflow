from rest_framework import serializers
from .models import Category, Transaction, Budget, Notification, UserProfile
from .utils.currency import convert_currency, get_currency_symbol

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'type']

class TransactionSerializer(serializers.ModelSerializer):
    category = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(),
        required=False,
        allow_null=True
    )
    display_amount = serializers.SerializerMethodField()

    class Meta:
        model = Transaction
        fields = [
            'id', 'date', 'amount', 'currency', 'description', 
            'type', 'category', 'display_amount', 
            'receipt', 'created_at'
        ]

    def get_display_amount(self, obj):
        pref_curr = self.context.get('preferred_currency')
        if not pref_curr and 'request' in self.context and self.context['request'].user.is_authenticated:
            profile, _ = UserProfile.objects.get_or_create(user=self.context['request'].user)
            pref_curr = profile.preferred_currency
        if not pref_curr:
            pref_curr = 'INR'
        return float(convert_currency(obj.amount, obj.currency, pref_curr))

    def to_representation(self, instance):
        rep = super().to_representation(instance)
        rep['category'] = CategorySerializer(instance.category).data if instance.category else None
        
        pref_curr = self.context.get('preferred_currency')
        if not pref_curr and 'request' in self.context and self.context['request'].user.is_authenticated:
            profile, _ = UserProfile.objects.get_or_create(user=self.context['request'].user)
            pref_curr = profile.preferred_currency
        if not pref_curr:
            pref_curr = 'INR'

        rep['display_currency'] = pref_curr
        rep['display_currency_symbol'] = get_currency_symbol(pref_curr)
        rep['display_amount'] = float(convert_currency(instance.amount, instance.currency, pref_curr))

        if instance.receipt:
            try:
                request = self.context.get('request')
                url = instance.receipt.url
                if request and not url.startswith('http'):
                    url = request.build_absolute_uri(url)
                rep['receipt'] = url
            except Exception:
                rep['receipt'] = str(instance.receipt)
        else:
            rep['receipt'] = None
        return rep

    def validate(self, data):
        user = self.context['request'].user
        category = data.get('category')
        t_type = data.get('type')

        if category:
            if category.user != user:
                raise serializers.ValidationError({"category": "Category does not belong to this user."})
            if category.type != t_type:
                raise serializers.ValidationError({"category": "Category type must match transaction type."})
        return data

class BudgetSerializer(serializers.ModelSerializer):
    category = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all()
    )

    class Meta:
        model = Budget
        fields = ['id', 'category', 'limit_amount', 'currency', 'limit_amount_in_usd']
        read_only_fields = ['limit_amount_in_usd']

    def to_representation(self, instance):
        rep = super().to_representation(instance)
        rep['category'] = CategorySerializer(instance.category).data if instance.category else None
        return rep

    def validate(self, data):
        user = self.context['request'].user
        category = data.get('category')
        
        if category and category.user != user:
            raise serializers.ValidationError({"category": "Category does not belong to this user."})
        
        if category and category.type != 'expense':
            raise serializers.ValidationError({"category": "Budgets can only be set for expense categories."})
            
        request = self.context.get('request')
        instance = self.instance
        
        exists_query = Budget.objects.filter(user=user, category=category)
        if instance:
            exists_query = exists_query.exclude(pk=instance.pk)
            
        if exists_query.exists():
            raise serializers.ValidationError({"category": "A budget already exists for this category."})
            
        return data

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'budget', 'notification_type', 'level', 'title', 'message', 'is_read', 'resolved', 'created_at']

class UserProfileSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(source='user.first_name', required=False, allow_blank=True)
    last_name = serializers.CharField(source='user.last_name', required=False, allow_blank=True)
    email = serializers.EmailField(source='user.email', required=False)

    class Meta:
        model = UserProfile
        fields = ['first_name', 'last_name', 'email', 'preferred_currency', 'email_notifications_enabled']

    def update(self, instance, validated_data):
        user_data = validated_data.pop('user', {})
        user = instance.user
        
        if 'first_name' in user_data:
            user.first_name = user_data['first_name']
        if 'last_name' in user_data:
            user.last_name = user_data['last_name']
        if 'email' in user_data:
            user.email = user_data['email']
        user.save()

        instance.preferred_currency = validated_data.get('preferred_currency', instance.preferred_currency)
        instance.email_notifications_enabled = validated_data.get('email_notifications_enabled', instance.email_notifications_enabled)
        instance.save()
        
        return instance