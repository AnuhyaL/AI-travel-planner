"""The one place TripWise talks to Claude (Anthropic API).

- Credentials: ANTHROPIC_API_KEY from backend/.env. If it is empty, the SDK
  falls back to its own sign-in (`ant auth login`) when that exists.
- Long outputs are streamed so requests don't time out; we only use the final message.
- Structured outputs: Claude's reply must match a Pydantic model, and it is
  validated again here before anything is saved.
- Server-side fallbacks: if Claude's safety classifiers decline a request,
  Anthropic retries it on its recommended fallback model in the same call.
- Every SDK error becomes a friendly AppError with the right status code.
"""

import logging
import threading
from typing import TypeVar

import anthropic
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings
from app.core.errors import AppError

logger = logging.getLogger(__name__)

FALLBACK_BETA = "server-side-fallback-2026-07-01"
ModelT = TypeVar("ModelT", bound=BaseModel)

_client: anthropic.Anthropic | None = None
_client_key: str | None = None
_lock = threading.Lock()


def is_configured() -> bool:
    return bool(get_settings().anthropic_api_key.get_secret_value().strip())


def get_client() -> anthropic.Anthropic:
    global _client, _client_key
    settings = get_settings()
    key = settings.anthropic_api_key.get_secret_value().strip()
    with _lock:
        if _client is None or _client_key != key:
            options = {"timeout": settings.claude_timeout_seconds, "max_retries": 2}
            _client = anthropic.Anthropic(api_key=key, **options) if key else anthropic.Anthropic(**options)
            _client_key = key
        return _client


def set_client(client) -> None:
    """Tests inject a fake client here. None goes back to the real one."""
    global _client, _client_key
    with _lock:
        _client = client
        _client_key = get_settings().anthropic_api_key.get_secret_value().strip() if client else None


def _base_kwargs(effort: str, max_tokens: int) -> dict:
    settings = get_settings()
    kwargs: dict = {
        "model": settings.claude_model,
        "max_tokens": max_tokens,
        "output_config": {"effort": effort},
    }
    if settings.claude_fallbacks_enabled:
        kwargs["betas"] = [FALLBACK_BETA]
        kwargs["fallbacks"] = "default"
    return kwargs


def _friendly_error(exc: Exception) -> AppError:
    if isinstance(exc, TypeError) and "authentication" in str(exc).lower():
        return AppError(
            "Claude isn't set up yet. Add ANTHROPIC_API_KEY to backend/.env and restart the backend.",
            status_code=503,
            code="ai_not_configured",
        )
    if isinstance(exc, anthropic.AuthenticationError):
        return AppError(
            "Claude rejected the API key. Check ANTHROPIC_API_KEY in backend/.env.",
            status_code=503,
            code="ai_not_configured",
        )
    if isinstance(exc, anthropic.PermissionDeniedError):
        return AppError("This Claude API key isn't allowed to use the configured model.", status_code=503)
    if isinstance(exc, anthropic.NotFoundError):
        return AppError("The Claude model in CLAUDE_MODEL isn't available. Check the name.", status_code=503)
    if isinstance(exc, anthropic.RateLimitError):
        return AppError("Claude is receiving too many requests right now. Try again in a minute.", status_code=429)
    if isinstance(exc, anthropic.BadRequestError):
        logger.error("Claude rejected the request: %s", exc)
        return AppError("Claude couldn't process this request.", status_code=502)
    if isinstance(exc, anthropic.APIStatusError):
        logger.warning("Claude API error %s: %s", exc.status_code, exc)
        return AppError("Claude is temporarily unavailable. Try again shortly.", status_code=503)
    if isinstance(exc, anthropic.APIConnectionError):
        logger.warning("Could not reach Claude: %s", exc)
        return AppError("Could not reach Claude. Check the server's internet connection.", status_code=503)
    logger.exception("Unexpected Claude error")
    return AppError("Something went wrong while talking to Claude.", status_code=502)


def _check_stop(message) -> None:
    if message.stop_reason == "refusal":
        raise AppError(
            "Claude declined this request. Try rewording your notes or instructions.",
            status_code=422,
            code="ai_refused",
        )
    if message.stop_reason == "max_tokens":
        raise AppError(
            "The plan was too long to finish. Try fewer days or shorter instructions.",
            status_code=502,
            code="ai_incomplete",
        )


def _text_of(message) -> str:
    return "".join(block.text for block in message.content if getattr(block, "type", "") == "text").strip()


def generate_structured(system: str, prompt: str, output_model: type[ModelT], effort: str | None = None) -> ModelT:
    """Asks Claude for JSON matching output_model and returns the validated object."""
    settings = get_settings()
    kwargs = _base_kwargs(effort or settings.claude_effort, settings.claude_max_tokens)
    try:
        with get_client().beta.messages.stream(
            **kwargs,
            system=system,
            messages=[{"role": "user", "content": prompt}],
            output_format=output_model,
        ) as stream:
            message = stream.get_final_message()
    except AppError:
        raise
    except (ValidationError, ValueError) as exc:
        logger.warning("Claude returned JSON that failed validation: %s", exc)
        raise AppError("Claude's plan didn't pass our checks. Please try again.", status_code=502) from exc
    except Exception as exc:  # noqa: BLE001 - mapped to friendly errors
        raise _friendly_error(exc) from exc

    _check_stop(message)
    logger.info(
        "Claude %s request %s: %s in / %s out tokens",
        output_model.__name__,
        getattr(message, "_request_id", "?"),
        getattr(message.usage, "input_tokens", "?"),
        getattr(message.usage, "output_tokens", "?"),
    )
    parsed = getattr(message, "parsed_output", None)
    if isinstance(parsed, output_model):
        return parsed
    try:
        return output_model.model_validate_json(_text_of(message))
    except ValidationError as exc:
        logger.warning("Claude returned JSON that failed validation: %s", exc)
        raise AppError("Claude's plan didn't pass our checks. Please try again.", status_code=502) from exc


def chat(system: str, messages: list[dict], max_tokens: int = 8000) -> str:
    """A normal conversational reply. `messages` alternate user/assistant and end with user."""
    settings = get_settings()
    kwargs = _base_kwargs(settings.claude_chat_effort, max_tokens)
    try:
        message = get_client().beta.messages.create(
            **kwargs,
            system=system,
            messages=messages,
            cache_control={"type": "ephemeral"},  # earlier turns are re-read cheaply
        )
    except Exception as exc:  # noqa: BLE001 - mapped to friendly errors
        raise _friendly_error(exc) from exc
    _check_stop(message)
    text = _text_of(message)
    if not text:
        raise AppError("Claude sent an empty reply. Please try again.", status_code=502)
    return text
