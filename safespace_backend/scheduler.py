"""
Automated Scheduler for SafeSpace Appointment Reminders

This script runs continuously and sends appointment reminder emails
automatically at the scheduled time each day.

Usage:
    python scheduler.py

Requirements:
    pip install schedule
"""

import schedule
import time
import os
import sys
import django
from datetime import datetime

# Setup Django environment
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'safespace_backend.settings')
django.setup()

from django.core.management import call_command


def send_reminders():
    """Execute the appointment reminder command"""
    timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    print(f"\n{'='*60}")
    print(f"[{timestamp}] Running appointment reminder job...")
    print(f"{'='*60}")
    
    try:
        call_command('send_appointment_reminders')
        print(f"\n[{timestamp}] ✓ Reminder job completed successfully.")
    except Exception as e:
        print(f"\n[{timestamp}] ✗ Error running reminder job: {str(e)}")
    
    print(f"{'='*60}\n")


def main():
    """Main scheduler loop"""
    print("""
    ╔══════════════════════════════════════════════════════════╗
    ║     SafeSpace Appointment Reminder Scheduler Started     ║
    ╚══════════════════════════════════════════════════════════╝
    """)
    
    # Schedule the job to run every hour
    schedule.every().hour.do(send_reminders)
    
    print("📅 Scheduled Tasks:")
    print("   • Every hour - Send appointment reminders (1 hour before appointments)\n")
    print("⏳ Scheduler is now running...")
    print("   Press Ctrl+C to stop\n")
    
    # Run immediately on start
    print("🔄 Running initial check...")
    send_reminders()
    
    try:
        while True:
            schedule.run_pending()
            time.sleep(60)  # Check every minute
    except KeyboardInterrupt:
        print("\n\n🛑 Scheduler stopped by user.")
        sys.exit(0)


if __name__ == "__main__":
    main()
