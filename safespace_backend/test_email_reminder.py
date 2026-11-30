"""
Test script for appointment reminder emails

This script helps you test the email reminder system without waiting for scheduled time.

Usage:
    python test_email_reminder.py
"""

import os
import sys
import django
from datetime import datetime, timedelta

# Setup Django
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'safespace_backend.settings')
django.setup()

from django.core.management import call_command
from appointment.models import WalkInAppointment, Appointment


def main():
    print("╔══════════════════════════════════════════════════════════╗")
    print("║      SafeSpace Email Reminder System - Test Script      ║")
    print("╚══════════════════════════════════════════════════════════╝\n")
    
    # Get tomorrow's date
    tomorrow = (datetime.now() + timedelta(days=1)).date()
    
    print(f"Checking appointments for: {tomorrow.strftime('%B %d, %Y')}\n")
    
    # Check walk-in appointments
    walkin_count = WalkInAppointment.objects.filter(
        date=tomorrow,
        status__in=['pending', 'confirmed']
    ).count()
    
    # Check regular appointments
    regular_count = Appointment.objects.filter(
        date=tomorrow,
        status__in=['pending', 'confirmed']
    ).count()
    
    total_count = walkin_count + regular_count
    
    print("📊 Appointment Summary:")
    print(f"   • Walk-in appointments: {walkin_count}")
    print(f"   • Regular appointments: {regular_count}")
    print(f"   • Total: {total_count}\n")
    
    if total_count == 0:
        print("⚠️  No appointments found for tomorrow.")
        print("   Create test appointments for tomorrow to test the email system.\n")
        return
    
    # Show appointments
    print("📋 Appointments that will receive reminders:\n")
    
    for appt in WalkInAppointment.objects.filter(date=tomorrow, status__in=['pending', 'confirmed']):
        print(f"   • {appt.student_name} ({appt.email})")
        print(f"     Time: {appt.time.strftime('%I:%M %p')}")
        print(f"     Session: {appt.session_type.name}\n")
    
    for appt in Appointment.objects.filter(date=tomorrow, status__in=['pending', 'confirmed']):
        print(f"   • {appt.user.get_full_name() or appt.user.username} ({appt.user.email})")
        print(f"     Time: {appt.time.strftime('%I:%M %p')}")
        print(f"     Session: {appt.session_type.name}\n")
    
    # Ask for confirmation
    response = input("Do you want to send reminder emails now? (yes/no): ")
    
    if response.lower() in ['yes', 'y']:
        print("\n📧 Sending reminder emails...\n")
        call_command('send_appointment_reminders')
    else:
        print("\n❌ Email sending cancelled.")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\n🛑 Test cancelled by user.")
        sys.exit(0)
    except Exception as e:
        print(f"\n❌ Error: {str(e)}")
        sys.exit(1)
