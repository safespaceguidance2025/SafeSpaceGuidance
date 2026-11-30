from appointment.models import AvailableHours

print('=== Available Hours in Database ===')
hours = AvailableHours.objects.all().order_by('day_of_week', 'start_time')
if hours.exists():
    for h in hours:
        print(f'{h.day_of_week}: {h.start_time} - {h.end_time} (Active: {h.is_active})')
else:
    print('No hours configured in database!')
