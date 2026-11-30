from django.http import JsonResponse

from accounts.models import UserProfile


def health(request):
    # No database work. cron-job.org pings this every ~14 minutes.
    return JsonResponse({"status": "ok"})


def health_db(request):
    # One tiny real read so Supabase counts it as activity. Pinged once a day.
    UserProfile.objects.only("up_id").first()
    return JsonResponse({"status": "ok", "db": True})