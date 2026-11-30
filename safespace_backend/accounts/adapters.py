from allauth.account.adapter import DefaultAccountAdapter
from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from django.core.mail import EmailMultiAlternatives, send_mail
from django.template.loader import render_to_string
from django.template import TemplateDoesNotExist
from django.conf import settings
from .models import UserProfile
import threading
import logging
from django.contrib.auth.models import User
import requests
from supabase import create_client
import mimetypes

logger = logging.getLogger(__name__)

class AsyncAccountAdapter(DefaultAccountAdapter):

    def _safe_render(self, template_name, context):
     
        try:
            return render_to_string(template_name, context)
        except TemplateDoesNotExist:
            # Try a likely alternative location by swapping the folder name
            alt = template_name.replace('/email/', '/email_verification/')
            try:
                return render_to_string(alt, context)
            except TemplateDoesNotExist:
                logger.debug('Template not found: %s or %s', template_name, alt)
                return ''

    def send_mail(self, template_prefix, email, context):
        subject = self._safe_render(f"{template_prefix}_subject.txt", context).strip() or 'Please confirm your email'
        body_txt = self._safe_render(f"{template_prefix}_message.txt", context)
        body_html = self._safe_render(f"{template_prefix}_message.html", context)

        msg = EmailMultiAlternatives(subject, body_txt, to=[email])
        if body_html:
            msg.attach_alternative(body_html, "text/html")

        def _send(m):
            try:
                m.send(fail_silently=False)
            except Exception:
                # Swallow exceptions so they don't affect the HTTP response
                logger.exception('Failed to send email to %s', email)

        threading.Thread(target=_send, args=(msg,), daemon=True).start()


class CustomSocialAccountAdapter(DefaultSocialAccountAdapter):
    """Custom adapter for OAuth signup/login with Google and Supabase image sync."""

    def get_login_redirect_url(self, request):
        return '/accounts/oauth/callback/'
    
    def is_auto_signup_allowed(self, request, sociallogin):
        return True
    
    def save_user(self, request, sociallogin, form=None):
        """Save user from Google OAuth and sync profile picture."""

        is_new_user = not sociallogin.is_existing
        user = super().save_user(request, sociallogin, form)

        extra = sociallogin.account.extra_data
        picture_url = extra.get("picture")
        given_name = extra.get("given_name", "")
        family_name = extra.get("family_name", "")

        user.first_name = given_name
        user.last_name = family_name
        user.username = user.email
        user.save()

        # Create or get profile
        user_profile, created = UserProfile.objects.get_or_create(user_id=user.id)
        user_profile.fname = user.first_name
        user_profile.lname = user.last_name

        # Check if we should update the profile image from Google
        google_pic_changed = picture_url and picture_url != user_profile.profile_img
        is_custom_uploaded = user_profile.profile_img and "googleusercontent.com" not in user_profile.profile_img

        if google_pic_changed and not is_custom_uploaded:
            # Only update if Google picture changed and the user didn't upload a custom image
            user_profile.profile_img = picture_url
            self.save_user_profile(request, sociallogin, user_profile)
        elif not picture_url and not user_profile.profile_img:
            # User has no Google picture and no profile image → leave it as null
            self.save_user_profile(request, sociallogin, user_profile, no_picture=True)

        user_profile.save()
        
        # Send welcome email for new users only
        if is_new_user:
            try:
                # Render welcome email template
                html_message = render_to_string('account/welcoming_messages/welcoming_message.html', {
                    'user': user,
                })
                
                # Send welcome email in background thread
                def _send_welcome():
                    try:
                        send_mail(
                            subject='Welcome to SafeSpace',
                            message=f'Hello {user.first_name or user.username},\n\nThank you for using our System. SafeSpace is a trusted environment where students can connect with the Guidance Office, seek support, and find peace of mind.\n\nThank you,\nThe DevDynamos Team',
                            from_email=settings.DEFAULT_FROM_EMAIL,
                            recipient_list=[user.email],
                            html_message=html_message,
                            fail_silently=True,
                        )
                    except Exception as e:
                        logger.exception(f"Welcome email error for OAuth user: {e}")
                
                threading.Thread(target=_send_welcome, daemon=True).start()
            except Exception as e:
                logger.exception(f"Welcome email error for OAuth user: {e}")

        return user
    
    # Image Handling
    def save_user_profile(self, request, sociallogin, user_profile, no_picture=False):
        """Upload Google picture or default image to Supabase Storage."""

        def _upload(up, url, no_pic=False):
            try:
                supabase_url = settings.SUPABASE_URL
                supabase_key = settings.SUPABASE_SERVICE_ROLE_KEY
                bucket = "images"

                supabase = create_client(supabase_url, supabase_key)

                # If no Google picture → leave it as null.
                if no_pic or not url:
                    up.profile_img = None
                    up.save()
                    return
                else:
                    # Fetch Google profile picture in better resolution
                    if url and "googleusercontent.com" in url:
                        url = url.split("=")[0] + "=s200-c"

                    resp = requests.get(url, timeout=10)
                    resp.raise_for_status()
                    content = resp.content

                    content_type_header = resp.headers.get('Content-Type') or resp.headers.get('content-type') or ''
                    ct = content_type_header.split(';')[0].strip().lower() if content_type_header else ''
                    ext = None
                    if ct:
                        try:
                            ext_guess = mimetypes.guess_extension(ct)
                            if ext_guess:
                                ext = ext_guess
                        except Exception:
                            ext = None

                    # Fallback to .jpg if unknown
                    if not ext:
                        ext = '.jpg'

                path = f"profile-pictures/user_{up.user.id}{ext}"

                # --- Delete old image if it exists ---
                try:
                    old_url = up.profile_img
                    if old_url:
                        old_path = old_url.split(f"{bucket}/")[-1]
                        supabase.storage.from_(bucket).remove([old_path])
                except Exception:
                    pass  # Ignore missing old file

                # --- Upload new one ---
                ctype = mimetypes.guess_type(path)[0] or "image/jpeg"
                supabase.storage.from_(bucket).upload(path, content, {"upsert": "true", "content-type": ctype})

                # --- Get public URL ---
                public = supabase.storage.from_(bucket).get_public_url(path)
                if isinstance(public, dict):
                    public_url = public.get("publicURL") or public.get("publicUrl")
                else:
                    public_url = public

                up.profile_img = public_url
                up.save()

            except Exception as e:
                logger.exception(f"Failed to upload avatar for user {up.user_id}: {e}")

        # Run upload in background
        image_url = None if no_picture else sociallogin.account.extra_data.get("picture")
        threading.Thread(target=_upload, args=(user_profile, image_url, no_picture), daemon=True).start()

    def pre_social_login(self, request, sociallogin):
        """
        Automatically link social account to existing user if emails match.
        """
        # Skip if user is already connected
        if sociallogin.is_existing:
            return

        email = sociallogin.account.extra_data.get('email')
        if not email:
            return

        try:
            # Check if a user with this email already exists
            user = User.objects.get(email=email)
            # Link this social login to the existing user
            sociallogin.connect(request, user)
        except User.DoesNotExist:
            pass