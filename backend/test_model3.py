from services.model_service import model_3_segmentation, MODEL_3_PATH
import os

print(f"Model 3 path: {MODEL_3_PATH}")
print(f"File exists: {os.path.exists(MODEL_3_PATH)}")
print(f"Model 3 loaded: {model_3_segmentation is not None}")

if model_3_segmentation:
    print(f"Model input shape: {model_3_segmentation.input_shape}")
    print("✓ Model 3 is ready!")
else:
    print("✗ Model 3 failed to load!")
