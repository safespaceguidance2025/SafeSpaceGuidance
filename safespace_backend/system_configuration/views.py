from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import IsAdminUser, AllowAny
from accounts.authentication import CookieJWTAuthentication
from rest_framework.response import Response
from .serializers import AdminSerializer
from django.db import transaction
from supabase import create_client
from django.conf import settings
import mimetypes
import logging
from rest_framework import status
from django.contrib.auth.models import User
from accounts.models import UserProfile
from uuid import uuid4
from rest_framework.decorators import permission_classes

logger = logging.getLogger(__name__)

@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAdminUser])
def create_admin_account(request):

    serializer = AdminSerializer(data=request.data)
    if not serializer.is_valid():
        return Response({"success": False, "errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
    
    validated = serializer.validated_data

    try:
        with transaction.atomic():
            try:
                user = serializer.create_user(validated)
                serializer.create_user_profile(user, validated)
                serializer.create_email_address(user, validated)
            except Exception as e:
                return Response({"success": False, "errors": {"user": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        return Response({"success": True, "message": "Sucessfully Signed Up"}, status=status.HTTP_201_CREATED)

    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAdminUser])
def display_all_admin_accounts(request):

    admins = UserProfile.objects.select_related("user").filter(
    user__is_staff=True,
    user__is_superuser=True,
    user__is_active=True,
    ).exclude(
        user=request.user
    ).values(
        "fname",
        "mname",
        "lname",
        "user__email",
        "dob",
        "sex",
        "phone",
    )

    return Response({"success": True, "admins": list(admins)}, status=status.HTTP_200_OK)

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAdminUser])
def display_deactivated_admin_accounts(request):

    admins = UserProfile.objects.select_related("user").filter(
    user__is_staff=True,
    user__is_superuser=True,
    user__is_active=False,
    ).values(
        "fname",
        "mname",
        "lname",
        "user__email",
        "dob",
        "sex",
        "phone",
    )

    return Response({"success": True, "admins": list(admins)}, status=status.HTTP_200_OK)

@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAdminUser])
def deactivate_admin_account(request):

    try:
        email = request.data.get("email")
        if not email:
            return Response({"success": False, "errors": {"email": ["No email provided"]}}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response({"success": False, "errors": {"email": ["User not found"]}}, status=status.HTTP_404_NOT_FOUND)

        user.is_active = False
        user.save()

        return Response({"success": True, "message": "User activated"}, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"success": False, "errors": {"exception": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAdminUser])
def activate_admin_account(request):
 
    try:
        email = request.data.get("email")
        if not email:
            return Response({"success": False, "errors": {"email": ["No email provided"]}}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response({"success": False, "errors": {"email": ["User not found"]}}, status=status.HTTP_404_NOT_FOUND)

        user.is_active = True
        user.save()

        return Response({"success": True, "message": "User deactivated"}, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"success": False, "errors": {"exception": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['DELETE'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAdminUser])
def delete_all_inactive_admin_account(request):
    try:
        inactive_admin = User.objects.filter(is_superuser=True, is_active=False)

        if not inactive_admin.exists():
            return Response(
                {"success": False, "errors": {"message": ["No inactive admin accounts found"]}},
                status=status.HTTP_404_NOT_FOUND
            )

        # ---- SUPABASE CLEANUP ----
        try:
            supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
            bucket = "images"

            # Get only the profile image paths of inactive users
            image_paths = (
                UserProfile.objects
                .filter(user_id__in=inactive_admin.values_list("id", flat=True))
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
        deleted_count = inactive_admin.count()
        inactive_admin.delete()

        return Response(
            {"success": True, "message": f"{deleted_count} inactive admin account(s) deleted"},
            status=status.HTTP_200_OK
        )

    except Exception as e:
        return Response(
            {"success": False, "errors": {"exception": [str(e)]}},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAdminUser])
def upload_system_picture(request):

    try:
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({"success": False, "errors": {"file": ["No file provided"]}}, status=status.HTTP_400_BAD_REQUEST)

        # Validate file size (max 5 MB)
        max_size = 5 * 1024 * 1024
        if hasattr(file_obj, 'size') and file_obj.size > max_size:
            return Response({"success": False, "errors": {"file": ["File too large. Maximum size is 5 MB."]}}, status=status.HTTP_400_BAD_REQUEST)

        # Validate content type is image/*
        content_type = getattr(file_obj, 'content_type', None) or mimetypes.guess_type(file_obj.name)[0]
        if not content_type or not str(content_type).startswith('image/'):
            return Response({"success": False, "errors": {"file": ["Invalid file type. Only image files are allowed."]}}, status=status.HTTP_400_BAD_REQUEST)

        supabase_url = settings.SUPABASE_URL
        supabase_key = settings.SUPABASE_SERVICE_ROLE_KEY
        bucket = "images"

        supabase = create_client(supabase_url, supabase_key)

        filename = f"system-pictures/{uuid4().hex}_{file_obj.name}"
        # Read content (size already validated)
        content = file_obj.read()
        ctype = content_type or 'application/octet-stream'

        # Upload
        supabase.storage.from_(bucket).upload(filename, content, {"upsert": "true", "content-type": ctype})

        # Get public URL
        public = supabase.storage.from_(bucket).get_public_url(filename)
        if isinstance(public, dict):
            public_url = public.get("publicURL") or public.get("publicUrl")
        else:
            public_url = public

        if public_url and isinstance(public_url, str):
            # return a sized public URL (match other uploads)
            public_url += "=s200-c"
            return Response({"success": True, "url": public_url}, status=status.HTTP_201_CREATED)
        else:
            return Response({"success": False, "errors": {"upload": ["Failed to obtain public URL"]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    except Exception as e:
        logger.exception("Failed to upload system picture: %s", e)
        return Response({"success": False, "errors": {"exception": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([AllowAny])
def list_system_pictures(request):

    try:
        supabase_url = settings.SUPABASE_URL
        supabase_key = settings.SUPABASE_SERVICE_ROLE_KEY
        bucket = "images"

        supabase = create_client(supabase_url, supabase_key)

        # Attempt to list objects under the folder
        try:
            res = supabase.storage.from_(bucket).list("system-pictures")
        except Exception:
            # Some versions expect a dict arg or different signature — try without args
            res = supabase.storage.from_(bucket).list()

        items = []
        if isinstance(res, dict) and res.get("data"):
            data = res.get("data")
        else:
            data = res or []

        for it in data:
            # it may be a dict with 'name' or a simple string
            name = None
            if isinstance(it, dict):
                name = it.get("name") or it.get("Key") or it.get("key")
            elif isinstance(it, str):
                name = it

            if not name:
                continue

            # Ensure full path includes folder
            fullpath = name if name.startswith("system-pictures/") else f"system-pictures/{name}"

            public = supabase.storage.from_(bucket).get_public_url(fullpath)
            # Normalize different shapes returned by the supabase client
            public_url = None
            if isinstance(public, str):
                public_url = public
            elif isinstance(public, dict):
                public_url = (
                    public.get("publicURL")
                    or public.get("publicUrl")
                    or (public.get("data") or {}).get("publicUrl")
                    or (public.get("data") or {}).get("publicURL")
                )

            # Ensure we only return a usable absolute URL
            if public_url:
                public_url = str(public_url)
                if not public_url.startswith("http"):
                    public_url = None

            items.append({"key": fullpath, "url": public_url})

        return Response({"success": True, "items": items}, status=status.HTTP_200_OK)

    except Exception as e:
        logger.exception("Failed to list system pictures: %s", e)
        return Response({"success": False, "errors": {"exception": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAdminUser])
def delete_system_picture(request):

    try:
        key = request.data.get("key")
        if not key:
            return Response({"success": False, "errors": {"key": ["No key provided"]}}, status=status.HTTP_400_BAD_REQUEST)

        supabase_url = settings.SUPABASE_URL
        supabase_key = settings.SUPABASE_SERVICE_ROLE_KEY
        bucket = "images"

        supabase = create_client(supabase_url, supabase_key)

        # Attempt to remove the object
        try:
            res = supabase.storage.from_(bucket).remove([key])
        except Exception as e:
            logger.exception("Supabase remove error: %s", e)
            return Response({"success": False, "errors": {"delete": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # res may indicate success if no exception
        return Response({"success": True}, status=status.HTTP_200_OK)

    except Exception as e:
        logger.exception("Failed to delete system picture: %s", e)
        return Response({"success": False, "errors": {"exception": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)