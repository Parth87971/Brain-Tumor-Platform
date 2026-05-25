import os
import traceback

MODEL_3_PATH = os.path.join(os.path.dirname(__file__), 'models', 'final_model3_segmentation.h5')
print(f"Model 3 path: {MODEL_3_PATH}")
print(f"File exists: {os.path.exists(MODEL_3_PATH)}")

try:
    import tensorflow as tf
    print(f"TensorFlow version: {tf.__version__}")
    
    from tensorflow.keras.models import load_model
    
    def _custom_objects_for_segmentation():
        """Allow loading models that were saved with custom metrics/losses."""
        
        def _dice_coefficient(y_true, y_pred):
            smooth = 1e-6
            y_true_f = tf.keras.backend.flatten(y_true)
            y_pred_f = tf.keras.backend.flatten(y_pred)
            intersection = tf.keras.backend.sum(y_true_f * y_pred_f)
            return (2.0 * intersection + smooth) / (
                tf.keras.backend.sum(y_true_f) + tf.keras.backend.sum(y_pred_f) + smooth
            )

        def _iou_metric(y_true, y_pred):
            smooth = 1e-6
            y_true_f = tf.keras.backend.flatten(y_true)
            y_pred_f = tf.keras.backend.flatten(y_pred)
            intersection = tf.keras.backend.sum(y_true_f * y_pred_f)
            union = (
                tf.keras.backend.sum(y_true_f)
                + tf.keras.backend.sum(y_pred_f)
                - intersection
            )
            return (intersection + smooth) / (union + smooth)

        def _dice_loss(y_true, y_pred):
            return 1.0 - _dice_coefficient(y_true, y_pred)

        def _combined_loss(y_true, y_pred):
            bce = tf.keras.losses.binary_crossentropy(y_true, y_pred)
            return bce + _dice_loss(y_true, y_pred)

        return {
            "dice_coefficient": _dice_coefficient,
            "dice_coef": _dice_coefficient,
            "iou_metric": _iou_metric,
            "combined_loss": _combined_loss,
            "dice_loss": _dice_loss,
        }
    
    print("Loading Model 3 with custom objects...")
    model_3_segmentation = load_model(
        MODEL_3_PATH,
        custom_objects=_custom_objects_for_segmentation(),
    )
    print("✓ Model 3 loaded successfully!")
    print(f"Model input shape: {model_3_segmentation.input_shape}")
    
except Exception as e:
    print(f"✗ Error loading Model 3:")
    traceback.print_exc()
