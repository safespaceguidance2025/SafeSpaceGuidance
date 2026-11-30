from django.db import models


class Purpose_Visit(models.Model):
    pv_id = models.AutoField(primary_key=True)
    pv_name = models.CharField(max_length=100)

    def __str__(self):
        return self.pv_name


class Visitor_LogBook(models.Model):
    vl_id = models.AutoField(primary_key=True)
    vl_fullname = models.CharField(max_length=200, null=False)
    vl_program = models.CharField(max_length=100, blank=True, null=True)
    vl_description = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    pv_id = models.ForeignKey(
        Purpose_Visit,
        db_column='pv_id',
        on_delete=models.SET_NULL,
        default=None,
        null=True,
    )

    def __str__(self):
        return f"Visitor Signup {self.vl_id} for {self.vl_fullname}"
    
class UsedForAnalytics(models.Model):
    ua_id = models.AutoField(primary_key=True)
    ua_count = models.IntegerField(default=0)
    ua_month = models.CharField(max_length=20, null=False)
    ua_year = models.IntegerField(null=False)
    ua_date_truncated = models.DateTimeField(null=False)

    def __str__(self):
        return f"UsedForAnalytics {self.ua_id}"