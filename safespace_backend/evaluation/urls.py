from django.urls import path
from . import views

urlpatterns = [
    path('submit-evaluation/', views.create_evaluation, name='submit_evaluation'),
    path('update-evaluation/', views.update_evaluation, name='update_evaluation'),
    path('get-today-evaluations/', views.get_today_evaluation, name='get_today_evaluations'),
    path('get-user-evaluations/', views.get_user_evaluations, name='get_user_evaluations'),
    path('get-all-evaluations/', views.get_all_evaluations, name='get_all_evaluations'),
    path('get-evaluation-analytics/', views.get_evaluation_analytics, name='get_evaluation_analytics'),
    path('export-evaluations/', views.export_evaluations, name='export_evaluations'),
    path('get-export-logs/', views.get_export_logs, name='get_export_logs'),
    path('check-export-availability/', views.check_export_availability, name='check_export_availability'),
]