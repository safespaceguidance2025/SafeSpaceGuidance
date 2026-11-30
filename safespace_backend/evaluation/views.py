from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import IsAuthenticated
from accounts.authentication import CookieJWTAuthentication
from rest_framework.response import Response
from rest_framework import status
from django.utils import timezone
from django.db.models import Count, Q, Min, Max
from accounts.models import UserProfile
from io import BytesIO, StringIO
import csv
from datetime import datetime, timedelta
from django.db import transaction
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import inch
import base64

from .models import Evaluation, ExportLog
from .serializers import EvaluationSerializer, CreateEvaluationSerializer, UpdateEvaluationSerializer, ExportLogSerializer


# Helper function to check for existing export in current week
def get_current_week_export():
    """
    Check if an export with data truncation has been completed in the current week (Monday-Sunday).
    Only returns exports where data was truncated, allowing re-exports when data still exists.
    Returns the ExportLog instance if found, None otherwise.
    """
    today = timezone.localdate()
    week_start = today - timedelta(days=today.weekday())  # Monday of current week
    week_end = week_start + timedelta(days=6)  # Sunday of current week
    
    return ExportLog.objects.filter(
        export_timestamp__date__gte=week_start,
        export_timestamp__date__lte=week_end,
        is_data_truncated=True  # Only block if data was truncated
    ).first()


# Helper function to calculate student analytics
def calculate_student_analytics(evaluations):
    """
    Calculate per-student analytics with risk assessment.
    Returns a tuple: (analytics_data, at_risk_students)
    """
    if evaluations.count() == 0:
        return [], []
    
    # Calculate per-student statistics
    student_stats = evaluations.values(
        'user_id__up_id',
        'user_id__fname',
        'user_id__mname', 
        'user_id__lname',
        'user_id__user__email'
    ).annotate(
        total_evals=Count('eval_id'),
        ill_count=Count('eval_id', filter=Q(eval_feeling='IL')),
        injured_count=Count('eval_id', filter=Q(eval_feeling='IN')),
        reacting_count=Count('eval_id', filter=Q(eval_feeling='RE')),
        healthy_count=Count('eval_id', filter=Q(eval_feeling='HE')),
        latest_eval=Max('eval_timestamp'),
        earliest_eval=Min('eval_timestamp')
    ).order_by('-ill_count', '-injured_count')
    
    # Build analytics data with risk assessment
    analytics_data = []
    at_risk_students = []
    
    for student in student_stats:
        full_name = f"{student['user_id__fname']} {student['user_id__mname'] or ''} {student['user_id__lname']}".strip()
        
        # Calculate percentages
        ill_percentage = (student['ill_count'] / student['total_evals'] * 100) if student['total_evals'] > 0 else 0
        injured_percentage = (student['injured_count'] / student['total_evals'] * 100) if student['total_evals'] > 0 else 0
        
        # Risk assessment
        risk_level = "normal"
        risk_reasons = []
        
        # Flag if student has any "Ill" evaluations
        if student['ill_count'] > 0:
            risk_level = "high"
            risk_reasons.append(f"Reported feeling 'Ill' {student['ill_count']} time(s) ({ill_percentage:.1f}%)")
        
        # Flag if >50% of evaluations are "Injured" or worse
        negative_percentage = ill_percentage + injured_percentage
        if negative_percentage > 50 and student['total_evals'] >= 3:
            if risk_level != "high":
                risk_level = "medium"
            risk_reasons.append(f"{negative_percentage:.1f}% of evaluations are concerning (Injured/Ill)")
        
        # Flag if consistently injured (>3 injured evaluations)
        if student['injured_count'] >= 3 and ill_percentage == 0:
            if risk_level == "normal":
                risk_level = "medium"
            risk_reasons.append(f"Consistently reporting 'Injured' status ({student['injured_count']} times)")
        
        student_summary = {
            "user_id": student['user_id__up_id'],
            "name": full_name,
            "email": student['user_id__user__email'],
            "total_evaluations": student['total_evals'],
            "breakdown": {
                "healthy": student['healthy_count'],
                "reacting": student['reacting_count'],
                "injured": student['injured_count'],
                "ill": student['ill_count']
            },
            "percentages": {
                "healthy": round((student['healthy_count'] / student['total_evals'] * 100), 1),
                "reacting": round((student['reacting_count'] / student['total_evals'] * 100), 1),
                "injured": round(injured_percentage, 1),
                "ill": round(ill_percentage, 1)
            },
            "risk_level": risk_level,
            "risk_reasons": risk_reasons,
            "date_range": {
                "first_evaluation": student['earliest_eval'].strftime('%Y-%m-%d'),
                "last_evaluation": student['latest_eval'].strftime('%Y-%m-%d')
            }
        }
        
        analytics_data.append(student_summary)
        
        # Add to at-risk list if flagged
        if risk_level in ["high", "medium"]:
            at_risk_students.append(student_summary)
    
    return analytics_data, at_risk_students


