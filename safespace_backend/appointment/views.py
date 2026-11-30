from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from django.contrib.auth.models import User
from django.core.mail import send_mail, EmailMultiAlternatives
from django.conf import settings
from django.template.loader import render_to_string
from datetime import datetime, timedelta
from django.db.models import Count
from .models import Appointment, WalkInAppointment, AvailableHours, BlockedTimeSlot, SessionType
from .serializers import AppointmentSerializer, UserSerializer, WalkInAppointmentSerializer, AvailableHoursSerializer, BlockedTimeSlotSerializer, SessionTypeSerializer

class SessionTypeViewSet(viewsets.ReadOnlyModelViewSet):
    """
    API endpoint for viewing session types.
    Only active session types are returned by default.
    """
    queryset = SessionType.objects.filter(is_active=True)
    serializer_class = SessionTypeSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        queryset = super().get_queryset()
        # Allow admin to see inactive types if requested
        if self.request.user.is_staff and self.request.query_params.get('include_inactive') == 'true':
            queryset = SessionType.objects.all()
        return queryset.order_by('name')

class AvailableHoursViewSet(viewsets.ModelViewSet):
    queryset = AvailableHours.objects.all()
    serializer_class = AvailableHoursSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]
    
    def get_queryset(self):
        queryset = super().get_queryset()
        # Filter by day if provided
        day_filter = self.request.query_params.get('day', None)
        if day_filter:
            queryset = queryset.filter(day_of_week=day_filter)
        # Only return active hours by default
        if self.request.query_params.get('include_inactive') != 'true':
            queryset = queryset.filter(is_active=True)
        return queryset
    
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def for_date(self, request):
        """Get available time slots for a specific date"""
        date_str = request.query_params.get('date')
        if not date_str:
            return Response({'error': 'Date parameter is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            target_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        except ValueError:
            return Response({'error': 'Invalid date format. Use YYYY-MM-DD'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Get day of week (monday, tuesday, etc.)
        day_name = target_date.strftime('%A').lower()
        
        # Get available hours for this day
        available_hours = AvailableHours.objects.filter(
            day_of_week=day_name,
            is_active=True
        ).order_by('start_time')
        
        # Get blocked time slots for this date
        blocked_slots = BlockedTimeSlot.objects.filter(
            date=target_date,
            is_active=True
        )
        
        # Get booked appointments for this date
        booked_appointments = WalkInAppointment.objects.filter(
            date=target_date,
            status__in=['confirmed', 'pending', 'completed']
        )
        
        # Generate time slots
        time_slots = []
        for hours in available_hours:
            current_time = datetime.combine(target_date, hours.start_time)
            end_time = datetime.combine(target_date, hours.end_time)
            
            while current_time < end_time:
                time_str = current_time.strftime('%H:%M')
                
                # Check if this slot is blocked
                is_blocked = any(
                    slot.start_time <= current_time.time() < slot.end_time
                    for slot in blocked_slots
                )
                
                # Check if this slot is booked
                is_booked = booked_appointments.filter(time=current_time.time()).exists()
                
                time_slots.append({
                    'time': time_str,
                    'is_available': not (is_blocked or is_booked),
                    'is_blocked': is_blocked,
                    'is_booked': is_booked
                })
                
                current_time += timedelta(hours=1)
        
        return Response({
            'date': date_str,
            'day': day_name,
            'time_slots': time_slots
        })

class BlockedTimeSlotViewSet(viewsets.ModelViewSet):
    queryset = BlockedTimeSlot.objects.all()
    serializer_class = BlockedTimeSlotSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]
    
    def get_queryset(self):
        queryset = super().get_queryset()
        # Filter by date if provided
        date_filter = self.request.query_params.get('date', None)
        if date_filter:
            queryset = queryset.filter(date=date_filter)
        # Only return active blocks by default
        if self.request.query_params.get('include_inactive') != 'true':
            queryset = queryset.filter(is_active=True)
        return queryset

class WalkInAppointmentViewSet(viewsets.ModelViewSet):
    queryset = WalkInAppointment.objects.all()
    serializer_class = WalkInAppointmentSerializer
    permission_classes = [IsAuthenticated]
    
    def get_permissions(self):
        """
        Allow regular users to create appointments (POST) and view their own (GET)
        Only admins can update, delete, or see all appointments
        """
        if self.action in ['create', 'list', 'retrieve', 'all_completed_stats', 'monthly_stats']:
            # Regular authenticated users can create, view appointments, and see statistics
            permission_classes = [IsAuthenticated]
        elif self.action in ['update', 'partial_update', 'destroy', 'update_status']:
            # Only admins can manage appointments
            permission_classes = [IsAuthenticated, IsAdminUser]
        else:
            permission_classes = [IsAuthenticated, IsAdminUser]
        return [permission() for permission in permission_classes]
    
    def get_queryset(self):
        queryset = super().get_queryset()
        
        # Non-admin users can only see their own appointments
        if not self.request.user.is_staff:
            queryset = queryset.filter(email=self.request.user.email)
        
        # Filter by date if provided (for checking booked times on specific date)
        date_filter = self.request.query_params.get('date', None)
        if date_filter:
            queryset = queryset.filter(date=date_filter)
        # Filter by status if provided
        status_filter = self.request.query_params.get('status', None)
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        return queryset.order_by('-date', '-time')
    
    def create(self, request, *args, **kwargs):
        """Create walk-in appointment and send email notification"""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        # Validate appointment date is not more than 3 months in advance
        appointment_date = serializer.validated_data.get('date')
        today = datetime.now().date()
        max_booking_date = today + timedelta(days=90)  # 3 months = ~90 days
        
        if appointment_date > max_booking_date:
            return Response(
                {'error': 'Appointments can only be booked up to 3 months in advance.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Check if appointment date is in the past
        if appointment_date < today:
            return Response(
                {'error': 'Cannot book appointments in the past.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        appointment = serializer.save()
        
        # Send email notification
        try:
            # Format date and time for email
            appointment_date = appointment.date.strftime('%B %d, %Y')
            appointment_time = datetime.strptime(str(appointment.time), '%H:%M:%S').strftime('%I:%M %p')
            
            # Get session type display
            if appointment.session_type.slug == 'others' and appointment.session_type_other:
                session_type_display = appointment.session_type_other
            else:
                session_type_display = appointment.session_type.name
            
            # Render HTML email template
            html_content = render_to_string('appointment/appointment_confirmation.html', {
                'student_name': appointment.student_name,
                'appointment_date': appointment_date,
                'appointment_time': appointment_time,
                'session_type': session_type_display,
            })
            
            # Plain text fallback
            text_content = f'''Dear {appointment.student_name},

Your appointment has been successfully scheduled!

Appointment Details:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Date: {appointment_date}
Time: {appointment_time}
Session Type: {session_type_display}
Status: Confirmed

Important Notes:
• Please arrive 10 minutes before your scheduled time
• Bring your student ID
• If you need to cancel or reschedule, please contact us as soon as possible

Thank you for choosing SafeSpace for your mental health needs.

Best regards,
SafeSpace Team

---
This is an automated message. Please do not reply to this email.
'''
            
            # Create email with both HTML and plain text
            email = EmailMultiAlternatives(
                subject='Appointment Confirmation - SafeSpace',
                body=text_content,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[appointment.email]
            )
            email.attach_alternative(html_content, "text/html")
            email.send(fail_silently=True)
            
        except Exception as e:
            # Log error but don't fail the appointment creation
            print(f"Failed to send email: {str(e)}")
        
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)
    
    @action(detail=True, methods=['patch'], permission_classes=[IsAdminUser])
    def update_status(self, request, pk=None):
        """Update walk-in appointment status"""
        appointment = self.get_object()
        old_status = appointment.status
        new_status = request.data.get('status')
        session_log = request.data.get('session_log')
        
        if new_status not in dict(WalkInAppointment.STATUS_CHOICES):
            return Response(
                {'error': 'Invalid status'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        appointment.status = new_status
        if session_log is not None:
            appointment.session_log = session_log
        appointment.save()
        
        # Send email notification if status changed to cancelled
        if old_status != new_status and new_status == 'cancelled':
            try:
                # Format date and time for email
                appointment_date = appointment.date.strftime('%B %d, %Y')
                appointment_time = datetime.strptime(str(appointment.time), '%H:%M:%S').strftime('%I:%M %p')
                
                # Get session type display
                if appointment.session_type.slug == 'others' and appointment.session_type_other:
                    session_type_display = appointment.session_type_other
                else:
                    session_type_display = appointment.session_type.name
                
                # Render HTML email template
                html_content = render_to_string('appointment/appointment_cancellation.html', {
                    'student_name': appointment.student_name,
                    'appointment_date': appointment_date,
                    'appointment_time': appointment_time,
                    'session_type': session_type_display,
                })
                
                # Plain text fallback
                text_content = f'''Dear {appointment.student_name},

Your appointment has been cancelled.

Appointment Details:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Date: {appointment_date}
Time: {appointment_time}
Session Type: {session_type_display}
Status: Cancelled

If you would like to schedule a new appointment, please feel free to contact us or book through SafeSpace.

We're always here to support you.

Best regards,
SafeSpace Team

---
This is an automated message. Please do not reply to this email.
'''
                
                # Create email with both HTML and plain text
                email = EmailMultiAlternatives(
                    subject='Appointment Cancelled - SafeSpace',
                    body=text_content,
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    to=[appointment.email]
                )
                email.attach_alternative(html_content, "text/html")
                email.send(fail_silently=True)
                
            except Exception as e:
                # Log error but don't fail the status update
                print(f"Failed to send cancellation email: {str(e)}")
        
        serializer = self.get_serializer(appointment)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def all_completed_stats(self, request):
        """Get all-time completed sessions statistics across all users"""
        # Get all completed appointments (system-wide)
        queryset = WalkInAppointment.objects.filter(status='completed')
        
        # Count completed sessions
        completed_sessions = queryset.count()
        
        # Count unique students
        unique_students = queryset.values('email').distinct().count()
        
        return Response({
            'completed_sessions': completed_sessions,
            'unique_students': unique_students
        })
    
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def monthly_stats(self, request):
        """Get monthly statistics for current user or all users (admin)"""
        # Get year and month from query params, default to current month
        now = datetime.now()
        year = int(request.query_params.get('year', now.year))
        month = int(request.query_params.get('month', now.month))
        
        # Calculate the first and last day of the month
        first_day = datetime(year, month, 1).date()
        if month == 12:
            last_day = datetime(year + 1, 1, 1).date()
        else:
            last_day = datetime(year, month + 1, 1).date()
        
        # Base queryset
        queryset = WalkInAppointment.objects.filter(
            date__gte=first_day,
            date__lt=last_day
        )
        
        # Filter by user email if not admin
        if not request.user.is_staff:
            queryset = queryset.filter(email=request.user.email)
        
        # Count completed sessions
        completed_sessions = queryset.filter(status='completed').count()
        
        # Count unique students (for admin view)
        if request.user.is_staff:
            unique_students = queryset.values('email').distinct().count()
        else:
            unique_students = 1 if completed_sessions > 0 else 0
        
        return Response({
            'completed_sessions': completed_sessions,
            'unique_students': unique_students,
            'year': year,
            'month': month
        })

class AppointmentViewSet(viewsets.ModelViewSet):
    queryset = Appointment.objects.select_related('user', 'user__userprofile').all()
    serializer_class = AppointmentSerializer
    permission_classes = [IsAuthenticated]
    
    def get_permissions(self):
        if self.action in ['list', 'create', 'update', 'partial_update', 'destroy']:
            return [IsAdminUser()]
        return super().get_permissions()
    
    def get_queryset(self):
        queryset = super().get_queryset()
        # Filter by status if provided
        status_filter = self.request.query_params.get('status', None)
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        return queryset.order_by('-date', '-time')
    
    @action(detail=False, methods=['get'], permission_classes=[IsAdminUser])
    def get_users(self, request):
        """Get all non-admin users for appointment creation"""
        users = User.objects.filter(is_staff=False).select_related('userprofile')
        serializer = UserSerializer(users, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['patch'], permission_classes=[IsAdminUser])
    def update_status(self, request, pk=None):
        """Update appointment status"""
        appointment = self.get_object()
        new_status = request.data.get('status')
        
        if new_status not in dict(Appointment.STATUS_CHOICES):
            return Response(
                {'error': 'Invalid status'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        appointment.status = new_status
        appointment.save()
        serializer = self.get_serializer(appointment)
        return Response(serializer.data)
