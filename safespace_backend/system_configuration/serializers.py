from rest_framework import serializers as serializers
from django.contrib.auth.models import User
from allauth.account.models import EmailAddress
from accounts.models import UserProfile

class AdminSerializer(serializers.Serializer):

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, allow_blank=False)
    first_name = serializers.CharField(max_length=30, required=True, allow_blank=False, allow_null=False)
    middle_name = serializers.CharField(max_length=30, required=False, allow_blank=True, allow_null=True)
    last_name = serializers.CharField(max_length=30, required=True, allow_blank=False, allow_null=False)
    dob = serializers.DateField(required=True, allow_null=False)
    sex = serializers.CharField(max_length=50, required=True, allow_blank=False, allow_null=False)
    phone = serializers.CharField(max_length=20, required=True, allow_blank=False, allow_null=False)

    def validate_email(self, value):
        if EmailAddress.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("This email is already registered.")
        return value
    
    def validate_password(self, value):
        if len(value) < 8:
            raise serializers.ValidationError("Password must be at least 8 characters long.")
        return value
    
    def validate_phone(self, value):
        # Allow blank/null phones
        if value in (None, ""):
            return value

        # If we have a request in context, allow the user's own phone number
        request = self.context.get('request') if hasattr(self, 'context') else None
        if request and getattr(request, 'user', None) and request.user.is_authenticated:
            qs = User.objects.filter(userprofile__phone=value).exclude(id=request.user.id)
        else:
            qs = User.objects.filter(userprofile__phone=value)

        if qs.exists():
            raise serializers.ValidationError("Phone number is already in use.")
        return value
    
    def validate_first_name(self, value):
        return value.strip().title()
    
    def validate_middle_name(self, value):
        if value in [None, ""]:
            return ""
        
        if len(value) == 1:
            raise serializers.ValidationError("Middle name must be more than one letter.")
        
        return value.strip().title()
    
    def validate_last_name(self, value):
        return value.strip().title()
    
    def create_user(self, validated_data):

        try:
            user = User.objects.create_user(
                username=validated_data['email'],
                email=validated_data['email'],
                password=validated_data['password'],
                first_name=validated_data.get('first_name'),
                last_name=validated_data.get('last_name'),
                is_superuser=True,
                is_staff=True,
            )
        except Exception as e:
            raise serializers.ValidationError(f"User creation failed: {str(e)}")

        return user
    
    def create_user_profile(self, user, validated_data):

        try:
            UserProfile.objects.create(
                fname=validated_data.get('first_name'),
                mname=validated_data.get('middle_name', ''),
                lname=validated_data.get('last_name'),
                dob=validated_data.get('dob'),
                sex=validated_data.get('sex'),
                phone=validated_data.get('phone'),
                user_id=user.id,
            )
        except Exception as e:
            raise serializers.ValidationError(f"UserProfile creation failed: {str(e)}")
    
    def create_email_address(self, user, validated_data):

        try:
            EmailAddress.objects.create(
                email=validated_data['email'],
                primary=True,
                verified=True,
                user=user,
            )
        except Exception as e:
            raise serializers.ValidationError(f"EmailAddress creation failed: {str(e)}")