from django.contrib import admin
from .models import UserProfile, Password_Reset

admin.site.register(UserProfile)
admin.site.register(Password_Reset)
