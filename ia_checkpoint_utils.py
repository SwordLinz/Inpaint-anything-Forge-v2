"""Sanity checks for SAM / PyTorch checkpoint files before torch.load.

Incomplete downloads often produce a truncated zip that fails with:
``PytorchStreamReader failed reading zip archive: failed finding central directory``.
We catch that early with a clear message and optional cleanup in callers.
"""

from __future__ import annotations

import os
import zipfile


def assert_readable_torch_checkpoint(path: str, *, min_size_bytes: int = 1_048_576) -> None:
    """Raise if ``path`` is missing, implausibly small, or a broken zip-backed checkpoint.

    Legacy pickle-only ``.pth`` files are not zip files; we only enforce ``min_size_bytes``
    for those so tiny truncated downloads still fail fast.
    """
    if not path or not os.path.isfile(path):
        raise FileNotFoundError(f"Checkpoint not found: {path}")

    size = os.path.getsize(path)
    if size < min_size_bytes:
        raise ValueError(
            f"Checkpoint file is too small ({size} bytes), likely an incomplete download:\n"
            f"  {path}\n"
            "Delete this file and use the extension's Download button again, or replace it with a full copy."
        )

    if zipfile.is_zipfile(path):
        try:
            with zipfile.ZipFile(path, "r") as zf:
                bad = zf.testzip()
                if bad is not None:
                    raise ValueError(
                        f"Checkpoint zip is corrupt (bad member {bad!r}):\n"
                        f"  {path}\n"
                        "Delete this file and download again."
                    )
        except zipfile.BadZipFile as e:
            raise ValueError(
                "Checkpoint archive is unreadable (incomplete or corrupt download).\n"
                f"  {path}\n"
                "Delete this file and use Download again."
            ) from e
