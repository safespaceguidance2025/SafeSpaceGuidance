from django.core.management.base import BaseCommand
from django.core.mail import send_mail
from django.template.loader import render_to_string
from django.utils.html import strip_tags
from django.conf import settings
from datetime import datetime, timedelta
from appointment.models import WalkInAppointment, Appointment


class Command(BaseCommand):
    help = 'Send email reminders for upcoming appointments (1 hour before)'

    def add_arguments(self, parser):
        parser.add_argument(
            '--hours',
            type=int,
            default=1,
            help='Number of hours before appointment to send reminder (default: 1)',
        )

    def handle(self, *args, **options):
        hours_before = options['hours']
        
        # Calculate the target date and time range
        now = datetime.now()
        target_time_start = now + timedelta(hours=hours_before)
        target_time_end = now + timedelta(hours=hours_before + 1)  # 1-hour window
        
        target_date = target_time_start.date()
        target_time_start_str = target_time_start.strftime('%H:%M')
        target_time_end_str = target_time_end.strftime('%H:%M')
        
        self.stdout.write(f"Checking for appointments on {target_date} between {target_time_start_str} and {target_time_end_str}...")
        
        # Get walk-in appointments within the time window
        walkin_appointments = WalkInAppointment.objects.filter(
            date=target_date,
            time__gte=target_time_start_str,
            time__lt=target_time_end_str,
            status__in=['pending', 'confirmed'],
            email__isnull=False
        ).exclude(email='')
        
        # Get regular appointments within the time window
        regular_appointments = Appointment.objects.filter(
            date=target_date,
            time__gte=target_time_start_str,
            time__lt=target_time_end_str,
            status__in=['pending', 'confirmed'],
            user__email__isnull=False
        ).exclude(user__email='')
        
        sent_count = 0
        error_count = 0
        
        # Send reminders for walk-in appointments
        for appointment in walkin_appointments:
            try:
                self.send_reminder_email(
                    email=appointment.email,
                    student_name=appointment.student_name,
                    date=appointment.date,
                    time=appointment.time,
                    session_type=appointment.session_type.name,
                    session_type_other=appointment.session_type_other
                )
                sent_count += 1
                self.stdout.write(
                    self.style.SUCCESS(
                        f'✓ Sent reminder to {appointment.student_name} ({appointment.email})'
                    )
                )
            except Exception as e:
                error_count += 1
                self.stdout.write(
                    self.style.ERROR(
                        f'✗ Failed to send to {appointment.student_name}: {str(e)}'
                    )
                )
        
        # Send reminders for regular appointments
        for appointment in regular_appointments:
            try:
                self.send_reminder_email(
                    email=appointment.user.email,
                    student_name=appointment.user.get_full_name() or appointment.user.username,
                    date=appointment.date,
                    time=appointment.time,
                    session_type=appointment.session_type.name,
                    session_type_other=appointment.session_type_other
                )
                sent_count += 1
                self.stdout.write(
                    self.style.SUCCESS(
                        f'✓ Sent reminder to {appointment.user.username} ({appointment.user.email})'
                    )
                )
            except Exception as e:
                error_count += 1
                self.stdout.write(
                    self.style.ERROR(
                        f'✗ Failed to send to {appointment.user.username}: {str(e)}'
                    )
                )
        
        # Summary
        self.stdout.write('\n' + '='*50)
        self.stdout.write(f'Total reminders sent: {sent_count}')
        self.stdout.write(f'Total errors: {error_count}')
        self.stdout.write('='*50)
        
        if sent_count > 0:
            self.stdout.write(self.style.SUCCESS('✓ Reminder emails sent successfully!'))
        else:
            self.stdout.write(self.style.WARNING('No appointment reminders to send.'))

    def send_reminder_email(self, email, student_name, date, time, session_type, session_type_other=None):
        """Send appointment reminder email"""
        
        # Format date and time
        formatted_date = date.strftime('%B %d, %Y')  # e.g., "December 01, 2025"
        formatted_time = time.strftime('%I:%M %p')  # e.g., "02:30 PM"
        
        # Determine session type display
        if session_type.lower() == 'others' and session_type_other:
            session_display = session_type_other
        else:
            session_display = session_type
        
        # Email subject
        subject = f'Appointment Reminder - {formatted_date}'
        
        # Email body (plain text)
        message = f"""
Dear {student_name},

This is a friendly reminder about your upcoming appointment at SafeSpace.

Appointment Details:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📅 Date: {formatted_date}
🕐 Time: {formatted_time}
📋 Session Type: {session_display}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Please make sure to arrive on time. If you need to reschedule or cancel, please contact us as soon as possible.

Location: SafeSpace Counseling Center

If you have any questions, feel free to reach out to us.

We look forward to seeing you!

Best regards,
SafeSpace Team
        """.strip()
        
        # HTML version (optional, for better formatting)
        html_message = f"""
<!DOCTYPE html>
<html>
<head>
    <style>
        body {{
            font-family: 'Arial', sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
        }}
        .header {{
            background: linear-gradient(135deg, #10b981 0%, #059669 100%);
            color: white;
            padding: 30px;
            text-align: center;
            border-radius: 10px 10px 0 0;
        }}
        .content {{
            background: #ffffff;
            padding: 30px;
            border: 1px solid #e5e7eb;
            border-top: none;
        }}
        .appointment-box {{
            background: #f0fdf4;
            border-left: 4px solid #10b981;
            padding: 20px;
            margin: 20px 0;
            border-radius: 5px;
        }}
        .detail-row {{
            margin: 10px 0;
            font-size: 16px;
        }}
        .detail-label {{
            font-weight: bold;
            color: #059669;
            margin-right: 10px;
        }}
        .footer {{
            background: #f9fafb;
            padding: 20px;
            text-align: center;
            border-radius: 0 0 10px 10px;
            border: 1px solid #e5e7eb;
            border-top: none;
            color: #6b7280;
            font-size: 14px;
        }}
    </style>
</head>
<body>
    <div class="header">
        <h1 style="margin: 0;">📅 Appointment Reminder</h1>
        <p style="margin: 10px 0 0 0; opacity: 0.9;">SafeSpace Counseling Center</p>
    </div>
    
    <div class="content">
        <p>Dear <strong>{student_name}</strong>,</p>
        
        <p>This is a friendly reminder about your upcoming appointment at SafeSpace.</p>
        
        <div class="appointment-box">
            <h2 style="margin-top: 0; color: #059669;">Appointment Details</h2>
            <div class="detail-row">
                <span class="detail-label">📅 Date:</span>
                <span>{formatted_date}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">🕐 Time:</span>
                <span>{formatted_time}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">📋 Session Type:</span>
                <span>{session_display}</span>
            </div>
        </div>
        
        <p>Please make sure to arrive on time. If you need to reschedule or cancel, please contact us as soon as possible.</p>
        
        <p><strong>Location:</strong> SafeSpace Counseling Center</p>
        
        <p>If you have any questions, feel free to reach out to us.</p>
        
        <p>We look forward to seeing you!</p>
        
        <p style="margin-top: 30px;">
            Best regards,<br>
            <strong>SafeSpace Team</strong>
        </p>
    </div>
    
    <div class="footer">
        <p>This is an automated reminder. Please do not reply to this email.</p>
    </div>
</body>
</html>
        """.strip()
        
        # Send email
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[email],
            html_message=html_message,
            fail_silently=False,
        )
