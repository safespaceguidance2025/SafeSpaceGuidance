from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.authentication import get_authorization_header
from rest_framework import exceptions


class AdminCookieJWTAuthentication(JWTAuthentication):
    """
    Authenticate using JWT provided in the Authorization header (Bearer) or fallback
    to a cookie named `adminAuthToken`.

    Uses SimpleJWT's validation helpers so tokens validated from cookie or header
    are treated the same.
    """

    def authenticate(self, request):
        # Prefer Authorization header if present
        auth = get_authorization_header(request).split()
        if auth and auth[0].lower() == b'bearer':
            return super().authenticate(request)

        # Fallback to admin cookie
        raw_token = request.COOKIES.get('adminAuthToken')
        if not raw_token:
            return None

        try:
            validated_token = self.get_validated_token(raw_token)
            user = self.get_user(validated_token)
        except Exception:
            raise exceptions.AuthenticationFailed('Invalid token')

        return (user, validated_token)
