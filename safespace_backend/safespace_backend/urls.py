from django.contrib import admin
from django.urls import path
from django.urls import include
from django.http import HttpResponse
from .health import health, health_db

def home(request):
    return HttpResponse("Welcome to SafeSpace!")

urlpatterns = [
    path('admin/', admin.site.urls),
    path('accounts/', include('accounts.urls')),
    path('visitor_logbook/', include('visitor_logbook.urls')),
    path('system_configuration/', include('system_configuration.urls')),
    path('accounts/', include('allauth.urls')),
    path('appointment/', include('appointment.urls')),
    path('evaluation/', include('evaluation.urls')),
    path('health/', health),
    path('health_db/', health_db),
    path('', home),
]
