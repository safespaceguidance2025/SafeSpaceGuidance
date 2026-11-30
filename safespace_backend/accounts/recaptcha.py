import requests
from django.conf import settings

def verify_recaptcha(token, action=None):
    """
    Verify Google reCAPTCHA v3 token.
    
    Args:
        token (str): The reCAPTCHA token from the frontend
        action (str): Optional action name to verify (e.g., 'login', 'signup')
    
    Returns:
        dict: {
            'success': bool,
            'score': float (0.0 to 1.0, only for v3),
            'action': str,
            'hostname': str,
            'error_codes': list
        }
    """
    if not token:
        return {
            'success': False,
            'error_codes': ['missing-token']
        }
    
    # Prepare the verification request
    payload = {
        'secret': settings.RECAPTCHA_SECRET_KEY,
        'response': token
    }
    
    try:
        # Send verification request to Google
        response = requests.post(
            settings.RECAPTCHA_VERIFY_URL,
            data=payload,
            timeout=5
        )
        result = response.json()
        
        # Check if verification was successful
        if not result.get('success', False):
            return {
                'success': False,
                'error_codes': result.get('error-codes', ['verification-failed'])
            }
        
        # For reCAPTCHA v3, check the score
        score = result.get('score', 0.0)
        if score < settings.RECAPTCHA_MINIMUM_SCORE:
            return {
                'success': False,
                'score': score,
                'error_codes': ['low-score']
            }
        
        # Optionally verify the action matches
        if action and result.get('action') != action:
            return {
                'success': False,
                'error_codes': ['action-mismatch']
            }
        
        return {
            'success': True,
            'score': score,
            'action': result.get('action'),
            'hostname': result.get('hostname')
        }
        
    except requests.RequestException as e:
        return {
            'success': False,
            'error_codes': [f'request-error: {str(e)}']
        }
    except Exception as e:
        return {
            'success': False,
            'error_codes': [f'unknown-error: {str(e)}']
        }
