from django.core.management.base import BaseCommand
from appointment.models import AvailableHours
from datetime import time

class Command(BaseCommand):
    help = 'Populate default available hours (8 AM - 8 PM, Monday-Friday)'

    def handle(self, *args, **kwargs):
        # Delete existing hours
        AvailableHours.objects.all().delete()
        self.stdout.write('Cleared existing hours')
        
        # Days to add hours for
        weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
        
        # Create 8 AM - 8 PM schedule (excluding 12 PM lunch break)
        for day in weekdays:
            # Morning: 8 AM - 12 PM
            AvailableHours.objects.create(
                day_of_week=day,
                start_time=time(8, 0),
                end_time=time(12, 0),
                is_active=True
            )
            self.stdout.write(f'Created {day.title()}: 08:00 - 12:00')
            
            # Afternoon: 1 PM - 8 PM
            AvailableHours.objects.create(
                day_of_week=day,
                start_time=time(13, 0),
                end_time=time(20, 0),
                is_active=True
            )
            self.stdout.write(f'Created {day.title()}: 13:00 - 20:00')
        
        self.stdout.write(self.style.SUCCESS('\nSuccessfully populated default hours (8 AM - 8 PM, Mon-Fri)'))
        self.stdout.write(self.style.SUCCESS('Lunch break: 12:00 PM - 1:00 PM'))
