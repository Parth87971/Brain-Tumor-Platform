import os

try:
    import cv2
except Exception:
    cv2 = None

try:
    import numpy as np
    import tensorflow as tf
    from tensorflow.keras.models import load_model
    from tensorflow.keras.preprocessing import image

    USE_TF = True
except Exception:
    # TensorFlow not available in this environment (development). Fall back gracefully.
    USE_TF = False


MODELS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "models"))
TRAINED_MODELS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "Final_Trained_Models"))
MODEL_1_PATH = os.path.join(TRAINED_MODELS_DIR, "model1_binary_detection.keras")
MODEL_2_PATH = os.path.join(TRAINED_MODELS_DIR, "model2_classification.h5")
MODEL_3_PATH = os.path.join(TRAINED_MODELS_DIR, "model3_segmentation.h5")

UPLOADS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "uploads"))
MASKS_DIR = os.path.join(UPLOADS_DIR, "masks")
OVERLAYS_DIR = os.path.join(UPLOADS_DIR, "overlays")
BRAIN_MASKS_DIR = os.path.join(MASKS_DIR, "brain_focus")
os.makedirs(MASKS_DIR, exist_ok=True)
os.makedirs(OVERLAYS_DIR, exist_ok=True)
os.makedirs(BRAIN_MASKS_DIR, exist_ok=True)

CLASS_NAMES = ["glioma", "meningioma", "pituitary"]


def _largest_component_mask(binary_img):
    """Return largest connected component mask from a binary image."""
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(binary_img, connectivity=8)
    if num_labels <= 1:
        return np.zeros_like(binary_img, dtype="uint8")

    largest_label = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    mask = (labels == largest_label).astype("uint8") * 255
    return mask


def _fill_holes(mask):
    """Fill internal holes in a binary foreground mask."""
    h, w = mask.shape[:2]
    flood = mask.copy()
    flood_mask = np.zeros((h + 2, w + 2), dtype="uint8")
    cv2.floodFill(flood, flood_mask, (0, 0), 255)
    flood_inv = cv2.bitwise_not(flood)
    return cv2.bitwise_or(mask, flood_inv)


def _estimate_brain_mask(gray_img):
    """Estimate intracranial brain region and suppress skull/background."""
    if cv2 is None:
        return None

    blur = cv2.GaussianBlur(gray_img, (5, 5), 0)

    _, th_bin = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    _, th_inv = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)

    candidates = []
    for candidate in (th_bin, th_inv):
        core = _largest_component_mask(candidate)
        if core is None:
            continue

        kernel_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
        kernel_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))

        core = cv2.morphologyEx(core, cv2.MORPH_CLOSE, kernel_close, iterations=1)
        core = _fill_holes(core)
        core = cv2.morphologyEx(core, cv2.MORPH_OPEN, kernel_open, iterations=1)

        area_ratio = float((core > 0).sum()) / float(core.size)
        score = area_ratio if 0.05 <= area_ratio <= 0.95 else 0.0
        candidates.append((score, area_ratio, core))

    if not candidates:
        return None

    # Prefer plausible brain coverage, otherwise keep the largest region fallback.
    candidates.sort(key=lambda x: (x[0], x[1]), reverse=True)
    best = candidates[0][2]
    return best.astype("uint8")


def _load_brain_focused_image(image_path, target_size, channels=3):
    """Load image and apply brain-only masking to reduce skull-driven artifacts."""
    if cv2 is None:
        raise RuntimeError("OpenCV is required for brain-focused preprocessing")

    raw = cv2.imread(image_path, cv2.IMREAD_COLOR)
    if raw is None:
        raise ValueError(f"Could not read image: {image_path}")

    resized = cv2.resize(raw, (target_size[1], target_size[0]))
    gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY)

    brain_mask = _estimate_brain_mask(gray)
    if brain_mask is None or (brain_mask > 0).sum() == 0:
        brain_mask = np.full_like(gray, 255, dtype="uint8")

    focused_gray = cv2.bitwise_and(gray, gray, mask=brain_mask)

    if channels == 1:
        focused = np.expand_dims(focused_gray, axis=-1)
    elif channels == 3:
        focused_bgr = cv2.bitwise_and(resized, resized, mask=brain_mask)
        focused = cv2.cvtColor(focused_bgr, cv2.COLOR_BGR2RGB)
    else:
        base = np.expand_dims(focused_gray, axis=-1)
        focused = np.repeat(base, channels, axis=-1)

    return focused, brain_mask


