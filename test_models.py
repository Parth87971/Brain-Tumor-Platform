import os
import sys

# Add project root to import path
ROOT = os.path.dirname(os.path.abspath(__file__))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from backend.services.model_service import (  # noqa: E402
    model_1_detector,
    model_2_classifier,
    model_3_segmentation,
    analyze_brain_scan,
)


def test_models_loaded():
    print("\n" + "=" * 64)
    print("MODEL LOADING CHECK")
    print("=" * 64)

    statuses = {
        "Model 1 (Detection)": model_1_detector is not None,
        "Model 2 (Classification)": model_2_classifier is not None,
        "Model 3 (Segmentation)": model_3_segmentation is not None,
    }

    for label, loaded in statuses.items():
        print(f"{label}: {'LOADED' if loaded else 'FAILED'}")

    all_ok = all(statuses.values())
    print("=" * 64)
    print("ALL MODELS READY" if all_ok else "SOME MODELS FAILED TO LOAD")
    return all_ok


def test_image(image_path):
    if not os.path.exists(image_path):
        print(f"Image not found: {image_path}")
        return

    print("\n" + "=" * 64)
    print(f"PIPELINE TEST: {os.path.basename(image_path)}")
    print("=" * 64)

    result = analyze_brain_scan(image_path)

    if result.get("error"):
        print(f"Pipeline error: {result['error']}")
        return

    detection = result.get("detection") or {}
    print(f"Tumor detected: {detection.get('tumor_detected')}")
    print(f"Detection confidence: {detection.get('confidence', 0.0):.4f}")

    classification = result.get("classification") or {}
    if classification:
        print(f"Tumor type: {classification.get('tumor_type')}")
        print(f"Classification confidence: {classification.get('confidence', 0.0):.4f}")

    segmentation = result.get("segmentation") or {}
    if segmentation:
        print(f"Mask path: {segmentation.get('segmentation_mask_path')}")
        print(f"Overlay path: {segmentation.get('overlay_path')}")
        print(f"Tumor volume: {segmentation.get('tumor_volume', 0.0):.2f}")


def main():
    models_ok = test_models_loaded()

    if len(sys.argv) > 1:
        test_image(sys.argv[1])
    elif not models_ok:
        sys.exit(1)
    else:
        print("\nRun with a test image:")
        print("python test_models.py backend/uploads/your_image.jpg")


if __name__ == "__main__":
    main()
