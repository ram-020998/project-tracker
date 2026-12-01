"""56-09 round-2 live acceptance: the candidate (genesis 19d9ee5f) on the COPY of the Genesis home, on its own port.
The library source is a LocalSource over the genesis-workflows checkout at b4990ba, so skill install/available and
the D44 restore run fully offline and deterministically against that exact tree (never GitLab, never the fleet)."""
import os

os.environ["GENESIS_STATE_DIR"] = "/tmp/gr-5609-r2/state"
os.environ["GENESIS_ARTIFACTS_DIR"] = "/tmp/gr-5609-r2/runs"
os.environ["GENESIS_API_BASE"] = "http://127.0.0.1:8762"
for k in ("GENESIS_COLLAB_ENABLED", "GENESIS_COLLAB_PROVIDER", "GENESIS_COLLAB_HUB_APP_UUID",
          "GENESIS_COLLAB_HUB_URL"):
    os.environ.pop(k, None)

import uvicorn  # noqa: E402
from genesis.api import create_app  # noqa: E402
from genesis.dist.local import LocalSource  # noqa: E402

WORKFLOWS = "/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis-workflows"


def _factory(settings, config):
    return LocalSource(WORKFLOWS)


app = create_app(source_factory=_factory)
uvicorn.run(app, host="127.0.0.1", port=8762, log_level="warning")