def get_brain_focus_mask_path(image_path):
    """Build deterministic output path for persisted brain-focus masks."""
    base_name, _ = os.path.splitext(os.path.basename(image_path))
    return os.path.join(BRAIN_MASKS_DIR, f"{base_name}_brain_focus_mask.png")


def generate_brain_focus_mask_asset(image_path):
    """Create and persist a brain-focus mask for debug visualization."""
    if cv2 is None:
        return {
            "enabled": False,
            "brain_focus_mask_path": None,
            "coverage": None,
            "error": "OpenCV is not installed",
        }

    try:
        original = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
        if original is None:
            raise ValueError(f"Could not read image: {image_path}")

        brain_mask = _estimate_brain_mask(original)
        if brain_mask is None or (brain_mask > 0).sum() == 0:
            brain_mask = np.full_like(original, 255, dtype="uint8")

        out_path = get_brain_focus_mask_path(image_path)
        cv2.imwrite(out_path, brain_mask)

        coverage = float((brain_mask > 0).sum()) / float(brain_mask.size)
        return {
            "enabled": True,
            "brain_focus_mask_path": out_path,
            "coverage": coverage,
            "error": None,
        }
    except Exception as exc:
        return {
            "enabled": True,
            "brain_focus_mask_path": None,
            "coverage": None,
            "error": str(exc),
        }


def _custom_objects_for_segmentation():
    """Allow loading models that were saved with custom metrics/losses."""

    if not USE_TF:
        return {}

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


def _custom_objects_for_classification():
    """Allow loading classification models saved with newer Keras metadata."""
    if not USE_TF:
        return {}

    class _DenseCompat(tf.keras.layers.Dense):
        def __init__(self, *args, **kwargs):
            kwargs.pop("quantization_config", None)
            super().__init__(*args, **kwargs)

    return {
        "Dense": _DenseCompat,
    }


def _load_optional_model(path, custom_objects=None):
    if not USE_TF:
        return None
    if not os.path.exists(path):
        print(f"[MODEL] Missing file: {path}")
        return None
    try:
        model = load_model(path, custom_objects=custom_objects, compile=False)
        print(f"[MODEL] Loaded: {os.path.basename(path)}")
        return model
    except Exception as exc:
        print(f"[MODEL] Failed loading {path}: {exc}")
        return None


model_1_detector = _load_optional_model(MODEL_1_PATH)
model_2_classifier = _load_optional_model(
    MODEL_2_PATH,
    custom_objects=_custom_objects_for_classification(),
)
model_3_segmentation = _load_optional_model(
    MODEL_3_PATH,
    custom_objects=_custom_objects_for_segmentation(),
)


def _safe_image_size(model, default_hw):
    """Infer model input size from Keras model shape when available."""
    if model is None:
        return default_hw
    try:
        shape = model.input_shape
        if isinstance(shape, list):
            shape = shape[0]
        h = int(shape[1]) if len(shape) > 2 and shape[1] else default_hw[0]
        w = int(shape[2]) if len(shape) > 2 and shape[2] else default_hw[1]
        return (h, w)
    except Exception:
        return default_hw


def _safe_input_channels(model, default_c=1):
    """Infer model input channels from Keras input shape when available."""
    if model is None:
        return default_c
    try:
        shape = model.input_shape
        if isinstance(shape, list):
            shape = shape[0]
        if len(shape) >= 4 and shape[3] is not None:
            return int(shape[3])
    except Exception:
        pass
    return default_c


def _load_normalized_grayscale_image(img_path, target_size):
    """Load an MRI scan as grayscale float32 data scaled to [0, 1]."""
    img = image.load_img(img_path, target_size=target_size, color_mode="grayscale")
    arr = image.img_to_array(img).astype("float32")
    arr /= 255.0
    return arr


