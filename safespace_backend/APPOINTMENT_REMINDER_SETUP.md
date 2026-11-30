# Appointment Email Reminder System

## Overview
This system automatically sends email reminders to students about their upcoming appointments 24 hours before the scheduled time.

## Setup Instructions

### 1. Environment Variables
Make sure these are set in your `.env` file:
```
EMAIL_HOST_USER=your-email@gmail.com
EMAIL_HOST_PASSWORD=your-app-password
```

**For Gmail:**
- Go to Google Account settings
- Enable 2-Factor Authentication
- Generate an App Password: https://myaccount.google.com/apppasswords
- Use the generated password as `EMAIL_HOST_PASSWORD`

### 2. Manual Testing
Test the reminder system manually:
```bash
# Send reminders for appointments 24 hours from now
python manage.py send_appointment_reminders

# Send reminders for appointments 2 hours from now (for testing)
python manage.py send_appointment_reminders --hours 2
```

### 3. Automated Scheduling

#### Option A: Windows Task Scheduler

1. Open Task Scheduler
2. Click "Create Basic Task"
3. Name: "SafeSpace Appointment Reminders"
4. Trigger: Daily at 9:00 AM
5. Action: Start a program
   - Program: `python`
   - Arguments: `manage.py send_appointment_reminders`
   - Start in: `C:\Users\michelle\SAFESPACE\SafeSpace\safespace_backend`

#### Option B: Using Python Schedule (Recommended)

Install the schedule package:
```bash
pip install schedule
```

Create a file `scheduler.py` in the backend root:
```python
import schedule
import time
import os
import django

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'safespace_backend.settings')
django.setup()

from django.core.management import call_command

def send_reminders():
    print("Running appointment reminder job...")
    call_command('send_appointment_reminders')
    print("Reminder job completed.")

# Schedule the job to run every day at 9:00 AM
schedule.every().day.at("09:00").do(send_reminders)

print("Scheduler started. Waiting for scheduled tasks...")
print("Press Ctrl+C to exit")

while True:
    schedule.run_pending()
    time.sleep(60)  # Check every minute
```

Run the scheduler:
```bash
python scheduler.py
```

#### Option C: Heroku Scheduler (For Production)

If deployed on Heroku:

1. Install Heroku Scheduler add-on:
```bash
heroku addons:create scheduler:standard
```

2. Open scheduler dashboard:
```bash
heroku addons:open scheduler
```

3. Add a new job:
   - Command: `python manage.py send_appointment_reminders`
   - Frequency: Every day at... (choose your preferred time, e.g., 9:00 AM)

## Email Template

The reminder email includes:
- Student name
- Appointment date (formatted: December 01, 2025)
- Appointment time (formatted: 02:30 PM)
- Session type
- Location information
- Professional HTML formatting

## Features

✅ Sends reminders for both WalkInAppointment and Appointment models
✅ Only sends to confirmed or pending appointments
✅ Skips cancelled, completed, or no-show appointments
✅ Beautiful HTML email template with SafeSpace branding
✅ Fallback plain text version
✅ Detailed console output with success/error reporting
✅ Configurable reminder timing (default: 24 hours before)

## Testing Email Locally

For development, you can use Django's console email backend:

In `settings.py`, temporarily change:
```python
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
```

This will print emails to the console instead of sending them.

## Troubleshooting

### No emails being sent
- Check EMAIL_HOST_USER and EMAIL_HOST_PASSWORD in .env
- Verify appointments exist for tomorrow's date
- Check appointment status (must be 'pending' or 'confirmed')
- Ensure email addresses are not empty

### Gmail authentication errors
- Use App Password, not regular password
- Enable 2FA first
- Allow less secure apps (if using old method)

### Test with specific date
Temporarily modify the command to check appointments on a specific date, or create test appointments for tomorrow.

## Maintenance

### View Scheduled Tasks
```bash
# Check what appointments will get reminders
python manage.py send_appointment_reminders --hours 24
```

### Logs
All sent emails and errors are logged to the console output.

## Security Notes

⚠️ Never commit `.env` file
⚠️ Use App Passwords, not actual passwords
⚠️ Keep EMAIL_HOST_PASSWORD secure
⚠️ Use environment variables in production
