from django.contrib import admin
from .models import Appointment, WalkInAppointment, AvailableHours, BlockedTimeSlot, SessionType

@admin.register(SessionType)
class SessionTypeAdmin(admin.ModelAdmin):
    list_display = ['session_type_id', 'name', 'slug', 'is_active', 'created_at']
    list_filter = ['is_active']
    search_fields = ['name', 'slug', 'description']
    prepopulated_fields = {'slug': ('name',)}
    ordering = ['name']

@admin.register(AvailableHours)
class AvailableHoursAdmin(admin.ModelAdmin):
    list_display = ['day_of_week', 'start_time', 'end_time', 'is_active', 'created_at']
    list_filter = ['day_of_week', 'is_active']
    search_fields = ['day_of_week']
    ordering = ['day_of_week', 'start_time']

@admin.register(BlockedTimeSlot)
class BlockedTimeSlotAdmin(admin.ModelAdmin):
    list_display = ['date', 'start_time', 'end_time', 'reason', 'is_active', 'created_at']
    list_filter = ['date', 'is_active']
    search_fields = ['reason']
    ordering = ['-date', 'start_time']

@admin.register(WalkInAppointment)
class WalkInAppointmentAdmin(admin.ModelAdmin):
    list_display = ['walkin_id', 'student_name', 'student_id', 'date', 'time', 'session_type', 'status', 'created_at']
    list_filter = ['status', 'session_type', 'date']
    search_fields = ['student_name', 'student_id', 'email']
    ordering = ['-date', '-time']

@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ['appointment_id', 'user', 'date', 'time', 'session_type', 'status']
    list_filter = ['status', 'session_type', 'date']
    search_fields = ['user__username']
    ordering = ['-date', '-time']
