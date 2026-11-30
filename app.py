"""
Polynomial Studio — Main Application

Run with: python app.py
Accessible at: http://127.0.0.1:5000
"""
import os
import sys
import shutil
import logging
import importlib.metadata
from datetime import datetime

# Clear PYTHONHOME/PYTHONPATH before anything else to prevent
# dvisvgm (LaTeX SVG converter) from crashing with 'Failed to import encodings'
os.environ.pop("PYTHONHOME", None)
os.environ.pop("PYTHONPATH", None)

from flask import Flask, render_template, jsonify

import config as cfg

# ── Logging Setup ──────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler(os.path.join(cfg.LOG_DIR, "app.log"), encoding="utf-8"),
    ],
)
logger = logging.getLogger("polynomial_studio")


def _detect_capabilities() -> dict:
    """Fast, non-blocking check for Manim and FFmpeg availability."""
    manim_available = False
    manim_version = None
    try:
        manim_version = importlib.metadata.version("manim")
        manim_available = True
    except importlib.metadata.PackageNotFoundError:
        venv_manim = os.path.join(cfg.BASE_DIR, ".venv", "Lib", "site-packages", "manim")
        if os.path.isdir(venv_manim):
            manim_available = True
            manim_version = "installed (.venv)"

    ffmpeg_available = shutil.which("ffmpeg") is not None
    return {
        "manim": manim_available,
        "manim_version": manim_version,
        "ffmpeg": ffmpeg_available,
    }


def create_app() -> Flask:
    """Create and configure the Flask application."""
    app = Flask(
        __name__,
        template_folder=os.path.join(cfg.BASE_DIR, "templates"),
        static_folder=os.path.join(cfg.BASE_DIR, "static"),
    )
    app.config["SECRET_KEY"] = cfg.SECRET_KEY
    app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024  # 10MB max

    # ── Register Blueprints ────────────────────────────────────
    from routes.graph import graph_bp
    from routes.render import render_bp

    app.register_blueprint(graph_bp)
    app.register_blueprint(render_bp)

    # ── Main Page ──────────────────────────────────────────────
    @app.route("/")
    def index():
        caps = _detect_capabilities()
        return render_template(
            "index.html",
            manim_available=caps["manim"],
            manim_version=caps["manim_version"],
            ffmpeg_available=caps["ffmpeg"],
        )

    # ── System Status ──────────────────────────────────────────
    @app.route("/api/status", methods=["GET"])
    def system_status():
        """Check system dependencies and return status."""
        caps = _detect_capabilities()
        return jsonify({
            "manim": caps["manim"],
            "manim_version": caps["manim_version"] or "unknown",
            "ffmpeg": caps["ffmpeg"],
            "python_version": sys.version,
        })

    # ── Error Handlers ─────────────────────────────────────────
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Not found"}), 404

    @app.errorhandler(500)
    def server_error(e):
        logger.error(f"Internal server error: {e}")
        return jsonify({"error": "Internal server error"}), 500

    @app.errorhandler(413)
    def too_large(e):
        return jsonify({"error": "Request too large"}), 413

    logger.info("=" * 50)
    logger.info("  Polynomial Studio started")
    logger.info(f"  http://127.0.0.1:5000")
    logger.info("=" * 50)

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(host="127.0.0.1", port=5000, debug=cfg.DEBUG, use_reloader=False, threaded=True)
