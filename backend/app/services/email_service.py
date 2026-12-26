from email.message import EmailMessage
import smtplib
from app.core.config import settings


def send_email_notification(to_email: str, subject: str, body: str) -> dict:
    """Send email via SMTP when configured; otherwise return graceful skipped status."""
    if not (settings.SMTP_HOST.strip() and settings.SMTP_USER.strip() and settings.SMTP_PASSWORD.strip()):
        return {"sent": False, "mode": "in_app_only", "message": "SMTP not configured — notification stored in-app."}
    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM
        msg["To"] = to_email
        msg.set_content(body)
        with smtplib.SMTP(settings.SMTP_HOST.strip(), settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.SMTP_USER.strip(), settings.SMTP_PASSWORD.strip())
            server.send_message(msg)
        return {"sent": True, "mode": "smtp", "message": "Email dispatched."}
    except Exception as exc:
        return {"sent": False, "mode": "smtp_error", "message": str(exc)[:200]}