def _stack_grayscale_to_rgb(arr):
    """Convert a single-channel grayscale image into a 3-channel RGB-style tensor."""
    return np.repeat(arr, 3, axis=-1)


def remove_skull_and_focus(gray_image):
    """
    Advanced OpenCV Skull-Stripping Algorithm.
    Expects a 2D grayscale numpy array.
    """
    # 1. Ensure image is in uint8 format [0, 255] for OpenCV operations
    is_float = False
    if gray_image.dtype != np.uint8:
        if gray_image.max() <= 1.0:
            is_float = True
            gray_uint8 = (gray_image * 255.0).astype(np.uint8)
        else:
            gray_uint8 = gray_image.astype(np.uint8)
    else:
        gray_uint8 = gray_image.copy()

    # 2. Apply a median blur to smooth out noise without destroying edges
    blurred = cv2.medianBlur(gray_uint8, 5)

    # 3. Use Otsu's thresholding to create a binary map of all bright tissue
    _, binary_mask = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

    # 4. Morphological Opening: This is the magic step. It "erodes" thin connections 
    # (like the tissue connecting the brain to the skull) and then dilates back.
    kernel = np.ones((5, 5), np.uint8)
    opened = cv2.morphologyEx(binary_mask, cv2.MORPH_OPEN, kernel, iterations=2)

    # 5. Find all remaining isolated blobs (contours)
    contours, _ = cv2.findContours(opened, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    if not contours:
        # Failsafe: if the image is too dark or empty, return original
        return gray_image

    # 6. The brain is statistically always the largest continuous contour in an MRI
    largest_contour = max(contours, key=cv2.contourArea)

    # 7. Create a pure black canvas and draw ONLY the filled brain contour in white
    brain_mask = np.zeros_like(gray_uint8)
    cv2.drawContours(brain_mask, [largest_contour], -1, (255), thickness=cv2.FILLED)

    # 8. Morphological Closing: Fills in any small dark gaps inside the brain mass
    brain_mask = cv2.morphologyEx(brain_mask, cv2.MORPH_CLOSE, kernel, iterations=2)

    # 9. Apply the mask to the original image (skull and background become pitch black)
    brain_only = cv2.bitwise_and(gray_uint8, gray_uint8, mask=brain_mask)

    # 10. (Optional Focus) Find the bounding box of the brain to crop out dead space
    # x, y, w, h = cv2.boundingRect(brain_mask)
    # brain_only = brain_only[y:y+h, x:x+w] 
    # ^ Uncomment the 2 lines above ONLY if you want to tightly crop the image. 
    # Usually, keeping the original dimensions is safer for the U-Net.

    # 11. Convert back to float [0, 1] if that's what was passed in
    if is_float:
        return (brain_only / 255.0).astype(np.float32)

    return brain_only


def normalize_channel(channel):
    channel = channel.astype(np.float32)
    if np.max(channel) == 0:
        return channel
    non_zero = channel[channel > 0]
    if len(non_zero) == 0:
        return channel
    p1, p99 = np.percentile(non_zero, 1), np.percentile(non_zero, 99)
    channel = np.clip(channel, p1, p99)
    mean = np.mean(channel[channel > 0])
    std = np.std(channel[channel > 0])
    if std > 0:
        channel = (channel - mean) / std
    mn, mx = np.min(channel), np.max(channel)
    return (channel - mn) / (mx - mn + 1e-8)

def _preprocess_detection(img_path):
    input_size = (300, 300)
    arr = _load_normalized_grayscale_image(img_path, input_size)
    arr = np.squeeze(arr, axis=-1)
    
    # 1. Skull strip
    arr = remove_skull_and_focus(arr)
    
    # 2. Strict normalization matching the brats_pure training pipeline
    arr = normalize_channel(arr)
    
    if arr.ndim == 2:
        arr = np.expand_dims(arr, axis=-1)
    arr = _stack_grayscale_to_rgb(arr)
    arr = np.expand_dims(arr, axis=0)
    return arr


def _preprocess_classification(img_path):
    input_size = (224, 224)
    arr = _load_normalized_grayscale_image(img_path, input_size)
    arr = arr * 255.0
    arr = _stack_grayscale_to_rgb(arr)
    arr = np.expand_dims(arr, axis=0)
    return arr


def _preprocess_segmentation(img_path):
    if cv2 is None:
        raise RuntimeError("OpenCV is required for segmentation preprocessing")

    input_size = (240, 240)
    base_gray = _load_normalized_grayscale_image(img_path, input_size)
    base_gray = np.squeeze(base_gray, axis=-1)
    focused_brain = remove_skull_and_focus(base_gray)
    if focused_brain.ndim == 2:
        focused_brain = np.expand_dims(focused_brain, axis=-1)
    img = _stack_grayscale_to_rgb(focused_brain)
    img = np.expand_dims(img, axis=0)
    return img, input_size, None


def _postprocess_tumor_mask(mask_prob, brain_mask=None):
    """Reduce false positives by filtering connected regions and denoising."""
    prob = np.asarray(mask_prob, dtype="float32")
    # Some checkpoints output lower logits; use limited fallback thresholds.
    raw = None
    min_pixels = max(10, int(prob.size * 0.0003))
    max_prob = float(prob.max()) if prob.size else 0.0
    thresholds = [0.5, 0.45, 0.4, 0.35] if max_prob >= 0.35 else [0.3, 0.25]
    for thr in thresholds:
        candidate = (prob >= thr).astype("uint8")
        if int(candidate.sum()) >= min_pixels:
            raw = candidate
            break

    if raw is None:
        raw = np.zeros_like(prob, dtype="uint8")

    if brain_mask is not None:
        clipped = raw * (brain_mask > 0).astype("uint8")
        # If clipping removes all positives, keep the model prediction unmasked.
        raw = clipped if int(clipped.sum()) > 0 else raw

    # Light cleanup only (opening was too aggressive for this model's fine masks).
    kernel = np.ones((3, 3), np.uint8)
    cleaned = cv2.morphologyEx(raw, cv2.MORPH_CLOSE, kernel, iterations=1)

    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(cleaned, connectivity=8)
    if num_labels <= 1:
        return (cleaned * 255).astype("uint8")

    # Keep only plausible components by area and confidence.
    reference_area = float((brain_mask > 0).sum()) if brain_mask is not None else float(prob.size)
    max_component_ratio = 0.35
    candidate_components = []
    for label_id in range(1, num_labels):
        area = float(stats[label_id, cv2.CC_STAT_AREA])
        if area < 10:
            continue
        area_ratio = area / max(reference_area, 1.0)
        if area_ratio > max_component_ratio:
            continue

        region = labels == label_id
        region_probs = prob[region]
        mean_prob = float(region_probs.mean()) if region_probs.size else 0.0
        peak_prob = float(region_probs.max()) if region_probs.size else 0.0

        if mean_prob < 0.32 and peak_prob < 0.55:
            continue

        score = (0.7 * mean_prob) + (0.3 * peak_prob)
        candidate_components.append((score, label_id))

    if not candidate_components:
        return np.zeros_like(cleaned, dtype="uint8")

    candidate_components.sort(reverse=True)
    kept_labels = [label for _, label in candidate_components[:2]]

    final_mask = np.isin(labels, kept_labels).astype("uint8")
    final_mask = cv2.morphologyEx(final_mask, cv2.MORPH_CLOSE, kernel, iterations=1)
    return (final_mask * 255).astype("uint8")


def detect_tumor(image_path):
    """Model 1: binary detection using single-node sigmoid output."""
    if model_1_detector is None:
        return {
            "tumor_detected": False,
            "confidence": 0.0,
            "error": "Model 1 is not loaded",
        }

    x = _preprocess_detection(image_path)
    preds = np.asarray(model_1_detector.predict(x, verbose=0), dtype="float32")
    if preds.size == 0:
        return {
            "tumor_detected": False,
            "confidence": 0.0,
            "error": "Empty detection output",
        }

    # Expected shape for this model is (1, 1): single sigmoid probability.
    tumor_prob = float(preds.reshape(-1)[0])

    tumor_detected = tumor_prob >= 0.5
    confidence = tumor_prob if tumor_detected else (1.0 - tumor_prob)
    return {"tumor_detected": bool(tumor_detected), "confidence": float(confidence)}


def classify_tumor(image_path):
    """Model 2: multi-class tumor type classification."""
    if model_2_classifier is None:
        return {
            "tumor_type": "unknown",
            "confidence": 0.0,
            "probabilities": {},
            "error": "Model 2 is not loaded",
        }

    x = _preprocess_classification(image_path)
    preds = model_2_classifier.predict(x, verbose=0)[0]
    class_count = min(len(preds), len(CLASS_NAMES))
    if class_count == 0:
        return {
            "tumor_type": "unknown",
            "confidence": 0.0,
            "probabilities": {},
            "error": "Empty classification output",
        }

    class_idx = int(np.argmax(preds[:class_count]))
    tumor_type = CLASS_NAMES[class_idx]
    probabilities = {
        CLASS_NAMES[i]: float(preds[i])
        for i in range(class_count)
    }
    return {
        "tumor_type": tumor_type,
        "confidence": float(preds[class_idx]),
        "probabilities": probabilities,
    }


def segment_tumor(image_path):
    """Model 3: segmentation mask + overlay generation."""
    if model_3_segmentation is None:
        return {
            "segmentation_mask_path": None,
            "overlay_path": None,
            "tumor_volume": 0.0,
            "warning": "Segmentation model not available - install TensorFlow: pip install tensorflow",
        }

    if cv2 is None:
        return {
            "segmentation_mask_path": None,
            "overlay_path": None,
            "tumor_volume": 0.0,
            "error": "OpenCV is not installed",
        }

    try:
        x, input_size, brain_mask = _preprocess_segmentation(image_path)
        pred = model_3_segmentation.predict(x, verbose=0)[0]
        if pred.ndim == 3:
            mask_prob = pred[:, :, 0]
        elif pred.ndim == 2:
            mask_prob = pred
        else:
            raise ValueError(f"Unexpected segmentation output shape: {pred.shape}")

        binary_mask = _postprocess_tumor_mask(mask_prob, brain_mask=brain_mask)
        tumor_volume = float((binary_mask > 0).sum())

        base_name, ext = os.path.splitext(os.path.basename(image_path))
        if not ext:
            ext = ".png"
        mask_path = os.path.join(MASKS_DIR, f"{base_name}_mask{ext}")
        overlay_path = os.path.join(OVERLAYS_DIR, f"{base_name}_overlay{ext}")

        cv2.imwrite(mask_path, binary_mask)

        original = cv2.imread(image_path)
        if original is None:
            raise ValueError(f"Could not read image for overlay: {image_path}")
        original = cv2.resize(original, (input_size[1], input_size[0]))
        # Create a green overlay that only highlights the mask area
        # Start with a black canvas and paint the green channel with the mask
        green_layer = np.zeros_like(original)
        # binary_mask is uint8 with 0/255 — use it directly for the green channel
        green_layer[:, :, 1] = binary_mask
        overlay = cv2.addWeighted(original, 0.75, green_layer, 0.25, 0)
        cv2.imwrite(overlay_path, overlay)

        return {
            "segmentation_mask_path": mask_path,
            "overlay_path": overlay_path,
            "tumor_volume": tumor_volume,
        }
    except Exception as e:
        print(f"[SEGMENTATION] Error: {e}")
        return {
            "segmentation_mask_path": None,
            "overlay_path": None,
            "tumor_volume": 0.0,
            "error": str(e),
        }


def analyze_brain_scan(image_path, debug_brain_focus=False):
    """Complete 3-model pipeline with conditional step execution."""
    result = {
        "image_path": image_path,
        "detection": None,
        "classification": None,
        "segmentation": None,
        "brain_focus": None,
        "error": None,
    }

    try:
        if debug_brain_focus:
            result["brain_focus"] = generate_brain_focus_mask_asset(image_path)

        detection = detect_tumor(image_path)
        result["detection"] = detection

        if detection.get("error"):
            result["error"] = detection.get("error")
            return result

        if not detection.get("tumor_detected", False):
            return result

        classification = classify_tumor(image_path)
        result["classification"] = classification

        segmentation = segment_tumor(image_path)
        result["segmentation"] = segmentation

        return result
    except Exception as exc:
        result["error"] = str(exc)
        return result
