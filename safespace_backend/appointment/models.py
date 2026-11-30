from django.db import models
from django.contrib.auth.models import User

class AvailableHours(models.Model):
    DAY_CHOICES = [
        ('monday', 'Monday'),
        ('tuesday', 'Tuesday'),
        ('wednesday', 'Wednesday'),
        ('thursday', 'Thursday'),
        ('friday', 'Friday'),
        ('saturday', 'Saturday'),
        ('sunday', 'Sunday'),
    ]
    
    day_of_week = models.CharField(max_length=10, choices=DAY_CHOICES)
    start_time = models.TimeField()
    end_time = models.TimeField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'available_hours'
        verbose_name = 'Available Hours'
        verbose_name_plural = 'Available Hours'
        ordering = ['day_of_week', 'start_time']
    
    def __str__(self):
        return f"{self.get_day_of_week_display()}: {self.start_time.strftime('%H:%M')} - {self.end_time.strftime('%H:%M')}"

class BlockedTimeSlot(models.Model):
    date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    reason = models.CharField(max_length=200, blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'blocked_time_slots'
        verbose_name = 'Blocked Time Slot'
        verbose_name_plural = 'Blocked Time Slots'
        ordering = ['date', 'start_time']
    
    def __str__(self):
        return f"{self.date}: {self.start_time.strftime('%H:%M')} - {self.end_time.strftime('%H:%M')} ({self.reason or 'No reason'})"

class SessionType(models.Model):
    session_type_id = models.AutoField(primary_key=True)
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=100, unique=True)
    description = models.TextField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'session_type'
        verbose_name = 'Session Type'
        verbose_name_plural = 'Session Types'
        ordering = ['name']
    
    def __str__(self):
        return self.name

class WalkInAppointment(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('confirmed', 'Confirmed'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
        ('no-show', 'No Show'),
    ]
    
    walkin_id = models.AutoField(primary_key=True)
    student_name = models.CharField(max_length=100)
    student_id = models.CharField(max_length=50)
    email = models.EmailField(max_length=254)
    phone = models.CharField(max_length=20, blank=True, null=True)
    date = models.DateField()
    time = models.TimeField()
    session_type = models.ForeignKey(
        SessionType,
        on_delete=models.PROTECT,
        db_column='session_type_id',
        related_name='walkin_appointments'
    )
    session_type_other = models.CharField(max_length=100, blank=True, null=True)
    reason_for_visit = models.TextField(blank=True, null=True)
    admin_notes = models.TextField(blank=True, null=True)
    session_log = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='confirmed')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'walkin_appointment'
        ordering = ['-date', '-time']
    
    def __str__(self):
        return f"{self.student_name} - {self.date} {self.time} ({self.session_type.name})"

class Appointment(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('confirmed', 'Confirmed'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]
    
    appointment_id = models.AutoField(primary_key=True)
    user = models.ForeignKey(
        User,
        db_column='user_id',
        on_delete=models.CASCADE,
        limit_choices_to={'is_staff': False}  # Only non-admin users
    )
    date = models.DateField()
    time = models.TimeField()
    session_type = models.ForeignKey(
        SessionType,
        on_delete=models.PROTECT,
        db_column='session_type_id',
        related_name='appointments'
    )
    session_type_other = models.CharField(max_length=100, blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'appointment'
        ordering = ['-date', '-time']
    
    def __str__(self):
        return f"{self.user.username} - {self.date} {self.time} ({self.session_type.name})"