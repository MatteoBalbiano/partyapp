from pathlib import Path, PurePosixPath
from flask import Flask, abort, send_from_directory


PROJECT_ROOT = Path(__file__).resolve().parent.parent
STATIC_DIRECTORIES = {"assets", "data", "scripts", "styles"}

app = Flask(__name__, static_folder=None)


@app.route("/", methods=["GET", "HEAD"])
def index():
    return send_from_directory(PROJECT_ROOT, "index.html")


@app.route("/<path:filename>", methods=["GET", "HEAD"])
def serve_project_file(filename):
    parts = PurePosixPath(filename).parts
    if len(parts) < 2 or parts[0] not in STATIC_DIRECTORIES:
        abort(404)

    return send_from_directory(PROJECT_ROOT / parts[0], "/".join(parts[1:]))


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
