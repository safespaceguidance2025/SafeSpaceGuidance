# Generated migration for SessionType model - Step 1: Create SessionType table
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('appointment', '0005_availablehours_blockedtimeslot'),
    ]

    operations = [
        migrations.CreateModel(
            name='SessionType',
            fields=[
                ('session_type_id', models.AutoField(primary_key=True, serialize=False)),
                ('name', models.CharField(max_length=100, unique=True)),
                ('slug', models.SlugField(max_length=100, unique=True)),
                ('description', models.TextField(blank=True, null=True)),
                ('is_active', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'verbose_name': 'Session Type',
                'verbose_name_plural': 'Session Types',
                'db_table': 'session_type',
                'ordering': ['name'],
            },
        ),
        migrations.AlterField(
            model_name='walkinappointment',
            name='status',
            field=models.CharField(choices=[('pending', 'Pending'), ('confirmed', 'Confirmed'), ('completed', 'Completed'), ('cancelled', 'Cancelled'), ('no-show', 'No Show')], default='confirmed', max_length=20),
        ),
    ]
