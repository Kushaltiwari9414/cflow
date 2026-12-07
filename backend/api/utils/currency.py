import json
from decimal import Decimal, InvalidOperation
from pathlib import Path
from time import time
from urllib.error import URLError
from urllib.request import Request, urlopen

from django.conf import settings

CURRENCY_SYMBOLS = {
    'INR': '₹',
    'USD': '$',
    'EUR': '€',
}


def get_currency_symbol(currency_code):
    return CURRENCY_SYMBOLS.get((currency_code or '').upper(), currency_code)


def _fetch_usd_rates_from_api():
    raw_key = getattr(settings, 'EXCHANGE_RATE_API_KEY', '') or ''
    api_key = str(raw_key).strip()
    if not api_key:
        return None

    base_url = getattr(settings, 'EXCHANGE_RATE_API_BASE_URL', 'https://v6.exchangerate-api.com/v6').rstrip('/')
    url = f'{base_url}/{api_key}/latest/USD'

    request = Request(url, headers={'User-Agent': 'finance-tracker-app/1.0'})

    try:
        with urlopen(request, timeout=10) as response:
            payload = json.loads(response.read().decode('utf-8'))
    except (URLError, TimeoutError, ValueError):
        return None

    if payload.get('result') != 'success':
        return None

    raw_rates = payload.get('conversion_rates') or {}
    parsed_rates = {}
    for code, rate in raw_rates.items():
        try:
            parsed_rates[code.upper()] = Decimal(str(rate))
        except (InvalidOperation, TypeError):
            continue

    if 'USD' not in parsed_rates:
        parsed_rates['USD'] = Decimal('1')

    return parsed_rates


def _rates_cache_file_path():
    configured_path = getattr(settings, 'CURRENCY_RATES_FILE', '')
    if configured_path:
        return Path(configured_path)
    return Path(settings.BASE_DIR) / 'cache' / 'usd_rates_cache.txt'


def _read_rates_from_file(ignore_ttl=False):
    cache_file = _rates_cache_file_path()
    if not cache_file.exists():
        return None

    try:
        payload = json.loads(cache_file.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return None

    fetched_at = int(payload.get('fetched_at', 0))
    ttl_seconds = int(getattr(settings, 'CURRENCY_RATE_CACHE_TIMEOUT', 60 * 60 * 24))
    if not ignore_ttl and fetched_at > 0 and int(time()) - fetched_at > ttl_seconds:
        return None

    raw_rates = payload.get('conversion_rates') or {}
    parsed_rates = {}
    for code, rate in raw_rates.items():
        try:
            parsed_rates[code.upper()] = Decimal(str(rate))
        except (InvalidOperation, TypeError):
            continue

    if not parsed_rates:
        return None
    if 'USD' not in parsed_rates:
        parsed_rates['USD'] = Decimal('1')
    return parsed_rates


def _write_rates_to_file(rates):
    cache_file = _rates_cache_file_path()
    try:
        cache_file.parent.mkdir(parents=True, exist_ok=True)
    except OSError:
        return

    serializable_rates = {code: str(rate) for code, rate in rates.items()}
    payload = {
        'fetched_at': int(time()),
        'base_code': 'USD',
        'conversion_rates': serializable_rates,
    }
    try:
        cache_file.write_text(json.dumps(payload), encoding='utf-8')
    except OSError:
        return


def refresh_usd_rates():
    rates = _fetch_usd_rates_from_api()
    if rates:
        _write_rates_to_file(rates)
    return rates


DEFAULT_FALLBACK_RATES = {
    'USD': Decimal('1.0'),
    'INR': Decimal('83.50'),
    'EUR': Decimal('0.92'),
    'GBP': Decimal('0.79'),
}


def get_usd_rates():
    rates = _read_rates_from_file()
    if rates:
        return rates

    rates = refresh_usd_rates()
    if rates:
        return rates

    stale_rates = _read_rates_from_file(ignore_ttl=True)
    if stale_rates:
        return stale_rates

    return DEFAULT_FALLBACK_RATES


def convert_currency_precise(amount, from_currency, to_currency='USD'):
    try:
        amount_decimal = Decimal(str(amount))
    except (InvalidOperation, TypeError):
        return Decimal('0')

    source = (from_currency or 'USD').upper()
    target = (to_currency or 'USD').upper()

    if source == target:
        return amount_decimal

    rates = get_usd_rates()
    source_rate = rates.get(source)
    target_rate = rates.get(target)

    if not source_rate or not target_rate:
        return amount_decimal

    amount_in_usd = amount_decimal / source_rate
    converted = amount_in_usd * target_rate
    return converted


def convert_currency(amount, from_currency, to_currency='USD'):
    converted = convert_currency_precise(amount, from_currency, to_currency)
    return converted.quantize(Decimal('0.01'))