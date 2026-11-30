# 📧 Appointment Email Reminder System - Quick Start Guide

## ✅ What's Been Created

I've set up a complete email reminder system for SafeSpace that automatically sends reminder emails to students 24 hours before their appointments.

## 📁 New Files Created

1. **`appointment/management/commands/send_appointment_reminders.py`**
   - Django management command to send reminder emails
   - Includes beautiful HTML email template
   - Handles both WalkInAppointment and Appointment models

2. **`scheduler.py`**
   - Automated scheduler that runs the reminder command daily at 9:00 AM
   - Easy to start and stop

3. **`test_email_reminder.py`**
   - Test script to verify email system works
   - Shows which appointments will get reminders

4. **`APPOINTMENT_REMINDER_SETUP.md`**
   - Detailed setup instructions
   - Multiple deployment options

5. **Updated `requirements.txt`**
   - Added `schedule==1.2.2` package

## 🚀 Quick Setup (5 Steps)

### Step 1: Install Required Package
```powershell
cd safespace_backend
pip install schedule
```

### Step 2: Set Up Email Credentials

Add these to your `.env` file:
```
EMAIL_HOST_USER=your-email@gmail.com
EMAIL_HOST_PASSWORD=your-app-password
```

**To get Gmail App Password:**
1. Go to https://myaccount.google.com/security
2. Enable 2-Step Verification
3. Go to https://myaccount.google.com/apppasswords
4. Create app password for "Mail"
5. Use that password in `.env`

### Step 3: Test the System

```powershell
# Test manually first
python manage.py send_appointment_reminders --hours 2

# Or use the interactive test script
python test_email_reminder.py
```

### Step 4: Start Automated Scheduler

```powershell
python scheduler.py
```

This will run in the background and send reminders every day at 9:00 AM!

### Step 5: Keep it Running

**Option A: Run in separate terminal**
- Open a new PowerShell/Terminal window
- Navigate to backend folder
- Run `python scheduler.py`
- Leave it running

**Option B: Windows Task Scheduler**
- See APPOINTMENT_REMINDER_SETUP.md for detailed instructions

**Option C: Heroku Scheduler (Production)**
- See APPOINTMENT_REMINDER_SETUP.md for setup

## 📧 What the Email Looks Like

```
Subject: Appointment Reminder - December 01, 2025

Dear John Doe,

This is a friendly reminder about your upcoming appointment at SafeSpace.

Appointment Details:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📅 Date: December 01, 2025
🕐 Time: 02:30 PM
📋 Session Type: Individual Counseling
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Please make sure to arrive on time...
```

Plus a beautiful HTML version with SafeSpace branding!

## 🔧 How It Works

1. **Scheduler runs daily at 9:00 AM**
2. **Checks for appointments happening 24 hours from now**
3. **Sends reminder emails to:**
   - Students with walk-in appointments
   - Registered users with scheduled appointments
4. **Only sends to:**
   - Appointments with status: "pending" or "confirmed"
   - Appointments with valid email addresses

## 🧪 Testing

### Test with Tomorrow's Appointments
```powershell
python test_email_reminder.py
```

### Test Manually
```powershell
# Send reminders for appointments 24 hours away
python manage.py send_appointment_reminders

# Send for appointments 2 hours away (testing)
python manage.py send_appointment_reminders --hours 2
```

### View Console Emails (Development)
Temporarily change in `settings.py`:
```python
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
```
Emails will print to console instead of sending.

## 📊 Features

✅ **Automatic daily reminders** - Set it and forget it  
✅ **Beautiful HTML emails** - Professional SafeSpace branding  
✅ **Smart filtering** - Only sends to pending/confirmed appointments  
✅ **Both appointment types** - Walk-ins and regular appointments  
✅ **Detailed logging** - See what emails were sent  
✅ **Error handling** - Continues even if one email fails  
✅ **Configurable timing** - Change reminder hours if needed  

## 🎯 Common Use Cases

### 1. Run Scheduler on Server
```powershell
# Start and leave running
python scheduler.py
```

### 2. Send Reminders Manually
```powershell
python manage.py send_appointment_reminders
```

### 3. Change Reminder Time
Edit `scheduler.py` line 48:
```python
# Change from 09:00 to your preferred time
schedule.every().day.at("08:00").do(send_reminders)
```

### 4. Send Reminders at Different Intervals
```powershell
# 48 hours before
python manage.py send_appointment_reminders --hours 48

# 12 hours before
python manage.py send_appointment_reminders --hours 12
```

## 🐛 Troubleshooting

### No emails being sent?
- ✓ Check `.env` has correct EMAIL_HOST_USER and EMAIL_HOST_PASSWORD
- ✓ Verify appointments exist for tomorrow
- ✓ Check appointment status is 'pending' or 'confirmed'
- ✓ Ensure email addresses are not empty

### Gmail authentication error?
- ✓ Use App Password, NOT regular password
- ✓ Enable 2-Factor Authentication first
- ✓ Generate new App Password if old one doesn't work

### Want to test without sending emails?
Change email backend to console:
```python
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
```

## 📝 Next Steps

1. ✅ Install dependencies: `pip install schedule`
2. ✅ Add email credentials to `.env`
3. ✅ Test with: `python test_email_reminder.py`
4. ✅ Start scheduler: `python scheduler.py`
5. ✅ (Optional) Set up Windows Task Scheduler for automatic startup

## 💡 Tips

- Keep scheduler running in a separate terminal window
- Check console output to see when emails are sent
- Create test appointments for tomorrow to verify system works
- Monitor the first few days to ensure everything runs smoothly

## 📞 Support

If you encounter issues:
1. Check the detailed guide: `APPOINTMENT_REMINDER_SETUP.md`
2. Verify email credentials are correct
3. Test with console backend first
4. Check appointment dates and statuses in database

---

**Your email reminder system is ready! 🎉**

Start the scheduler and students will automatically receive reminders 24 hours before their appointments!
