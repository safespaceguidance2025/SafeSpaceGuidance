from django.core.management.base import BaseCommand
from allauth.account.models import EmailAddress, EmailConfirmation
from django.utils import timezone
from django.template.loader import render_to_string
from datetime import timedelta
from django.conf import settings
from django.core.mail import send_mail
import logging

logger = logging.getLogger(__name__)

class Command(BaseCommand):
    help = "Send reminder and delete unverified users after 7 days"

    def handle(self, *args, **options):
        now = timezone.now()

        reminder_days = 5
        delete_days = 7 
        reminder_date = now - timedelta(days=reminder_days)
        delete_date = now - timedelta(days=delete_days)

        unverified = EmailAddress.objects.filter(verified=False)

        for email_entry in unverified:
            user = email_entry.user

            if email_entry.verified:
                continue
            
            join_time = timezone.localtime(user.date_joined)

            # Send reminder email (after 5 days)
            if join_time.date() <= reminder_date.date() and join_time.date() > delete_date.date():
                try:

                    try:
                        confirmation = EmailConfirmation.create(email_entry)
                    except Exception:
                        confirmation = EmailConfirmation.objects.filter(email_address=email_entry).first()

                    if confirmation and confirmation.key:
                        activate_url = f"{settings.FRONTEND_URL}/accounts/confirm-email/{confirmation.key}/"
                    else:
                        activate_url = f"{settings.FRONTEND_URL}/accounts/"

                    # Render email template
                    html_message = render_to_string('account/email_verification/verify_reminder.html', {
                        'reminder_days': reminder_days,
                        'delete_days': delete_days,
                        'activate_url': activate_url,
                    })

                    try:
                        # Send email reminder
                        send_mail(
                            subject='Reminder: Verify your SafeSpace account',
                            message=(
                                f"Hi,\n\n"
                                f"You created a SafeSpace account {reminder_days} days ago, "
                                f"but haven't verified your email yet.\n\n"
                                f"Please verify it soon — otherwise your account will be deleted after {delete_days} days.\n\n"
                                f"Click the link below to verify your email:\n{activate_url}\n\n"
                                "Thank you,\nThe SafeSpace Team"
                            ),# Plain text fallback
                            from_email=settings.DEFAULT_FROM_EMAIL,
                            recipient_list=[user.email],
                            html_message=html_message,
                            fail_silently=False,
                        )
                    except Exception as e:
                        logger.exception(f"Error sending email to {user.email}: {e}")

                    logger.info(f"Successfully sent reminder to {user.email}")

                except Exception as e:
                    logger.exception(f"Failed to send reminder to {user.email}: {e}")

            # --- Delete unverified users (after 7 days) ---
            elif join_time < delete_date and not email_entry.verified:
                logger.info(f"Deleting unverified user: {user.email}")
                user.delete()

        logger.info("Cleanup complete — reminders sent and old unverified users deleted.")