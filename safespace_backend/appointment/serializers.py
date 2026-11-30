from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Appointment, WalkInAppointment, AvailableHours, BlockedTimeSlot, SessionType

class SessionTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = SessionType
        fields = ['session_type_id', 'name', 'slug', 'description', 'is_active']
        read_only_fields = ['session_type_id']

class AvailableHoursSerializer(serializers.ModelSerializer):
    day_display = serializers.CharField(source='get_day_of_week_display', read_only=True)
    
    class Meta:
        model = AvailableHours
        fields = ['id', 'day_of_week', 'day_display', 'start_time', 'end_time', 'is_active', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']

class BlockedTimeSlotSerializer(serializers.ModelSerializer):
    class Meta:
        model = BlockedTimeSlot
        fields = ['id', 'date', 'start_time', 'end_time', 'reason', 'is_active', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']

class WalkInAppointmentSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source='walkin_id', read_only=True)
    session_type_details = SessionTypeSerializer(source='session_type', read_only=True)
    session_type_id = serializers.PrimaryKeyRelatedField(
        queryset=SessionType.objects.filter(is_active=True),
        source='session_type',
        write_only=True,
        required=False
    )
    # For backward compatibility, accept slug as well
    session_type = serializers.SlugRelatedField(
        slug_field='slug',
        queryset=SessionType.objects.filter(is_active=True),
        write_only=True,
        required=False
    )
    
    class Meta:
        model = WalkInAppointment
        fields = [
            'id',
            'walkin_id',
            'student_name',
            'student_id',
            'email',
            'phone',
            'date',
            'time',
            'session_type',
            'session_type_id',
            'session_type_details',
            'session_type_other',
            'reason_for_visit',
            'admin_notes',
            'session_log',
            'status',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['id', 'walkin_id', 'created_at', 'updated_at', 'session_type_details']
    
    def validate(self, data):
        # Accept either session_type_id or session_type (slug)
        if 'session_type' not in data:
            raise serializers.ValidationError({'session_type': 'This field is required.'})
        return data

class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    student_id = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'full_name', 'student_id']
    
    def get_full_name(self, obj):
        try:
            profile = obj.userprofile
            fname = profile.fname or ''
            mname = profile.mname or ''
            lname = profile.lname or ''
            return f"{fname} {mname} {lname}".strip() or obj.username
        except:
            return obj.username
    
    def get_student_id(self, obj):
        try:
            return obj.userprofile.phone or obj.username
        except:
            return obj.username

class AppointmentSerializer(serializers.ModelSerializer):
    user_details = UserSerializer(source='user', read_only=True)
    user_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(is_staff=False),
        source='user',
        write_only=True
    )
    session_type_details = SessionTypeSerializer(source='session_type', read_only=True)
    session_type_id = serializers.PrimaryKeyRelatedField(
        queryset=SessionType.objects.filter(is_active=True),
        source='session_type',
        write_only=True
    )
    
    class Meta:
        model = Appointment
        fields = [
            'appointment_id',
            'user_id',
            'user_details',
            'date',
            'time',
            'session_type_id',
            'session_type_details',
            'session_type_other',
            'status',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['appointment_id', 'created_at', 'updated_at']