@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def create_evaluation(request):
    """Create a new evaluation for the authenticated user."""
    serializer = CreateEvaluationSerializer(data=request.data)
    if not serializer.is_valid():
        return Response({"success": False, "errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

    validated_data = serializer.validated_data
    
    try:
        # Get the user's profile
        user_profile = UserProfile.objects.get(user=request.user)
        
        # Check if user already has an evaluation today
        today = timezone.localdate()
        existing_eval = Evaluation.objects.filter(
            user_id=user_profile,
            eval_timestamp__date=today
        ).first()
        
        if existing_eval:
            return Response({
                "success": False, 
                "errors": {"eval_feeling": ["You have already submitted an evaluation today. Use update instead."]}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Create new evaluation
        evaluation = Evaluation.objects.create(
            user_id=user_profile,
            eval_feeling=validated_data['eval_feeling']
        )
        
        response_serializer = EvaluationSerializer(evaluation)
        return Response({
            "success": True, 
            "message": "Evaluation created successfully.",
            "data": response_serializer.data
        }, status=status.HTTP_201_CREATED)
        
    except UserProfile.DoesNotExist:
        return Response({
            "success": False, 
            "errors": {"user": ["User profile not found."]}
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({
            "success": False, 
            "errors": {"non_field_errors": [str(e)]}
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def get_user_evaluations(request):
    """Get all evaluations for the authenticated user."""
    try:
        user_profile = UserProfile.objects.get(user=request.user)
        evaluations = Evaluation.objects.filter(user_id=user_profile).order_by('-eval_timestamp')
        serializer = EvaluationSerializer(evaluations, many=True)
        
        return Response({
            "success": True,
            "data": serializer.data
        }, status=status.HTTP_200_OK)
        
    except UserProfile.DoesNotExist:
        return Response({
            "success": False, 
            "errors": {"user": ["User profile not found."]}
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({
            "success": False, 
            "errors": {"non_field_errors": [str(e)]}
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def get_today_evaluation(request):
    """Get today's evaluation for the authenticated user."""
    try:
        user_profile = UserProfile.objects.get(user=request.user)
        today = timezone.localdate()
        
        evaluation = Evaluation.objects.filter(
            user_id=user_profile,
            eval_timestamp__date=today
        ).first()
        
        if not evaluation:
            return Response({
                "success": False,
                "message": "No evaluation found for today."
            }, status=status.HTTP_404_NOT_FOUND)
        
        serializer = EvaluationSerializer(evaluation)
        return Response({
            "success": True,
            "data": serializer.data
        }, status=status.HTTP_200_OK)
        
    except UserProfile.DoesNotExist:
        return Response({
            "success": False, 
            "errors": {"user": ["User profile not found."]}
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({
            "success": False, 
            "errors": {"non_field_errors": [str(e)]}
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def update_evaluation(request):
    """Update an evaluation (only allowed for today's evaluation)."""
    eval_id = request.data.get('eval_id')
    
    if not eval_id:
        return Response({
            "success": False,
            "errors": {"eval_id": ["This field is required."]}
        }, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        user_profile = UserProfile.objects.get(user=request.user)
        evaluation = Evaluation.objects.get(eval_id=eval_id, user_id=user_profile)
        
        serializer = UpdateEvaluationSerializer(evaluation, data=request.data, partial=True)
        if not serializer.is_valid():
            return Response({
                "success": False, 
                "errors": serializer.errors
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Update the evaluation
        evaluation.eval_feeling = serializer.validated_data['eval_feeling']
        evaluation.save()  # This will auto-update eval_timestamp due to auto_now=True
        
        response_serializer = EvaluationSerializer(evaluation)
        return Response({
            "success": True,
            "message": "Evaluation updated successfully.",
            "data": response_serializer.data
        }, status=status.HTTP_200_OK)
        
    except UserProfile.DoesNotExist:
        return Response({
            "success": False, 
            "errors": {"user": ["User profile not found."]}
        }, status=status.HTTP_404_NOT_FOUND)
    except Evaluation.DoesNotExist:
        return Response({
            "success": False, 
            "errors": {"evaluation": ["Evaluation not found or does not belong to you."]}
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({
            "success": False, 
            "errors": {"non_field_errors": [str(e)]}
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def get_all_evaluations(request):
    """Get all evaluations from all users with counts for each feeling. Admin only"""
    
    try:
        # Get all evaluations ordered by timestamp (most recent first)
        evaluations = Evaluation.objects.all().order_by('-eval_timestamp')
        serializer = EvaluationSerializer(evaluations, many=True)
        
        # Calculate counts for each feeling
        feeling_counts = Evaluation.objects.aggregate(
            healthy=Count('eval_id', filter=Q(eval_feeling='HE')),
            reacting=Count('eval_id', filter=Q(eval_feeling='RE')),
            injured=Count('eval_id', filter=Q(eval_feeling='IN')),
            ill=Count('eval_id', filter=Q(eval_feeling='IL'))
        )
        
        total_count = evaluations.count()
        
        return Response({
            "success": True,
            "data": serializer.data,
            "total_count": total_count,
            "feeling_counts": {
                "healthy": feeling_counts['healthy'],
                "reacting": feeling_counts['reacting'],
                "injured": feeling_counts['injured'],
                "ill": feeling_counts['ill']
            }
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response({
            "success": False, 
            "errors": {"non_field_errors": [str(e)]}
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def export_evaluations(request):
    """Export all evaluations with analytics to CSV/Excel/PDF and optionally truncate data (Admin only)."""
    
    try:
        # Check if an export was already done this week (globally)
        existing_export = get_current_week_export()
        
        if existing_export:
            return Response({
                "success": False,
                "errors": {"export": [
                    f"Data was already exported and truncated this week by {existing_export.exported_by.fname} {existing_export.exported_by.lname} on {existing_export.export_timestamp.strftime('%Y-%m-%d %H:%M:%S')}. New evaluations can be exported next week."
                ]}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        export_format = request.data.get('export_format', 'csv')
        truncate_after = request.data.get('truncate_after', True)
        notes = request.data.get('notes', '')
        
        # Get all evaluations
        evaluations = Evaluation.objects.all().select_related('user_id__user').order_by('-eval_timestamp')
        record_count = evaluations.count()
        
        if record_count == 0:
            return Response({
                "success": False,
                "errors": {"evaluations": ["No evaluations to export."]}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Calculate analytics for export
        feeling_map = {'HE': 'Healthy', 'RE': 'Reacting', 'IN': 'Injured', 'IL': 'Ill'}
        
        # Prepare evaluation data
        export_data = []
        for eval in evaluations:
            export_data.append({
                'eval_id': eval.eval_id,
                'user_id': eval.user_id.up_id,
                'user_name': f"{eval.user_id.fname} {eval.user_id.lname}".title(),
                'feeling': feeling_map.get(eval.eval_feeling, eval.eval_feeling),
                'feeling_code': eval.eval_feeling,
                'timestamp': eval.eval_timestamp.strftime('%Y-%m-%d %H:%M:%S')
            })
        
        # Calculate student analytics using helper function
        student_summaries, at_risk_students = calculate_student_analytics(evaluations)
        
        # Format analytics data for export (convert to export-friendly format)
        analytics_data = []
        for student in student_summaries:
            # Map risk level to export format
            risk_level_map = {"high": "HIGH RISK", "medium": "Medium Risk", "normal": "Normal"}
            
            analytics_data.append({
                'user_id': student['user_id'],
                'name': student['name'].title(),
                'email': student['email'],
                'total_evals': student['total_evaluations'],
                'healthy': student['breakdown']['healthy'],
                'reacting': student['breakdown']['reacting'],
                'injured': student['breakdown']['injured'],
                'ill': student['breakdown']['ill'],
                'risk_level': risk_level_map.get(student['risk_level'], student['risk_level']),
                'risk_reasons': '; '.join(student['risk_reasons']) if student['risk_reasons'] else 'None',
                'first_eval': student['date_range']['first_evaluation'],
                'last_eval': student['date_range']['last_evaluation']
            })
        
        # Generate file based on format
        file_content = None
        filename = None
        
        if export_format == 'csv':
            # Create CSV with both evaluations and analytics
            csv_buffer = StringIO()
            
            # Evaluations section
            csv_buffer.write("EVALUATION DATA\n")
            csv_writer = csv.DictWriter(
                csv_buffer,
                fieldnames=['eval_id', 'user_id', 'user_name', 'feeling', 'timestamp']
            )
            csv_writer.writeheader()
            for data in export_data:
                csv_writer.writerow({
                    'eval_id': data['eval_id'],
                    'user_id': data['user_id'],
                    'user_name': data['user_name'],
                    'feeling': data['feeling'],
                    'timestamp': data['timestamp']
                })
            
            # Analytics section
            csv_buffer.write("\n\nSTUDENT ANALYTICS & AT-RISK REPORT\n")
            analytics_writer = csv.DictWriter(
                csv_buffer,
                fieldnames=['name', 'email', 'risk_level', 'total_evals', 'healthy', 'reacting', 'injured', 'ill', 'risk_reasons', 'first_eval', 'last_eval'],
                extrasaction='ignore'  # Ignore extra fields not in fieldnames
            )
            analytics_writer.writeheader()
            analytics_writer.writerows(analytics_data)
            
            file_content = csv_buffer.getvalue()
            csv_buffer.close()
            filename = f"evaluations_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
            
        elif export_format == 'xlsx':
            # Create Excel with multiple sheets
            wb = Workbook()
            
            # Evaluations sheet
            ws_eval = wb.active
            ws_eval.title = "Evaluations"
            
            headers = ['Eval ID', 'User ID', 'User Name', 'Feeling', 'Timestamp']
            ws_eval.append(headers)
            
            header_fill = PatternFill(start_color="16a34a", end_color="16a34a", fill_type="solid")
            header_font = Font(bold=True, color="FFFFFF")
            for cell in ws_eval[1]:
                cell.fill = header_fill
                cell.font = header_font
                cell.alignment = Alignment(horizontal="center", vertical="center")
            
            for data in export_data:
                ws_eval.append([
                    data['eval_id'],
                    data['user_id'],
                    data['user_name'],
                    data['feeling'],
                    data['timestamp']
                ])
            
            ws_eval.column_dimensions['A'].width = 12
            ws_eval.column_dimensions['B'].width = 12
            ws_eval.column_dimensions['C'].width = 25
            ws_eval.column_dimensions['D'].width = 15
            ws_eval.column_dimensions['E'].width = 20
            
            # Analytics sheet
            ws_analytics = wb.create_sheet("Student Analytics")
            
            analytics_headers = ['Name', 'Email', 'Risk Level', 'Total Evals', 'Healthy', 'Reacting', 'Injured', 'Ill', 'Risk Reasons', 'First Eval', 'Last Eval']
            ws_analytics.append(analytics_headers)
            
            for cell in ws_analytics[1]:
                cell.fill = header_fill
                cell.font = header_font
                cell.alignment = Alignment(horizontal="center", vertical="center")
            
            for data in analytics_data:
                ws_analytics.append([
                    data['name'],
                    data['email'],
                    data['risk_level'],
                    data['total_evals'],
                    data['healthy'],
                    data['reacting'],
                    data['injured'],
                    data['ill'],
                    data['risk_reasons'],
                    data['first_eval'],
                    data['last_eval']
                ])
                
                # Color code risk levels
                row_num = ws_analytics.max_row
                risk_cell = ws_analytics.cell(row=row_num, column=3)
                if data['risk_level'] == 'HIGH RISK':
                    risk_cell.fill = PatternFill(start_color="FF0000", end_color="FF0000", fill_type="solid")
                    risk_cell.font = Font(bold=True, color="FFFFFF")
                elif data['risk_level'] == 'Medium Risk':
                    risk_cell.fill = PatternFill(start_color="FFA500", end_color="FFA500", fill_type="solid")
                    risk_cell.font = Font(bold=True)
            
            ws_analytics.column_dimensions['A'].width = 25
            ws_analytics.column_dimensions['B'].width = 30
            ws_analytics.column_dimensions['C'].width = 15
            ws_analytics.column_dimensions['D'].width = 12
            ws_analytics.column_dimensions['E'].width = 10
            ws_analytics.column_dimensions['F'].width = 10
            ws_analytics.column_dimensions['G'].width = 10
            ws_analytics.column_dimensions['H'].width = 10
            ws_analytics.column_dimensions['I'].width = 40
            ws_analytics.column_dimensions['J'].width = 15
            ws_analytics.column_dimensions['K'].width = 15
            
            excel_buffer = BytesIO()
            wb.save(excel_buffer)
            file_content = base64.b64encode(excel_buffer.getvalue()).decode('utf-8')
            excel_buffer.close()
            filename = f"evaluations_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
            
        elif export_format == 'pdf':
            # Create PDF with both evaluations and analytics
            pdf_buffer = BytesIO()
            doc = SimpleDocTemplate(pdf_buffer, pagesize=letter)
            elements = []
            
            styles = getSampleStyleSheet()
            title_style = styles['Heading1']
            heading_style = styles['Heading2']
            
            # Title
            title = Paragraph("Evaluation Export Report", title_style)
            elements.append(title)
            elements.append(Spacer(1, 0.3*inch))
            
            # Export info
            info_style = styles['Normal']
            export_info = Paragraph(
                f"<b>Export Date:</b> {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}<br/>"
                f"<b>Total Records:</b> {record_count}<br/>"
                f"<b>Total Students:</b> {len(analytics_data)}",
                info_style
            )
            elements.append(export_info)
            elements.append(Spacer(1, 0.3*inch))
            
            # Evaluations table
            elements.append(Paragraph("Evaluation Data", heading_style))
            elements.append(Spacer(1, 0.1*inch))
            
            eval_table_data = [['Eval ID', 'User Name', 'Feeling', 'Timestamp']]
            for data in export_data[:50]:  # Limit for PDF size
                eval_table_data.append([
                    str(data['eval_id']),
                    data['user_name'].title(),
                    data['feeling'],
                    data['timestamp']
                ])
            
            eval_table = Table(eval_table_data, colWidths=[0.8*inch, 2*inch, 1.2*inch, 1.8*inch])
            eval_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#16a34a')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 10),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('GRID', (0, 0), (-1, -1), 1, colors.black),
                ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
                ('FONTSIZE', (0, 1), (-1, -1), 8),
            ]))
            elements.append(eval_table)
            
            # Analytics section
            elements.append(Spacer(1, 0.5*inch))
            elements.append(Paragraph("Student Analytics & At-Risk Report", heading_style))
            elements.append(Spacer(1, 0.1*inch))
            
            analytics_table_data = [['Name', 'Risk', 'Evals', 'Ill', 'Injured', 'Risk Reasons']]
            for data in analytics_data:
                analytics_table_data.append([
                    data['name'].title(),
                    data['risk_level'],
                    str(data['total_evals']),
                    str(data['ill']),
                    str(data['injured']),
                    data['risk_reasons'][:50] + '...' if len(data['risk_reasons']) > 50 else data['risk_reasons']
                ])
            
            analytics_table = Table(analytics_table_data, colWidths=[1.5*inch, 0.8*inch, 0.5*inch, 0.4*inch, 0.6*inch, 2*inch])
            analytics_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#16a34a')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 9),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('GRID', (0, 0), (-1, -1), 1, colors.black),
                ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
                ('FONTSIZE', (0, 1), (-1, -1), 7),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ]))
            elements.append(analytics_table)
            
            doc.build(elements)
            file_content = base64.b64encode(pdf_buffer.getvalue()).decode('utf-8')
            pdf_buffer.close()
            filename = f"evaluations_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        
        else:
            return Response({
                "success": False,
                "errors": {"export_format": ["Invalid export format. Must be 'csv', 'xlsx', or 'pdf'."]}    
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get user profile
        user_profile = UserProfile.objects.get(user=request.user)
        
        # Use transaction to ensure atomicity
        with transaction.atomic():
            # Create export log entry
            export_log = ExportLog.objects.create(
                exported_by=user_profile,
                export_record_count=record_count,
                export_format=export_format,
                is_data_truncated=truncate_after,
                truncated_record_count=record_count if truncate_after else 0,
                notes=notes
            )
            
            # Truncate data if requested
            truncated_count = 0
            if truncate_after:
                truncated_count, _ = Evaluation.objects.all().delete()
                export_log.truncated_record_count = truncated_count
                export_log.save()
        
        export_log_serializer = ExportLogSerializer(export_log)
        
        return Response({
            "success": True,
            "message": f"Evaluations exported successfully. {truncated_count if truncate_after else 0} records truncated.",
            "export_log": export_log_serializer.data,
            "file_content": file_content,
            "filename": filename,
            "export_format": export_format
        }, status=status.HTTP_200_OK)
        
    except UserProfile.DoesNotExist:
        return Response({
            "success": False, 
            "errors": {"user": ["User profile not found."]}
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({
            "success": False, 
            "errors": {"non_field_errors": [str(e)]}
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def get_evaluation_analytics(request):
    """
    Get analytics and insights from evaluation data (Admin only).
    Includes:
    - Students at risk (Ill or consistently Injured)
    - Overall mental health trends
    - User-level summaries with flags for those needing attention
    """
    
    try:
        # Get all evaluations
        evaluations = Evaluation.objects.all().select_related('user_id__user')
        
        if evaluations.count() == 0:
            return Response({
                "success": True,
                "message": "No evaluation data available for analytics.",
                "data": {
                    "overall_stats": {},
                    "at_risk_students": [],
                    "student_summaries": []
                }
            }, status=status.HTTP_200_OK)
        
        # Overall statistics
        total_count = evaluations.count()
        feeling_counts = evaluations.aggregate(
            healthy=Count('eval_id', filter=Q(eval_feeling='HE')),
            reacting=Count('eval_id', filter=Q(eval_feeling='RE')),
            injured=Count('eval_id', filter=Q(eval_feeling='IN')),
            ill=Count('eval_id', filter=Q(eval_feeling='IL'))
        )
        
        # Get date range
        date_range = evaluations.aggregate(
            earliest=Min('eval_timestamp'),
            latest=Max('eval_timestamp')
        )
        
        # Calculate student analytics using helper function
        student_summaries, at_risk_students = calculate_student_analytics(evaluations)
        
        return Response({
            "success": True,
            "data": {
                "overall_stats": {
                    "total_evaluations": total_count,
                    "date_range": {
                        "earliest": date_range['earliest'].strftime('%Y-%m-%d %H:%M:%S') if date_range['earliest'] else None,
                        "latest": date_range['latest'].strftime('%Y-%m-%d %H:%M:%S') if date_range['latest'] else None
                    },
                    "feeling_distribution": {
                        "healthy": feeling_counts['healthy'],
                        "reacting": feeling_counts['reacting'],
                        "injured": feeling_counts['injured'],
                        "ill": feeling_counts['ill']
                    },
                    "percentages": {
                        "healthy": round((feeling_counts['healthy'] / total_count * 100), 1),
                        "reacting": round((feeling_counts['reacting'] / total_count * 100), 1),
                        "injured": round((feeling_counts['injured'] / total_count * 100), 1),
                        "ill": round((feeling_counts['ill'] / total_count * 100), 1)
                    }
                },
                "at_risk_students": at_risk_students,
                "student_summaries": student_summaries,
                "summary": {
                    "total_students": len(student_summaries),
                    "high_risk_count": len([s for s in at_risk_students if s['risk_level'] == 'high']),
                    "medium_risk_count": len([s for s in at_risk_students if s['risk_level'] == 'medium'])
                }
            }
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response({
            "success": False, 
            "errors": {"non_field_errors": [str(e)]}
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def get_export_logs(request):
    """Get all export logs (Admin only)."""
    try:
        export_logs = ExportLog.objects.all()
        serializer = ExportLogSerializer(export_logs, many=True)
        
        return Response({
            "success": True,
            "data": serializer.data
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response({
            "success": False, 
            "errors": {"non_field_errors": [str(e)]}
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@authentication_classes([CookieJWTAuthentication])
@permission_classes([IsAuthenticated])
def check_export_availability(request):
    """
    Check if export is available.
    Export is blocked only if data was truncated in the current week.
    Returns availability status and last export info if exists.
    """
    
    try:
        # Check for truncated export this week (blocking condition)
        truncated_export = get_current_week_export()
        
        # Also get the most recent export regardless of truncation (for UI info)
        today = timezone.localdate()
        week_start = today - timedelta(days=today.weekday())
        week_end = week_start + timedelta(days=6)
        last_export = ExportLog.objects.filter(
            export_timestamp__date__gte=week_start,
            export_timestamp__date__lte=week_end
        ).order_by('-export_timestamp').first()
        
        if truncated_export:
            return Response({
                "success": True,
                "available": False,
                "message": f"Data was truncated this week",
                "last_export": ExportLogSerializer(truncated_export).data,
                "blocked_reason": "truncated"
            }, status=status.HTTP_200_OK)
        else:
            response_data = {
                "success": True,
                "available": True,
                "message": "Export is available"
            }
            
            # Include last export info if exists (even if not truncated)
            if last_export:
                response_data["last_export"] = ExportLogSerializer(last_export).data
                response_data["message"] = "Export available (previous export did not truncate data)"
            
            return Response(response_data, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response({
            "success": False, 
            "errors": {"non_field_errors": [str(e)]}
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)