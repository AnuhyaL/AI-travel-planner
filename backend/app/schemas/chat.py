"""Chat schemas."""

import uuid
from datetime import datetime

from pydantic import Field

from app.schemas.common import CamelModel

MAX_CHAT_MESSAGE_LENGTH = 2000


class ChatRequest(CamelModel):
    message: str = Field(min_length=1, max_length=MAX_CHAT_MESSAGE_LENGTH)


class ChatMessageOut(CamelModel):
    id: uuid.UUID
    role: str
    content: str
    created_at: datetime


class ChatReply(CamelModel):
    user_message: ChatMessageOut
    reply: ChatMessageOut
