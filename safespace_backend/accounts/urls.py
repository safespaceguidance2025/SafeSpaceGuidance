from django.urls import path
from . import views

urlpatterns = [
    path('signup/', views.signup, name='signup'),
    path('resend_verification/', views.resend_verification, name='resend_verification'),
    path('confirm-email/<str:key>/', views.confirm_email, name='account_confirm_email'),
    path('signin/', views.signin, name='signin'),

    path('current_user/', views.current_user, name='current_user'),
    path('logout_view/', views.logout_view, name='logout_view'),
    path('get_csrf/', views.get_csrf, name='get_csrf'),
    
    path('oauth/callback/', views.oauth_callback_exchange, name='oauth_callback_exchange'),
    path('forgot_password/', views.forgot_password, name='forgot_password'),
    path('validate_reset_token/', views.validate_reset_token, name='validate_reset_token'),
    path('reset_password/', views.reset_password, name='reset_password'),

    path("update_user_details/", views.update_user_details, name="update_user_details"),
    path("upload_profile_image_file/", views.upload_profile_image_file, name="upload_profile_image_file"),

    path("set_admission_year/", views.set_admission_year, name="set_admission_year"),
    path("calculate_access_year/", views.calculate_access_year, name="calculate_access_year"),
    path("list_expired_access/", views.list_expired_access, name="list_expired_access"),
    path("count_near_expiration/", views.count_near_expiration, name="count_near_expiration"),
    path("deactivate_expired_user/", views.deactivate_expired_user, name="deactivate_expired_user"),
    path("deactivate_all_expired_users/", views.deactivate_all_expired_users, name="deactivate_all_expired_users"),
    path("display_expired_user/", views.display_expired_user, name="display_expired_user"),
    path("delete_all_inactive_user/", views.delete_all_inactive_user, name="delete_all_inactive_user"),

    path("get_user_count/", views.get_user_count, name="get_user_count"),
]
