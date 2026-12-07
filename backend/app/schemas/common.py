"""Shared schema base class and validation helpers."""

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from app.core.constants import MAX_LIST_ITEM_LENGTH, MAX_LIST_ITEMS


class CamelModel(BaseModel):
    """Python code uses snake_case; the JSON API uses camelCase (startDate, travelStyles)."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
        str_strip_whitespace=True,
    )


def clean_text_list(values: list[str], field_label: str) -> list[str]:
    """Trim items, drop blanks and case-insensitive duplicates, and enforce limits."""
    cleaned: list[str] = []
    seen: set[str] = set()
    for raw in values:
        item = " ".join(str(raw).split())
        if not item:
            continue
        if len(item) > MAX_LIST_ITEM_LENGTH:
            raise ValueError(f"Each {field_label} item must be at most {MAX_LIST_ITEM_LENGTH} characters.")
        key = item.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(item)
    if len(cleaned) > MAX_LIST_ITEMS:
        raise ValueError(f"Choose at most {MAX_LIST_ITEMS} {field_label} items.")
    return cleaned
