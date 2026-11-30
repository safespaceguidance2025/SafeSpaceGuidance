# Step 2: Populate SessionType with initial data
from django.db import migrations


def populate_session_types(apps, schema_editor):
    SessionType = apps.get_model('appointment', 'SessionType')
    
    session_types = [
        {
            'name': 'Individual Counseling',
            'slug': 'individual-counseling',
            'description': 'One-on-one counseling session with a professional counselor',
            'is_active': True
        },
        {
            'name': 'Group Counseling',
            'slug': 'group-counseling',
            'description': 'Counseling session conducted in a group setting',
            'is_active': True
        },
        {
            'name': 'Group Therapy',
            'slug': 'group-therapy',
            'description': 'Therapeutic group session focusing on specific issues',
            'is_active': True
        },
        {
            'name': 'Others',
            'slug': 'others',
            'description': 'Other types of counseling or therapy sessions',
            'is_active': True
        },
    ]
    
    for session_type_data in session_types:
        SessionType.objects.get_or_create(
            slug=session_type_data['slug'],
            defaults=session_type_data
        )


def reverse_populate(apps, schema_editor):
    SessionType = apps.get_model('appointment', 'SessionType')
    SessionType.objects.filter(
        slug__in=['individual-counseling', 'group-counseling', 'group-therapy', 'others']
    ).delete()


class Migration(migrations.Migration):

    dependencies = [
        ('appointment', '0006_create_sessiontype'),
    ]

    operations = [
        migrations.RunPython(populate_session_types, reverse_populate),
    ]
