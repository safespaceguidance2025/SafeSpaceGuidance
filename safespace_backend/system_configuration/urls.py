from django.urls import path
from . import views

urlpatterns = [
    path('create_admin_account/', views.create_admin_account, name='create_admin_account'),
    path('display_all_admin_accounts/', views.display_all_admin_accounts, name='display_all_admin_accounts'),
    path('display_deactivated_admin_accounts/', views.display_deactivated_admin_accounts, name='display_deactivated_admin_accounts'),
    path('deactivate_admin_account/', views.deactivate_admin_account, name='deactivate_admin_account'),
    path('activate_admin_account/', views.activate_admin_account, name='activate_admin_account'),
    path('upload_system_picture/', views.upload_system_picture, name='upload_system_picture'),
    path('delete_all_inactive_admin_account/', views.delete_all_inactive_admin_account, name='delete_all_inactive_admin_account'),
    path('list_system_pictures/', views.list_system_pictures, name='list_system_pictures'),
    path('delete_system_picture/', views.delete_system_picture, name='delete_system_picture'),
]