from django.db import models
from django.contrib.auth.models import User

class UserProfile(models.Model):
    up_id = models.AutoField(primary_key=True)
    fname = models.CharField(max_length=30, blank=True, null=True)
    mname = models.CharField(max_length=30, blank=True, null=True)
    lname = models.CharField(max_length=30, blank=True, null=True)
    dob = models.DateField(blank=True, null=True)
    sex = models.CharField(max_length=10, blank=True, null=True)
    phone = models.CharField(max_length=12, unique=True, blank=True, null=True)
    admission_year = models.IntegerField(blank=True, null=True)
    profile_img = models.TextField(blank=True, null=True)

    user = models.OneToOneField(
        User,
        db_column='user_id',
        on_delete=models.CASCADE, 
        default=None,
        null=True
    )

    def __str__(self):
        return f"{self.fname} {self.lname} - {self.user.email}"
    
class Password_Reset(models.Model):
    pr_id = models.AutoField(primary_key=True)
    token = models.CharField(max_length=128, unique=True)
    email = models.EmailField(max_length=254)
    expires_at = models.DateTimeField()
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Password Reset for {self.email} - Used: {self.is_used}"
