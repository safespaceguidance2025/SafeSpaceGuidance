from django.db import models
from django.utils import timezone

class Evaluation(models.Model):
    """
    Model to store user feeling evaluations.
    Emotions are encoded as:
    'HE' - Healthy
    'RE' - Reacting
    'IN' - Injured
    'IL' - Ill
    """
    eval_id = models.AutoField(primary_key=True)
    eval_timestamp = models.DateTimeField(auto_now=True)
    eval_feeling = models.CharField(max_length=2)
    user_id = models.ForeignKey(
        'accounts.UserProfile',
        db_column='up_id',
        on_delete=models.DO_NOTHING,
        null=False,
    )

    class Meta:
        db_table = 'evaluation'


class ExportLog(models.Model):
    """
    Model to track evaluation exports for audit purposes.
    """
    EXPORT_FORMAT_CHOICES = [
        ('xlsx', 'Excel'),
        ('docx', 'Word'),
        ('pdf', 'PDF'),
    ]

    export_id = models.AutoField(primary_key=True)
    export_timestamp = models.DateTimeField(auto_now_add=True)
    exported_by = models.ForeignKey(
        'accounts.UserProfile',
        db_column='up_id',
        on_delete=models.DO_NOTHING,
        null=False,
        related_name='evaluations_exported'
    )
    export_record_count = models.IntegerField(null=False)
    export_format = models.CharField(
        max_length=10,
        choices=EXPORT_FORMAT_CHOICES,
        default='xlsx'
    )
    is_data_truncated = models.BooleanField(default=True)
    truncated_record_count = models.IntegerField(null=False)
    notes = models.TextField(
        blank=True,
        null=True,
        help_text="Additional notes about the export"
    )

    class Meta:
        db_table = 'export_log'
        ordering = ['-export_timestamp']

