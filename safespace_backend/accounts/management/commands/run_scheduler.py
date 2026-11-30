from django.core.management.base import BaseCommand
from apscheduler.schedulers.blocking import BlockingScheduler
from django.core.management import call_command
import logging

logger = logging.getLogger(__name__)

class Command(BaseCommand):
    help = "Runs the APScheduler for cleanup_unverified_users daily."

    def handle(self, *args, **options):
        scheduler = BlockingScheduler(timezone="Asia/Manila")

        scheduler.add_job(
            lambda: call_command("cleanup_unverified_users"),
            trigger="cron",
            hour=0, minute=0,  # every midnight
            id="cleanup_unverified_users",
            replace_existing=True,
        )

        logger.info("APScheduler started (cleanup_unverified_users job scheduled daily at midnight).")

        try:
            scheduler.start()
        except (KeyboardInterrupt, SystemExit):
            scheduler.shutdown()
            logger.info("APScheduler stopped.")