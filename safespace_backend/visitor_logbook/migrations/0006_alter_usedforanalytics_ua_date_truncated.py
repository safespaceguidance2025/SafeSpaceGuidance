from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('visitor_logbook', '0005_usedforanalytics'),
    ]

    operations = [
        migrations.AlterField(
            model_name='usedforanalytics',
            name='ua_date_truncated',
            field=models.DateTimeField(),
        ),
    ]
