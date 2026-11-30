from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

from django.db import transaction
from django.db.models import Count, Q, F, Func, Value
from django.db.models.functions import ExtractYear, ExtractMonth, ExtractDay
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.contrib.auth import authenticate
import datetime
import traceback

from .models import Purpose_Visit, Visitor_LogBook, UsedForAnalytics
from .serializers import VisitorLogBookSerializer
from .authentication import AdminCookieJWTAuthentication
from accounts.authentication import CookieJWTAuthentication
from accounts.recaptcha import verify_recaptcha
from accounts.models import UserProfile
from django.conf import settings

@api_view(['GET'])
@authentication_classes([AdminCookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def get_purpose_visit(request):
    purpose_visits = Purpose_Visit.objects.all().values()
    return Response({"purpose_visit": list(purpose_visits)}, status=status.HTTP_200_OK)

@api_view(['POST'])
@authentication_classes([AdminCookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def add_visitor_logbook(request):
    # Verify reCAPTCHA
    recaptcha_token = request.data.get('recaptcha_token')
    recaptcha_result = verify_recaptcha(recaptcha_token, action='visitor_logbook')
    
    if not recaptcha_result['success']:
        return Response({
            "success": False, 
            "errors": {"recaptcha": ["reCAPTCHA verification failed. Please try again."]}
        }, status=status.HTTP_400_BAD_REQUEST)
    
    serializer = VisitorLogBookSerializer(data=request.data)
    if not serializer.is_valid():
        return Response({"success": False, "errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

    validated_data = serializer.validated_data
    
    try:
        with transaction.atomic():
            serializer.create_visitor_logbook(validated_data)

        return Response({"success": True, "message": "Successfully added."}, status=status.HTTP_201_CREATED)

    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def get_today_visitors(request):
    """Return visitor logbook entries created today."""
    try:
        today = timezone.localdate()
        visitors = (
            Visitor_LogBook.objects.filter(created_at__date=today)
            .values(
                'vl_id',
                'vl_fullname',
                'vl_program',
                'vl_description',
                'created_at',
                'pv_id__pv_name',
            )
        )

        visitor_list = []
        for v in visitors:
            visitor_list.append({
                'id': v.get('vl_id'),
                'fullname': v.get('vl_fullname'),
                'program': v.get('vl_program'),
                'description': v.get('vl_description'),
                'created_at': v.get('created_at'),
                'purpose': v.get('pv_id__pv_name'),
            })

        return Response({'visitors': visitor_list}, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def admin_signin(request):
    # Verify reCAPTCHA
    recaptcha_token = request.data.get('recaptcha_token')
    recaptcha_result = verify_recaptcha(recaptcha_token, action='admin_login')
    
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

        # Restrict access to ONLY superusers
        if not user.is_superuser:
            return Response(
            {"success": False, "errors": {"non_field_errors": ["Access denied. Only administrators can sign in."]}},
            status=status.HTTP_403_FORBIDDEN
        )
            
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
        except UserProfile.DoesNotExist:
            middle_name = None
            dob = None
            sex = None
            phone = None
            profile_img = None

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
                "is_superuser": user.is_superuser,
            }
        })

        # Set cookie domain to 'localhost' in development for cross-port compatibility
        # In production, don't set domain to allow cross-origin cookies
        cookie_domain = 'localhost' if settings.DEBUG else None

        # Set HttpOnly cookie with the access token (short-lived)
        # CRITICAL: SameSite=None required for cross-domain authentication
        response.set_cookie(
            key='adminAuthToken',
            value=access_token,
            domain=cookie_domain,
            httponly=True,
            secure=True,  # Must be True when SameSite=None
            samesite='Lax' if settings.DEBUG else 'None',
            max_age=60*60 # 1 hour
        )

        # Set HttpOnly cookie for refresh token (longer-lived).
        response.set_cookie(
            key='adminRefreshToken',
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
@authentication_classes([AdminCookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def current_admin(request):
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
    except UserProfile.DoesNotExist:
        middle_name = None
        dob = None
        sex = None
        phone = None
        profile_img = None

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
        "is_superuser": user.is_superuser,
        "permissions": all_permissions,
    })

@api_view(['POST'])
@authentication_classes([AdminCookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def logout_view(request):
    # Remove the auth cookie so the client no longer sends the access token
    response = Response({"success": True, "message": "Logged out successfully"}, status=status.HTTP_200_OK)
    
    cookie_domain = 'localhost' if settings.DEBUG else None
    
    # Delete cookies with proper SameSite setting to match how they were set
    response.delete_cookie("adminAuthToken", domain=cookie_domain, samesite='Lax' if settings.DEBUG else 'None')

    # blacklist refresh token if available in cookie and blacklist app is enabled
    try:
        refresh_token = request.COOKIES.get('adminRefreshToken')
        if refresh_token:
            try:
                RefreshToken(refresh_token).blacklist()
            except Exception:
                pass
    except Exception:
        pass

    # Remove refresh cookie and CSRF token as well
    response.delete_cookie('adminRefreshToken', domain=cookie_domain, samesite='Lax' if settings.DEBUG else 'None')
    response.delete_cookie("csrftoken", domain=cookie_domain, samesite='Lax' if settings.DEBUG else 'None')

    return response

@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def get_csrf(request):
    return Response({"detail": "csrf cookie set"})

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def fetch_available_years(request):
    try:
        years_qs = (
            Visitor_LogBook.objects
            .annotate(year=ExtractYear('created_at'))
            .values_list('year', flat=True)
            .distinct()
            .order_by('-year')
        )
        years = [int(y) for y in years_qs if y is not None]
        return Response({"years": years}, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def fetch_monthly_counts(request):
    try:
        year = request.query_params.get('year')
        
        if not year:
            return Response({"error": "year query parameter is required"}, status=status.HTTP_400_BAD_REQUEST)

        qs = (
            Visitor_LogBook.objects
            .annotate(month=ExtractMonth('created_at'))
            .annotate(year=ExtractYear('created_at'))
            .filter(year=year)
            .values('month')
            .annotate(count=Count('pk'))
            .order_by('month')
        )

        months = [{"month": int(item['month']), "count": int(item['count'])} for item in qs]

        # Ensure months 1..12
        counts_map = {m['month']: m['count'] for m in months}
        result = []
        for m in range(1, 13):
            result.append({"month": m, "count": counts_map.get(m, 0)})

        return Response({"months": result}, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def fetch_truncated_monthly_counts(request):
    """Return stored/truncated analytics counts per month so charts can show
    historical counts even after real data was deleted.

    Query params:
      - year (optional): integer year to filter stored analytics

    Response format mirrors `fetch_monthly_counts`: {"months": [{"month":1,"count":0}, ...]}
    """
    try:
        year = request.query_params.get('year')

        qs = UsedForAnalytics.objects.all()
        if year:
            try:
                year_int = int(year)
                qs = qs.filter(ua_year=year_int)
            except Exception:
                return Response({"error": "invalid year parameter"}, status=status.HTTP_400_BAD_REQUEST)

        # Helper to map common month strings/abbreviations to month number
        month_map = {
            'jan': 1, 'january': 1,
            'feb': 2, 'february': 2,
            'mar': 3, 'march': 3,
            'apr': 4, 'april': 4,
            'may': 5,
            'jun': 6, 'june': 6,
            'jul': 7, 'july': 7,
            'aug': 8, 'august': 8,
            'sep': 9, 'sept': 9, 'september': 9,
            'oct': 10, 'october': 10,
            'nov': 11, 'november': 11,
            'dec': 12, 'december': 12,
        }

        counts_map = {}
        for item in qs:
            ua_month = item.ua_month
            ua_count = int(item.ua_count or 0)

            month_num = None
            # Try numeric first
            try:
                if isinstance(ua_month, int):
                    month_num = int(ua_month)
                else:
                    mstr = str(ua_month).strip()
                    if mstr.isdigit():
                        month_num = int(mstr)
                    else:
                        key = mstr.lower()
                        # try full and 3-letter keys
                        month_num = month_map.get(key) or month_map.get(key[:3])
            except Exception:
                month_num = None

            if month_num and 1 <= month_num <= 12:
                counts_map[month_num] = counts_map.get(month_num, 0) + ua_count

        result = []
        for m in range(1, 13):
            result.append({"month": m, "count": int(counts_map.get(m, 0))})

        return Response({"months": result}, status=status.HTTP_200_OK)

    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def fetch_total_visitors(request):
    try:
        month = request.query_params.get('month')
        year = request.query_params.get('year')
        day = request.query_params.get('day')
        date_iso = request.query_params.get('date')
        
        qs = Visitor_LogBook.objects.all()
        # If a full ISO date is provided, prefer that (YYYY-MM-DD)
        if date_iso:
            try:
                date_obj = datetime.date.fromisoformat(date_iso)
                qs = qs.filter(created_at__date=date_obj)
                total = qs.count()
                return Response({"total": int(total)}, status=status.HTTP_200_OK)
            except Exception:
                return Response({"error": "invalid date format, expected YYYY-MM-DD"}, status=status.HTTP_400_BAD_REQUEST)

        if year:
            qs = qs.annotate(year=ExtractYear('created_at')).filter(year=year)
        if month:
            qs = qs.annotate(month=ExtractMonth('created_at')).filter(month=month)
        if day:
            # filter by day of month
            qs = qs.annotate(day=ExtractDay('created_at')).filter(day=day)

        total = qs.count()
        return Response({"total": int(total)}, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def fetch_visitors(request):
    """Return visitor entries filtered by year/month/day and optional search query.

    Query params supported: year (required), month (1-12), day (1-31), date (YYYY-MM-DD), q (search string)
    """
    try:
        year = request.query_params.get('year')
        month = request.query_params.get('month')
        day = request.query_params.get('day')
        date_iso = request.query_params.get('date')
        q = request.query_params.get('q')

        qs = Visitor_LogBook.objects.all()

        # If exact date provided, filter directly
        if date_iso:
            try:
                date_obj = datetime.date.fromisoformat(date_iso)
                qs = qs.filter(created_at__date=date_obj)
            except Exception:
                return Response({"error": "invalid date format, expected YYYY-MM-DD"}, status=status.HTTP_400_BAD_REQUEST)
        else:
            if year:
                qs = qs.annotate(year=ExtractYear('created_at')).filter(year=year)
            if month:
                qs = qs.annotate(month=ExtractMonth('created_at')).filter(month=month)
            if day:
                qs = qs.annotate(day=ExtractDay('created_at')).filter(day=day)

        if q:
            qstr = q.strip()
            qs = qs.filter(
                Q(vl_fullname__icontains=qstr) |
                Q(vl_program__icontains=qstr) |
                Q(vl_description__icontains=qstr) |
                Q(pv_id__pv_name__icontains=qstr)
            )

        # order newest first
        qs = qs.order_by('-created_at')

        qs = qs.values('vl_id', 'vl_fullname', 'vl_program', 'vl_description', 'created_at', 'pv_id__pv_name')

        visitor_list = []
        for v in qs:
            visitor_list.append({
                'id': v.get('vl_id'),
                'fullname': v.get('vl_fullname'),
                'program': v.get('vl_program'),
                'description': v.get('vl_description'),
                'created_at': v.get('created_at'),
                'purpose': v.get('pv_id__pv_name'),
            })

        return Response({'visitors': visitor_list}, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def fetch_visitor_frequency(request):
    try:
        year = request.query_params.get('year')
        month = request.query_params.get('month')
        q = request.query_params.get('q')

        qs = Visitor_LogBook.objects.all()

        # Filter by year/month
        if year:
            qs = qs.annotate(year=ExtractYear('created_at')).filter(year=year)
        if month and month != "All Months":
            qs = qs.annotate(month=ExtractMonth('created_at')).filter(month=month)

        # Filter by search query
        if q and q.strip():
            search = q.strip()
            qs = qs.filter(
                Q(vl_fullname__icontains=search) |
                Q(vl_program__icontains=search) |
                Q(pv_id__pv_name__icontains=search)
            )

        # Normalize names in DB (remove dots, lowercase, trim spaces)
        qs = qs.annotate(
            normalized_name=Func(
                Func(F('vl_fullname'), Value('.'), Value(''), function='REPLACE'),
                function='LOWER'
            )
        )

        # Group by normalized name and program, count visits
        grouped = (
            qs.values('normalized_name', 'vl_program')
            .annotate(visit_count=Count('vl_id'))
        )

        # Find most frequent purpose per normalized_name + program
        most_freq_purpose = (
            qs.values('normalized_name', 'vl_program', 'pv_id__pv_name')
            .annotate(purpose_count=Count('vl_id'))
            .order_by('normalized_name', '-purpose_count')
        )

        # Convert most frequent purpose to a dict for fast lookup
        purpose_map = {}
        for item in most_freq_purpose:
            key = (item['normalized_name'], item['vl_program'])
            if key not in purpose_map:
                purpose_map[key] = item['pv_id__pv_name']

        # Build final result
        result = []
        for item in grouped:
            key = (item['normalized_name'], item['vl_program'])
            result.append({
                'fullname': item['normalized_name'],
                'program': item['vl_program'],
                'visit_count': item['visit_count'],
                'most_frequent_purpose': purpose_map.get(key, 'N/A')
            })

        # Sort by visit_count desc, then fullname
        result.sort(key=lambda x: (-x['visit_count'], x['fullname']))

        return Response({'frequency': result}, status=status.HTTP_200_OK)

    except Exception as e:
        print(f"Error in fetch_visitor_frequency: {traceback.format_exc()}")
        return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
@api_view(['DELETE'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def truncate_visitor_logbook(request):
    try:
        with transaction.atomic():
            # Aggregate counts by year and month so we can store them for analytics
            agg_qs = (
                Visitor_LogBook.objects
                .annotate(year=ExtractYear('created_at'))
                .annotate(month=ExtractMonth('created_at'))
                .values('year', 'month')
                .annotate(count=Count('pk'))
            )

            # capture timezone-aware now for a full timestamp to return to frontend
            now = timezone.now()
            # model stores only a DateField, so persist the date portion
            today = now.date()
            created_entries = 0
            for item in agg_qs:
                y = item.get('year')
                m = item.get('month')
                cnt = int(item.get('count') or 0)
                if y is None or m is None:
                    continue
                # store month as numeric string to make parsing reliable on read side
                UsedForAnalytics.objects.create(
                    ua_count=cnt,
                    ua_month=str(int(m)),
                    ua_year=int(y),
                    ua_date_truncated=now,
                )
                created_entries += 1

            # Now delete the visitor records
            deleted_count, _ = Visitor_LogBook.objects.all().delete()

            if deleted_count == 0:
                return Response({"success": False, "message": "No records to delete."}, status=status.HTTP_400_BAD_REQUEST)

            resp = {
                "success": True,
                "message": "Visitor logbook truncated successfully.",
                # return full ISO datetime so frontend shows realtime timestamp
                "timestamp": now.isoformat(),
                "created_analytics_rows": created_entries,
            }
            # include actor information when available
            try:
                user = request.user
                if user and hasattr(user, 'id'):
                    resp['performed_by'] = user.get_username()
            except Exception:
                pass

            return Response(resp, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({"success": False, "errors": {"non_field_errors": [str(e)]}}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
