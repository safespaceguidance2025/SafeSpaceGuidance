from django.urls import path
from . import views

urlpatterns = [
    path("get_purpose_visit/", views.get_purpose_visit, name="purpose_visit"),
    path("add_visitor_logbook/", views.add_visitor_logbook, name="add_visitor_logbook"),
    path("get_today_visitors/", views.get_today_visitors, name="get_today_visitors"),
    path("admin_signin/", views.admin_signin, name="admin_signin"),
    path("current_admin/", views.current_admin, name="current_admin"),
    path("logout_view/", views.logout_view, name="logout_view"),
    path('get_csrf/', views.get_csrf, name='get_csrf'),
    path('fetch_available_years/', views.fetch_available_years, name='fetch_available_years'),
    path('fetch_monthly_counts/', views.fetch_monthly_counts, name='fetch_monthly_counts'),
    path('fetch_truncated_monthly_counts/', views.fetch_truncated_monthly_counts, name='fetch_truncated_monthly_counts'),
    path('fetch_total_visitors/', views.fetch_total_visitors, name='fetch_total_visitors'),
    path('fetch_visitors/', views.fetch_visitors, name='fetch_visitors'),
    path('fetch_visitor_frequency/', views.fetch_visitor_frequency, name='fetch_visitor_frequency'),
    path('truncate_visitor_logbook/', views.truncate_visitor_logbook, name='truncate_visitor_logbook'),
]