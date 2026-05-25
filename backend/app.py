from flask import Flask, jsonify
from flask_cors import CORS

from routes.auth_routes import auth_bp
from routes.health_routes import health_bp
from routes.detect_routes import detect_bp
from routes.history_routes import history_bp
from routes.patient_routes import patient_bp
from services.model_service import model_1_detector, model_2_classifier, model_3_segmentation

app = Flask(__name__)
CORS(app, origins=["http://localhost:5173", "http://localhost:5174"], supports_credentials=True)

# Check model loading status at startup
print("\n" + "="*70)
print("AI MODELS STATUS")
print("="*70)
print(f"Model 1 (Detection): {'[OK] LOADED' if model_1_detector else '[FAIL] FAILED'}")
print(f"Model 2 (Classification): {'[OK] LOADED' if model_2_classifier else '[FAIL] FAILED'}")
print(f"Model 3 (Segmentation): {'[OK] LOADED' if model_3_segmentation else '[FAIL] FAILED'}")

if not model_3_segmentation:
    print("\n[WARNING] Model 3 not loaded. To enable segmentation, install TensorFlow:")
    print("   pip install tensorflow")

print("="*70 + "\n")

# Register blueprints


app.register_blueprint(auth_bp, url_prefix='/auth')
app.register_blueprint(health_bp)
app.register_blueprint(detect_bp)
app.register_blueprint(history_bp)
app.register_blueprint(patient_bp)

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
