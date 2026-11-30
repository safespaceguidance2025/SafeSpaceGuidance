from rest_framework import serializers
from django.contrib.auth.models import User
from allauth.account.models import EmailAddress
from .models import UserProfile

class SignupSerializer(serializers.Serializer):

    #Personal Information
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, allow_blank=False)

    #Validation Methods
    def validate_email(self, value):
        if EmailAddress.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("This email is already registered.")
        return value
    
    def validate_password(self, value):
        if len(value) < 8:
            raise serializers.ValidationError("Password must be at least 8 characters long.")
        return value

    #Models Creation Methods
    def create_user(self, validated_data):

        try:
            user = User.objects.create_user(
                username=validated_data['email'],
                email=validated_data['email'],
                password=validated_data['password'],
                is_superuser=False,
                is_staff=False,
            )
        except Exception as e:
            raise serializers.ValidationError(f"User creation failed: {str(e)}")

        return user
    
    def send_email_verification(self, user, request, validated_data):
        
        try:
            EmailAddress.objects.add_email(
                request=request,
                email=validated_data['email'],
                confirm=True,
                user=user,
            )
        except Exception as e:
            raise serializers.ValidationError(f"EmailAddress creation failed: {str(e)}")
        
class UserProfileSerializer(serializers.Serializer):

    # Personal Information - made optional/nullable to match frontend PATCH behavior
    first_name = serializers.CharField(max_length=30, required=False, allow_blank=True, allow_null=True)
    middle_name = serializers.CharField(max_length=30, required=False, allow_blank=True, allow_null=True)
    last_name = serializers.CharField(max_length=30, required=False, allow_blank=True, allow_null=True)
    dob = serializers.DateField(required=False, allow_null=True)
    sex = serializers.CharField(max_length=50, required=False, allow_blank=True, allow_null=True)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, allow_null=True)

    #Validation Methods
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
        if value in [None, ""]:
            return ""
        return value.strip().title()
    
    def validate_middle_name(self, value):
        if value in [None, ""]:
            return ""
        
        if len(value) == 1:
            raise serializers.ValidationError("Middle name must be more than one letter.")
        
        return value.strip().title()
    
    def validate_last_name(self, value):
        if value in [None, ""]:
            return ""
        return value.strip().title()
    
    #Models Creation Methods
    def create_or_update_user_profile(self, user, validated_data):
        try:
            phone_val = validated_data.get('phone')
            if phone_val in (None, ""):
                phone_default = None
            else:
                phone_default = phone_val

            defaults = {
                'fname': validated_data.get('first_name') or '',
                'mname': validated_data.get('middle_name') or '',
                'lname': validated_data.get('last_name') or '',
                'dob': validated_data.get('dob'),
                'sex': validated_data.get('sex') or '',
                'phone': phone_default,
            }

            UserProfile.objects.update_or_create(
                user_id=user.id,
                defaults=defaults
            )
        except Exception as e:
            raise serializers.ValidationError(f"UserProfile creation failed: {str(e)}")
