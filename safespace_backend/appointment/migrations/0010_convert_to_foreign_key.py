# Step 5: Remove old session_type column and rename temp column
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('appointment', '0009_migrate_data'),
    ]

    operations = [
        # Remove old CharField session_type
        migrations.RemoveField(
            model_name='walkinappointment',
            name='session_type',
        ),
        migrations.RemoveField(
            model_name='appointment',
            name='session_type',
        ),
        
        # Rename temp column to session_type
        migrations.RenameField(
            model_name='walkinappointment',
            old_name='session_type_temp',
            new_name='session_type',
        ),
        migrations.RenameField(
            model_name='appointment',
            old_name='session_type_temp',
            new_name='session_type',
        ),
        
        # Convert to ForeignKey
        migrations.AlterField(
            model_name='walkinappointment',
            name='session_type',
            field=models.ForeignKey(
                db_column='session_type_id',
                on_delete=django.db.models.deletion.PROTECT,
                related_name='walkin_appointments',
                to='appointment.sessiontype'
            ),
        ),
        migrations.AlterField(
            model_name='appointment',
            name='session_type',
            field=models.ForeignKey(
                db_column='session_type_id',
                on_delete=django.db.models.deletion.PROTECT,
                related_name='appointments',
                to='appointment.sessiontype'
            ),
        ),
    ]
