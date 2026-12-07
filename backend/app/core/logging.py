"""Logging setup shared by the whole backend."""

import logging


def setup_logging(debug: bool) -> None:
    logging.basicConfig(
        level=logging.DEBUG if debug else logging.INFO,
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        datefmt="%H:%M:%S",
    )
    # Uvicorn's access log is noisy at DEBUG; keep it at INFO.
    logging.getLogger("uvicorn.access").setLevel(logging.INFO)
