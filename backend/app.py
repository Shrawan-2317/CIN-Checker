from flask import Flask, jsonify
from flask_cors import CORS
from werkzeug.exceptions import HTTPException
import config
from routes.health_routes import health
from routes.validation_routes import validation

def create_app():
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = config.MAX_BODY
    CORS(app, resources={r"/api/*": {"origins": config.ORIGINS}})
    app.register_blueprint(health)
    app.register_blueprint(validation)

    @app.errorhandler(Exception)
    def on_error(error):
        if isinstance(error, HTTPException):
            return jsonify(error=error.description), error.code
        app.logger.exception("Unhandled error")
        return jsonify(error="Internal server error."), 500
    return app

app = create_app()
