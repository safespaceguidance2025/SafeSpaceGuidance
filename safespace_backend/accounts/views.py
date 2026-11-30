from django.db import transaction
from django.db.models import F, ExpressionWrapper, IntegerField
from django.shortcuts import render, redirect
from django.views.decorators.csrf import ensure_csrf_cookie
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.utils import timezone
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.template.loader import render_to_string

from rest_framework.decorators import (api_view, authentication_classes, permission_classes)
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken

from allauth.account.models import EmailConfirmation, EmailAddress, EmailConfirmationHMAC

from .serializers import SignupSerializer, UserProfileSerializer
from .authentication import CookieJWTAuthentication
from .recaptcha import verify_recaptcha
from .models import Password_Reset, UserProfile
from django.conf import settings
from datetime import timedelta
from supabase import create_client
import logging
import io
from PIL import Image, ImageOps
from dateutil.relativedelta import relativedelta

logger = logging.getLogger(__name__)

@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def signup(request):
    # Verify reCAPTCHA
    recaptcha_token = request.data.get('recaptcha_token')
    recaptcha_result = verify_recaptcha(recaptcha_token, action='signup')
    
    if not recaptcha_result['success']:
        return Response({
            "success": False, 
            "errors": {"recaptcha": ["reCAPTCHA verification failed. Please try again."]}
        }, status=status.HTTP_400_BAD_REQUEST)

    serializer = SignupSerializer(data=request.data)
    if not serializer.is_valid():
        return Response({"success": False, "errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
    
    validated = serializer.validated_data

    try:
        with transaction.atomic():
            try:
                user = serializer.create_user(validated)

                UserProfile.objects.create(
                    user_id=user.id,
                )
            except Exception as e:
                return Response({"success": False, "errors": {"user": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            try:
                serializer.send_email_verification(user, request, validated)
            except Exception as e:
                return Response({"success": False, "errors": {"email": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        return Response({"success": True, "message": "Thanks for signing up! Please check your email to verify your account."}, status=status.HTTP_201_CREATED)

    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def resend_verification(request):
    # Verify reCAPTCHA
    recaptcha_token = request.data.get('recaptcha_token')
    recaptcha_result = verify_recaptcha(recaptcha_token, action='resend_verification')
    
    if not recaptcha_result['success']:
        return Response({
            "success": False, 
            "errors": {"recaptcha": ["reCAPTCHA verification failed. Please try again."]}
        }, status=status.HTTP_400_BAD_REQUEST)
    
    email = request.data.get('email')

    if not email:
        return Response({"success": False, "errors": {"email": ["Email is required."]}}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = User.objects.get(email=email)

        email_address = EmailAddress.objects.get(
            user=user,
            email=email
        )
        
        email_address.send_confirmation(request)
        return Response({"success": True, "message": "Verification email resent."}, status=status.HTTP_200_OK)
    
    except User.DoesNotExist:
        return Response({"success": False, "errors": {"email": ["No user found with this email."]}}, status=status.HTTP_400_BAD_REQUEST)
    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

def confirm_email(request, key):
    
    try:
        # HMAC-based confirmation
        confirmation = EmailConfirmationHMAC.from_key(key)
    except Exception:
        confirmation = None

    if confirmation is None:
        # Fallback to database-based confirmation
        confirmation = EmailConfirmation.objects.filter(key=key).first()

    if not confirmation:
        return render(request, 'account/email_verification/verification_failed.html', status=400)

    try:
        confirmation.confirm(request)
        
        # Send welcome email after successful verification
        try:
            user = confirmation.email_address.user
            
            # Render welcome email template
            html_message = render_to_string('account/welcoming_messages/welcoming_message.html', {
                'user': user,
            })
            
            # Send welcome email
            send_mail(
                subject='Welcome to SafeSpace',
                message=f'Hello {user.first_name or user.username},\n\nThank you for using our System. SafeSpace is a trusted environment where students can connect with the Guidance Office, seek support, and find peace of mind.\n\nThank you,\nThe DevDynamos Team',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                html_message=html_message,
                fail_silently=True,
            )
        except Exception as e:
            return Response({"success": False, "errors": {"email": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        return render(request, 'account/email_verification/verification_success.html')
    except Exception as e:
        return render(request, 'account/email_verification/verification_failed.html', status=500)

@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def signin(request):
    # Verify reCAPTCHA
    recaptcha_token = request.data.get('recaptcha_token')
    recaptcha_result = verify_recaptcha(recaptcha_token, action='login')
    
    if not recaptcha_result['success']:
        return Response({
            "success": False, 
            "errors": {"recaptcha": ["reCAPTCHA verification failed. Please try again."]}
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        email = request.data.get('email')
        password = request.data.get('password')

        if not email and not password:
            return Response({"success": False, "errors": {"non_field_errors": ["Email and password are required"]}}, status=status.HTTP_400_BAD_REQUEST)

        user = authenticate(username=email, password=password)

        if user is None:
            return Response({"success": False, "errors": {"non_field_errors": ["Invalid email or password"]}}, status=status.HTTP_401_UNAUTHORIZED)

        # Require verified email for non-superusers
        if not user.is_superuser:
            is_verified = EmailAddress.objects.filter(
                user = user, 
                email = user.email, 
                verified = True
            ).exists()
            if not is_verified:
                return Response({"success": False, "errors": {"non_field_errors": ["Email not verified"]}}, status=status.HTTP_401_UNAUTHORIZED)
            
        # Create JWT tokens (access + refresh). We'll store the access token in an HttpOnly cookie.
        refresh = RefreshToken.for_user(user)
        access_token = str(refresh.access_token)

        try:
            user_profile = UserProfile.objects.get(user_id=user.id)
            middle_name = user_profile.mname
            dob = user_profile.dob
            sex = user_profile.sex
            phone = user_profile.phone
            profile_img = user_profile.profile_img
            admission_year = user_profile.admission_year
        except UserProfile.DoesNotExist:
            middle_name = None
            dob = None
            sex = None
            phone = None
            profile_img = None
            admission_year = None

        response = Response({
            "success": True,
            "message": "Signed in successfully",
            "user": {
                "id": user.id,
                "email": user.email,
                "first_name": user.first_name,
                "middle_name": middle_name,
                "last_name": user.last_name,
                "dob": dob,
                "sex": sex,
                "phone": phone,
                "profile_img": profile_img,
                "admission_year": admission_year,
                "is_superuser": user.is_superuser,
            }
        })

        # Set cookie domain to 'localhost' in development for cross-port compatibility
        # In production, don't set domain to allow cross-origin cookies
        cookie_domain = 'localhost' if settings.DEBUG else None

        # Set HttpOnly cookie with the access token (short-lived)
        # CRITICAL: SameSite=None required for cross-domain authentication
        response.set_cookie(
            key='authToken',
            value=access_token,
            domain=cookie_domain,
            httponly=True,
            secure=True,  # Must be True when SameSite=None
            samesite='Lax' if settings.DEBUG else 'None',
            max_age=60*60 # 1 hour
        )

        # Set HttpOnly cookie for refresh token (longer-lived).
        response.set_cookie(
            key='refreshToken',
            value=str(refresh),
            domain=cookie_domain,
            httponly=True,
            secure=True,  # Must be True when SameSite=None
            samesite='Lax' if settings.DEBUG else 'None',
            max_age=60*60*24*7 # 7 days
        )

        return response
    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def current_user(request):
    user = request.user

    # This includes both group and user-assigned permissions
    all_permissions = sorted(list(user.get_all_permissions()))

    try:
        user_profile = UserProfile.objects.get(user_id=user.id)
        middle_name = user_profile.mname
        dob = user_profile.dob
        sex = user_profile.sex
        phone = user_profile.phone
        profile_img = user_profile.profile_img  
        admission_year = user_profile.admission_year
    except UserProfile.DoesNotExist:
        middle_name = None
        dob = None
        sex = None
        phone = None
        profile_img = None
        admission_year = None

    return Response({
        "id": user.id,
        "email": user.email,
        "first_name": user.first_name,
        "middle_name": middle_name,
        "last_name": user.last_name,
        "dob": dob,
        "sex": sex,
        "phone": phone,
        "profile_img": profile_img,
        "admission_year": admission_year,
        "is_superuser": user.is_superuser,
        "permissions": all_permissions,
    })

@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def logout_view(request):
    # Remove the auth cookie so the client no longer sends the access token
    response = Response({"success": True, "message": "Logged out successfully"}, status=status.HTTP_200_OK)
    
    cookie_domain = 'localhost' if settings.DEBUG else None
    
    # Delete cookies with proper SameSite setting to match how they were set
    response.delete_cookie("authToken", domain=cookie_domain, samesite='Lax' if settings.DEBUG else 'None')

    # blacklist refresh token if available in cookie and blacklist app is enabled
    try:
        refresh_token = request.COOKIES.get('refreshToken')
        if refresh_token:
            try:
                RefreshToken(refresh_token).blacklist()
            except Exception:
                pass
    except Exception:
        pass

    # Remove refresh cookie and CSRF token as well
    response.delete_cookie('refreshToken', domain=cookie_domain, samesite='Lax' if settings.DEBUG else 'None')
    response.delete_cookie("csrftoken", domain=cookie_domain, samesite='Lax' if settings.DEBUG else 'None')

    return response

@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def get_csrf(request):
    return Response({"detail": "csrf cookie set"})

def oauth_callback_exchange(request):
    """
    Regular Django view (not DRF) to handle OAuth callback.
    This ensures Django session middleware works properly.
    Exchanges the Django session (from OAuth) for JWT tokens and redirects to frontend.
    """
    try:
        # Check if user is authenticated via Django session (set by OAuth callback)
        if not request.user or not request.user.is_authenticated:
            frontend_url = settings.FRONTEND_URL.rstrip('/')
            return redirect(f"{frontend_url}/auth/google/callback?error=not_authenticated")
        
        user = request.user
        
        # Create JWT tokens
        refresh = RefreshToken.for_user(user)
        access_token = str(refresh.access_token)
        
        # Build redirect URL to frontend with success parameter
        frontend_url = settings.FRONTEND_URL.rstrip('/')
        redirect_url = f"{frontend_url}/auth/google/callback?success=true"
        
        response = redirect(redirect_url)
        
        # Set HttpOnly cookies with JWT tokens
        # In development, set domain to 'localhost' so cookies work across different ports
        cookie_domain = 'localhost' if settings.DEBUG else None
        
        # CRITICAL: SameSite=None required for cross-domain authentication
        response.set_cookie(
            key='authToken',
            value=access_token,
            domain=cookie_domain,
            httponly=True,
            secure=True,  # Must be True when SameSite=None
            samesite='Lax' if settings.DEBUG else 'None',
            max_age=60*60,  # 1 hour
        )

        response.set_cookie(
            key='refreshToken',
            value=str(refresh),
            domain=cookie_domain,
            httponly=True,
            secure=True,  # Must be True when SameSite=None
            samesite='Lax' if settings.DEBUG else 'None',
            max_age=60*60*24*7,  # 7 days
        )
        
        return response
    
    except Exception as e:
        # Redirect to frontend with error
        frontend_url = settings.FRONTEND_URL.rstrip('/')
        return redirect(f"{frontend_url}/auth/google/callback?error=authentication_failed")
    
@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def forgot_password(request):
    # Verify reCAPTCHA
    recaptcha_token = request.data.get('recaptcha_token')
    recaptcha_result = verify_recaptcha(recaptcha_token, action='forgot_password')
    
    if not recaptcha_result['success']:
        return Response({
            "success": False, 
            "errors": {"recaptcha": ["reCAPTCHA verification failed. Please try again."]}
        }, status=status.HTTP_400_BAD_REQUEST)

    email = request.data.get('email')

    if not email:
        return Response({"success": False, "errors": {"email": ["Email is required."]}}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        user = User.objects.filter(email=email).first()

        if not user:
            return Response({"success": False, "errors": {"email": ["Email does not exist."]}}, status=status.HTTP_400_BAD_REQUEST)

        email_address = EmailAddress.objects.filter(
            user=user,
            email=email,
            verified=True,
            primary=True
        ).first()

        if not email_address:
            return Response({"success": False, "errors": {"email": ["User email not verified."]}}, status=status.HTTP_400_BAD_REQUEST)

        # Generate unique token
        token = default_token_generator.make_token(user)
        expires_at = timezone.now() + timedelta(minutes=30)

        # Save token to database
        Password_Reset.objects.create(
            token=token,
            email=user.email,
            expires_at=expires_at,
        )

        # Build backend validation URL (this will redirect to frontend if valid)
        backend_base = request.build_absolute_uri('/').rstrip('/')
        reset_url = f"{backend_base}/accounts/validate_reset_token/?token={token}"

        # Render email template
        html_message = render_to_string('account/email_password_reset/password_reset.html', {
            'reset_url': reset_url,
            'user': user,
        })

        try:
            # Send password reset email
            send_mail(
                subject='SafeSpace Password Reset',
                message=f'Click here to reset your password: {reset_url} This link will expire in 30 minutes.', # Plain text fallback
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[email],
                html_message=html_message,
                fail_silently=False,
            )
        except Exception as e:
            return Response({"success": False, "errors": {"email": [f"Failed to send email: {str(e)}"]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        return Response({"success": True, "message": "Password reset link has been sent to your email."}, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def validate_reset_token(request):

    token = request.GET.get('token')
    
    try:
        # Find the reset token
        reset_record = Password_Reset.objects.filter(token=token, is_used=False).first()
        
        # Check if token is expired
        if timezone.now() > reset_record.expires_at:
            return render(request, 'account/email_password_reset/password_reset_expired.html', {
                'FRONTEND_URL': settings.FRONTEND_URL
            })
        
        # check if token is used
        if reset_record.is_used == True:
            return render(request, 'account/email_password_reset/password_reset_expired.html', {
                'FRONTEND_URL': settings.FRONTEND_URL
            })
        
        # Find the user
        user = User.objects.filter(email=reset_record.email).first()
        if not user:
            return render(request, 'account/email_password_reset/password_reset_expired.html', {
                'FRONTEND_URL': settings.FRONTEND_URL
            })
        
        # Verify the token is valid for this user
        if not default_token_generator.check_token(user, token):
            return render(request, 'account/email_password_reset/password_reset_expired.html', {
                'FRONTEND_URL': settings.FRONTEND_URL
            })
        
        # Token is valid, redirect to frontend reset form
        return redirect(f"{settings.FRONTEND_URL}/reset-password?token={token}")
    
    except Exception as e:
        return render(request, 'account/email_password_reset/password_reset_expired.html', {
            'FRONTEND_URL': settings.FRONTEND_URL
        })

@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def reset_password(request):
    # Verify reCAPTCHA
    recaptcha_token = request.data.get('recaptcha_token')
    recaptcha_result = verify_recaptcha(recaptcha_token, action='reset_password')
    
    if not recaptcha_result['success']:
        return Response({
            "success": False, 
            "errors": {"recaptcha": ["reCAPTCHA verification failed. Please try again."]}
        }, status=status.HTTP_400_BAD_REQUEST)

    token = request.data.get('token')
    new_password = request.data.get('password')

    if not token:
        return Response({"success": False, "errors": {"token": ["Reset token is required."]}}, status=status.HTTP_400_BAD_REQUEST)
    
    if not new_password:
        return Response({"success": False, "errors": {"password": ["New password is required."]}}, status=status.HTTP_400_BAD_REQUEST)
    
    if len(new_password) < 8:
        return Response({"success": False, "errors": {"password": ["Password must be at least 8 characters long."]}}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        # Find the reset token
        reset_record = Password_Reset.objects.filter(token=token, is_used=False).first()

        if not reset_record:
            return Response({"success": False, "errors": {"token": ["Invalid or expired reset token."]}}, status=status.HTTP_400_BAD_REQUEST)
        
        # Check if token is expired
        if timezone.now() > reset_record.expires_at:
            return Response({"success": False, "errors": {"token": ["Reset token has expired. Please request a new one."]}}, status=status.HTTP_400_BAD_REQUEST)
        
        # Find the user
        user = User.objects.filter(email=reset_record.email).first()
        if not user:
            return Response({"success": False, "errors": {"user": ["User not found."]}}, status=status.HTTP_400_BAD_REQUEST)
        
        # Verify the token is valid for this user
        if not default_token_generator.check_token(user, token):
            return Response({"success": False, "errors": {"token": ["Invalid reset token."]}}, status=status.HTTP_400_BAD_REQUEST)
        
        # Update password
        user.set_password(new_password)
        user.save()
        
        # Mark token as used
        reset_record.is_used = True
        reset_record.save()

        return Response({"success": True, "message": "Password has been reset successfully. You can now login with your new password."}, status=status.HTTP_200_OK)
    
    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['PATCH'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def update_user_details(request):
    # Pass the request into serializer context so validators (e.g., phone uniqueness)
    # can access the current user and exclude them from uniqueness checks.
    serializer = UserProfileSerializer(data=request.data, context={'request': request})

    if not serializer.is_valid():
        return Response({"success": False, "errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)    
    
    validated = serializer.validated_data
    user_id = request.user.id
    user = User.objects.get(id=user_id)

    try:
        try:
            # If a profile image file was uploaded (multipart/form-data), handle upload first
            profile_file = None
            if hasattr(request, 'FILES') and request.FILES.get('profile_img'):
                profile_file = request.FILES.get('profile_img')

                # Server-side validation for uploaded image (if present)
                if profile_file is not None:
                    allowed_prefix = 'image/'
                    allowed_mimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']
                    max_size = 5 * 1024 * 1024  # 5MB

                    content_type = getattr(profile_file, 'content_type', '')
                    file_size = getattr(profile_file, 'size', None)

                    if not content_type or (not content_type.startswith(allowed_prefix) and content_type not in allowed_mimes):
                        return Response({"success": False, "errors": {"profile_img": ["Uploaded file must be an image (png, jpeg, webp, gif)."]}}, status=status.HTTP_400_BAD_REQUEST)

                    if file_size is not None and file_size > max_size:
                        return Response({"success": False, "errors": {"profile_img": ["Uploaded image must be smaller than 5MB."]}}, status=status.HTTP_400_BAD_REQUEST)

                    # If there's a file, upload it and set the profile_img in validated data
                    public_url = upload_profile_image_file(user, profile_file)
                    if public_url:
                        profile, _ = UserProfile.objects.get_or_create(user_id=user.id)
                        profile.profile_img = public_url
                        profile.save()
                    else:
                        return Response({"success": False, "errors": {"profile_img": ["Failed to upload image."]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            serializer.create_or_update_user_profile(user, validated)
        except Exception as e:
            return Response({"success": False, "errors": {"user_profile": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        if validated.get("password") is not None and len(validated.get("password")) < 8:
            return Response({"success": False, "errors": {"password": ["Password must be at least 8 characters long."]}}, status=status.HTTP_400_BAD_REQUEST)
          
        if validated.get("first_name") is not None:
            user.first_name = validated["first_name"]
        if validated.get("last_name") is not None:
            user.last_name = validated["last_name"]
        if validated.get("password") is not None:
            user.set_password(validated["password"])

        user.save()

        return Response({"success": True, "message": "User details updated successfully."}, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
def upload_profile_image_file(user, file_obj):
    """
    Uploads a user-provided file-like object to Supabase storage as a 200x200 thumbnail
    and returns the public URL. Original file is not stored.
    """
    try:
        supabase_url = settings.SUPABASE_URL
        supabase_key = settings.SUPABASE_SERVICE_ROLE_KEY
        bucket = "images"

        supabase = create_client(supabase_url, supabase_key)

        # Determine extension (always use .png for thumbnail)
        thumb_path = f"profile-pictures/user_{user.id}.png"

        # Read content bytes
        content = file_obj.read()

        # If Pillow is available, create a 200x200 thumbnail
        if Image is not None:
            try:
                image = Image.open(io.BytesIO(content))
                if image.mode not in ("RGB", "RGBA"):
                    image = image.convert("RGB")

                # Create a centered square thumbnail 200x200
                thumb = ImageOps.fit(image, (200, 200), Image.LANCZOS)

                thumb_buf = io.BytesIO()
                thumb.save(thumb_buf, format="PNG")
                thumb_buf.seek(0)
                thumb_bytes = thumb_buf.read()

                # Upload thumbnail only
                supabase.storage.from_(bucket).upload(
                    thumb_path,
                    thumb_bytes,
                    {"upsert": "true", "content-type": "image/png"}
                )
            except Exception:
                logger.exception(f"Failed to create/upload thumbnail for user {getattr(user, 'id', 'unknown')}")
                return None
        else:
            logger.warning("Pillow not available, cannot create thumbnail.")
            return None

        # Return public URL
        public = supabase.storage.from_(bucket).get_public_url(thumb_path)
        if isinstance(public, str):
            return public
        elif isinstance(public, dict):
            return public.get("publicURL") or public.get("publicUrl") or (public.get("data") or {}).get("publicUrl")

        return None

    except Exception as e:
        logger.exception(f"Failed to upload profile image for user {getattr(user, 'id', 'unknown')}: {e}")
        return None
    
@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def get_user_count(request):
    try:
        # Return a list of non-superuser profiles so frontend can compute count
        profiles = (
            UserProfile.objects.filter(user__is_superuser=False, user__is_active=True)
            .select_related('user')
            .values('user__id', 'user__email', 'fname', 'lname')
        )
        visitors = []
        for p in profiles:
            visitors.append({
                'id': p.get('user__id'),
                'email': p.get('user__email'),
                'first_name': p.get('fname') or '',
                'last_name': p.get('lname') or '',
            })

        return Response({"success": True, "visitors": visitors}, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def set_admission_year(request):
    try:
        user = request.user
        admission_year = request.data.get('admission_year')

        if user.is_superuser:
            return Response({"success": False, "message": "Superuser does not require an admission year."}, status=status.HTTP_200_OK)

        if admission_year is None:
            return Response({"success": False, "errors": {"admission_year": ["Admission year is required."]}}, status=status.HTTP_400_BAD_REQUEST)

        profile, created = UserProfile.objects.get_or_create(user=user)

        # Disable editing after first input
        if profile.admission_year is not None:
            return Response({"success": False, "errors": {"admission_year": ["Admission year cannot be edited."]}}, status=status.HTTP_400_BAD_REQUEST)

        admission_year = int(admission_year)
        current_year = timezone.now().year

        if admission_year > current_year or admission_year < (current_year - 6):
            return Response({"success": False, "errors": {"admission_year": ["Invalid admission year."]}}, status=status.HTTP_400_BAD_REQUEST)

        profile.admission_year = admission_year
        profile.save()

        return Response({"success": True, "message": "Admission year added successfully."}, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def calculate_access_year(request):
    try:
        user = request.user
        profile = UserProfile.objects.filter(user=user).first()

        if user.is_superuser:
            return Response({"success": False, "message": "Superuser does not require an admission year."}, status=status.HTTP_200_OK)

        if not profile or profile.admission_year is None:
            return Response({"success": False, "errors": {"admission_year": ["Admission year not set."]}}, status=status.HTTP_400_BAD_REQUEST)

        current_year = timezone.now().year
        total_access_years = 6
        used_years = current_year - profile.admission_year
        remaining_years = total_access_years - used_years

        # Expired
        if remaining_years <= 0:
            return Response({
                "success": True,
                "access_year": 0,
                "message": "Your account will be deactivated because your 6-year access has expired."
            }, status=status.HTTP_200_OK)

        # Warning if 1 year left
        if remaining_years == 1:
            message = "Warning: You only have 1 year of access remaining on this account."
        else:
            message = f"You have {remaining_years} years of access remaining on this account."

        return Response({"success": True, "access_year": remaining_years, "message": message}, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def list_expired_access(request):
    try:
        current_year = timezone.now().year
        total_access_years = 6

        # Annotate each profile with used_years
        profiles = UserProfile.objects.filter(
            user__is_superuser=False,
            user__is_active=True,
            admission_year__isnull=False
        ).select_related('user').annotate(
            used_years=ExpressionWrapper(
                current_year - F('admission_year'),
                output_field=IntegerField()
            )
        ).filter(used_years__gte=total_access_years)

        expired_users = [
            {
                "first_name": p.fname,
                "middle_name": p.mname,
                "last_name": p.lname,
                "email": p.user.email,
                "dob": p.dob,
                "sex": p.sex,
                "phone": p.phone,
                "admission_year": p.admission_year,
                "used_years": p.used_years,
                "total_access_years": total_access_years
            }
            for p in profiles
        ]

        return Response({"success": True, "expired_users": expired_users, "count": len(expired_users)}, status=200)
    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=500)

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def count_near_expiration(request):
    try:
        current_year = timezone.now().year
        total_access_years = 6

        count = UserProfile.objects.filter(
            user__is_superuser=False,
            user__is_active=True,
            admission_year__isnull=False
        ).annotate(
            used_years=ExpressionWrapper(current_year - F('admission_year'), output_field=IntegerField()),
            remaining_years=ExpressionWrapper(total_access_years - (current_year - F('admission_year')), output_field=IntegerField())
        ).filter(remaining_years=1).count()

        return Response({"success": True, "near_expiration_count": count}, status=200)
    
    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=500)

@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def deactivate_expired_user(request):
    try:
        user_email = request.data.get('email')

        if not user_email:
            return Response(
                {"success": False, "errors": {"email": ["Email is required."]}},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = User.objects.filter(email=user_email, is_superuser=False).first()
        if not user:
            return Response(
                {"success": False, "errors": {"email": ["User not found or cannot be deactivated."]}},
                status=status.HTTP_400_BAD_REQUEST
            )

        user.is_active = False
        user.save()

        return Response(
            {"success": True, "message": f"User {user.email} has been deactivated."},
            status=status.HTTP_200_OK
        )
    except Exception as e:
        return Response(
            {"success": False, "errors": {"non_field_errors": ["Failed to deactivate user."]}},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def deactivate_all_expired_users(request):
    try:
        current_year = timezone.now().year
        total_access_years = 6

        # Bulk deactivate directly in DB
        updated_count = User.objects.filter(
            is_superuser=False,
            is_active=True,
            userprofile__admission_year__lte=current_year - total_access_years
        ).update(is_active=False)

        if updated_count == 0:
            return Response(
                {"success": False, "message": "No expired users to deactivate."},
                status=status.HTTP_200_OK
            )

        return Response({"success": True, "count": updated_count}, status=status.HTTP_200_OK)

    except Exception as e:
        return Response(
            {"success": False, "errors": {"non_field_errors": [str(e)]}},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def display_expired_user(request):
    try:
        users = UserProfile.objects.select_related("user").filter(
        user__is_active=False,
        user__is_superuser=False
        ).values(
            "fname",
            "mname",
            "lname",
            "user__email",
            "dob",
            "sex",
            "phone",
        )

        return Response({"success": True, "users": list(users)}, status=status.HTTP_200_OK)
    
    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['DELETE'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def delete_all_inactive_user(request):
    try:
        inactive_users = User.objects.filter(is_superuser=False, is_active=False)

        if not inactive_users.exists():
            return Response(
                {"success": False, "errors": {"message": ["No inactive user accounts found"]}},
                status=status.HTTP_404_NOT_FOUND
            )

        # ---- SUPABASE CLEANUP ----
        try:
            supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
            bucket = "images"

            # Get only the profile image paths of inactive users
            image_paths = (
                UserProfile.objects
                .filter(user_id__in=inactive_users.values_list("id", flat=True))
                .exclude(profile_img__isnull=True)
                .exclude(profile_img__exact="")
                .values_list("profile_img", flat=True)
            )

            # Convert queryset to unique list
            image_paths = list(set(image_paths))

            if image_paths:
                try:
                    # Try removing in bulk
                    supabase.storage.from_(bucket).remove(image_paths)
                except Exception:
                    # Fallback: remove one-by-one
                    for key in image_paths:
                        try:
                            supabase.storage.from_(bucket).remove([key])
                        except Exception:
                            logger.debug(f"Supabase could not delete file: {key}")

        except Exception:
            logger.exception("Supabase cleanup error")

        # ---- DELETE DATABASE RECORDS ----
        deleted_count = inactive_users.count()
        inactive_users.delete()

        return Response(
            {"success": True, "message": f"{deleted_count} inactive user account(s) deleted"},
            status=status.HTTP_200_OK
        )

    except Exception as e:
        return Response(
            {"success": False, "errors": {"exception": [str(e)]}},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )