"""Paced ETF transfers with bounded concurrency, timeouts and provider backoff."""
import email.utils
import threading
import time
import requests

_local = threading.local()
_lock = threading.Lock()
_next = {}
_HEADERS = {'User-Agent': 'StockLens/0.4.0 (personal offline research; +https://github.com/Minnerman/StockLens)'}


def _backoff(header, default):
    try:
        return max(default, int(header))
    except (TypeError, ValueError):
        try:
            return max(default, email.utils.parsedate_to_datetime(header).timestamp() - time.time())
        except (TypeError, ValueError, OverflowError):
            return default


def _pace(host, stop):
    while not stop.is_set():
        with _lock:
            now = time.monotonic()
            wait = _next.get(host, 0) - now
            if wait <= 0:
                _next[host] = now + (0.075 if host == 'etfiq.com' else 0.35)
                return
        stop.wait(min(wait, 2))
    raise InterruptedError()


def fetch(url, stop, limit, optional=False):
    host = url.split('/')[2]
    if host not in ('etfiq.com', 'www.kaggle.com', 'www.nasdaqtrader.com') or not url.startswith('https://'):
        raise ValueError('Unrecognised ETF provider')
    if not hasattr(_local, 'session'):
        _local.session = requests.Session()
        _local.session.headers.update(_HEADERS)
    for attempt in range(3):
        _pace(host, stop)
        delay = 2 ** attempt
        try:
            with _local.session.get(url, timeout=(7, 25), stream=True,
                                    allow_redirects=host == 'www.kaggle.com') as reply:
                if not reply.url.startswith('https://') or reply.is_redirect:
                    raise ValueError('Unexpected data redirect')
                if reply.status_code == 404 and optional:
                    return None
                if reply.status_code in (429, 503) or 'Retry-After' in reply.headers:
                    delay = _backoff(reply.headers.get('Retry-After'), max(5, 4*delay))
                    with _lock:
                        _next[host] = max(_next[host], time.monotonic() + delay)
                reply.raise_for_status()
                data = bytearray()
                for chunk in reply.iter_content(65536):
                    if stop.is_set():
                        raise InterruptedError()
                    data.extend(chunk)
                    if len(data) > limit:
                        raise ValueError('Unexpected data size')
                return data
        except requests.RequestException as exc:
            code = exc.response.status_code if exc.response is not None else None
            if attempt == 2 or (code and code < 500 and code not in (408, 429)):
                raise
            if stop.wait(min(delay, 60)):
                raise InterruptedError()
