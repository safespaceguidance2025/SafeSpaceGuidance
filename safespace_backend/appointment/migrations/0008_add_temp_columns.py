# Step 3: Add temporary columns for migration
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('appointment', '0007_populate_sessiontypes'),
    ]

    operations = [
        # Add temporary columns to store new foreign key values
        migrations.AddField(
            model_name='walkinappointment',
            name='session_type_temp',
            field=models.IntegerField(null=True, blank=True),
        ),
        migrations.AddField(
            model_name='appointment',
            name='session_type_temp',
            field=models.IntegerField(null=True, blank=True),
        ),
    ]
