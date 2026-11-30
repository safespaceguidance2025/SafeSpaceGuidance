from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'appointments', views.AppointmentViewSet, basename='appointment')
router.register(r'walkin', views.WalkInAppointmentViewSet, basename='walkin-appointment')
router.register(r'available-hours', views.AvailableHoursViewSet, basename='available-hours')
router.register(r'blocked-slots', views.BlockedTimeSlotViewSet, basename='blocked-slots')
router.register(r'session-types', views.SessionTypeViewSet, basename='session-type')

urlpatterns = [
    path('', include(router.urls)),
]
