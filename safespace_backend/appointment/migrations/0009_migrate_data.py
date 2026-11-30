# Step 4: Migrate data from old string field to new foreign key
from django.db import migrations


def migrate_session_types(apps, schema_editor):
    WalkInAppointment = apps.get_model('appointment', 'WalkInAppointment')
    Appointment = apps.get_model('appointment', 'Appointment')
    SessionType = apps.get_model('appointment', 'SessionType')
    
    # Create a mapping of old slug values to new IDs
    session_type_map = {}
    for st in SessionType.objects.all():
        session_type_map[st.slug] = st.session_type_id
    
    # Migrate WalkInAppointment records
    for appt in WalkInAppointment.objects.all():
        old_value = appt.session_type
        if old_value in session_type_map:
            appt.session_type_temp = session_type_map[old_value]
            appt.save(update_fields=['session_type_temp'])
    
    # Migrate Appointment records  
    for appt in Appointment.objects.all():
        old_value = appt.session_type
        if old_value in session_type_map:
            appt.session_type_temp = session_type_map[old_value]
            appt.save(update_fields=['session_type_temp'])


class Migration(migrations.Migration):

    dependencies = [
        ('appointment', '0008_add_temp_columns'),
    ]

    operations = [
        migrations.RunPython(migrate_session_types, migrations.RunPython.noop),
    ]
