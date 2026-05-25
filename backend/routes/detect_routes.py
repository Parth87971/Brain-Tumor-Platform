import os
from datetime import datetime
from flask import Blueprint, request, jsonify, send_file
from werkzeug.utils import secure_filename
from services.model_service import (
    USE_TF,
    analyze_brain_scan,
    get_brain_focus_mask_path,
    model_1_detector,
    model_2_classifier,
    model_3_segmentation,
)
from database.db import save_scan, get_db, Scan

UPLOAD_FOLDER = os.path.abspath(os.path.join(os.path.dirname(__file__), '../uploads'))
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

detect_bp = Blueprint('detect', __name__)


def _safe_upload_file_path(path):
    """Return an absolute path inside upload folder, or None if invalid/missing."""
    if not path:
        return None
    
    # Normalize the path
    abs_path = os.path.abspath(path)
    
    # Verify file exists
    if not os.path.exists(abs_path):
        # Try as relative from current directory
        abs_path = os.path.abspath(os.path.join(os.getcwd(), path))
        if not os.path.exists(abs_path):
            return None
    
    # Normalize both paths for comparison (lowercase on Windows, resolve symlinks)
    abs_path_normalized = os.path.normpath(os.path.abspath(abs_path)).lower()
    upload_folder_normalized = os.path.normpath(UPLOAD_FOLDER).lower()
    
    # Verify file is inside uploads folder
    if not abs_path_normalized.startswith(upload_folder_normalized):
        return None
    
    return abs_path


def _to_bool(value):
    if value is None:
        return False
    return str(value).strip().lower() in {'1', 'true', 'yes', 'on'}



@detect_bp.route('/api/detect', methods=['GET', 'POST'])
def detect():
    if request.method == 'GET':
        return jsonify({
            'message': "Use POST with form-data key 'file' to get prediction"
        })
    # POST behavior unchanged
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    filename = secure_filename(file.filename)
    timestamp = datetime.utcnow().strftime('%Y%m%d_%H%M%S_%f')
    save_name = f"{timestamp}_{filename}"
    save_path = os.path.join(UPLOAD_FOLDER, save_name)
    file.save(save_path)
    debug_brain_focus = _to_bool(request.form.get('debug_brain_focus')) or _to_bool(request.form.get('include_brain_mask'))
    analysis = analyze_brain_scan(save_path, debug_brain_focus=debug_brain_focus)
    if analysis.get('error'):
        return jsonify({
            'error': analysis['error'],
            'model_status': {
                'tensorflow_available': bool(USE_TF),
                'model_1_detection': model_1_detector is not None,
                'model_2_classification': model_2_classifier is not None,
                'model_3_segmentation': model_3_segmentation is not None,
            },
        }), 503

    detection = analysis.get('detection') or {}
    classification = analysis.get('classification') or {}
    segmentation = analysis.get('segmentation') or {}
    brain_focus = analysis.get('brain_focus') or {}

    result = {
        'tumor_detected': bool(detection.get('tumor_detected', False)),
        'confidence': float(detection.get('confidence', 0.0)),
        'detection_error': detection.get('error'),
        'classification': classification if classification else None,
        'segmentation': {
            'mask_path': segmentation.get('segmentation_mask_path'),
            'overlay_path': segmentation.get('overlay_path'),
            'tumor_volume': segmentation.get('tumor_volume'),
            'warning': segmentation.get('warning'),
            'error': segmentation.get('error'),
        } if segmentation else None,
        'brain_focus': {
            'enabled': bool(brain_focus.get('enabled', False)),
            'mask_path': brain_focus.get('brain_focus_mask_path'),
            'coverage': brain_focus.get('coverage'),
            'error': brain_focus.get('error'),
        } if debug_brain_focus else None,
        'model_status': {
            'tensorflow_available': bool(USE_TF),
            'model_1_detection': model_1_detector is not None,
            'model_2_classification': model_2_classifier is not None,
            'model_3_segmentation': model_3_segmentation is not None,
        },
    }
    # Accept doctor_id (new schema) and user_id (legacy clients).
    user_id = request.form.get('doctor_id') or request.form.get('user_id')
    patient_id = request.form.get('patient_id')
    if not user_id or not patient_id:
        return jsonify({'error': 'Missing doctor_id/user_id or patient_id'}), 400
    try:
        user_id_int = int(user_id)
        patient_id_int = int(patient_id)
    except ValueError:
        return jsonify({'error': 'user_id and patient_id must be integers'}), 400

    scan = save_scan(
        user_id=user_id_int,
        patient_id=patient_id_int,
        image_path=save_path,
        tumor_detected=result.get('tumor_detected'),
        confidence=result.get('confidence'),
        tumor_type=(classification.get('tumor_type') if classification else None),
        classification_confidence=(classification.get('confidence') if classification else None),
        probabilities=(classification.get('probabilities') if classification else None),
        segmentation_mask_path=(segmentation.get('segmentation_mask_path') if segmentation else None),
        overlay_path=(segmentation.get('overlay_path') if segmentation else None),
        tumor_volume=(segmentation.get('tumor_volume') if segmentation else None),
    )
    result['scan_id'] = scan.id if scan else None

    if scan and result.get('segmentation'):
        result['segmentation']['mask_url'] = f"/api/scans/{scan.id}/asset/mask"
        result['segmentation']['overlay_url'] = f"/api/scans/{scan.id}/asset/overlay"

    if scan and result.get('brain_focus') and result['brain_focus'].get('mask_path'):
        result['brain_focus']['mask_url'] = f"/api/scans/{scan.id}/asset/brain"

    return jsonify(result)


@detect_bp.route('/api/model-health', methods=['GET'])
def model_health():
    return jsonify({
        'status': 'ok',
        'models': {
            'model_1_detection': model_1_detector is not None,
            'model_2_classification': model_2_classifier is not None,
            'model_3_segmentation': model_3_segmentation is not None,
        }
    })


@detect_bp.route('/api/scans/<int:scan_id>/assets', methods=['GET'])
def scan_assets(scan_id):
    with get_db() as db:
        scan = db.query(Scan).filter(Scan.id == scan_id).first()

    if not scan:
        return jsonify({'error': 'Scan not found'}), 404

    return jsonify({
        'scan_id': scan.id,
        'mask_url': f"/api/scans/{scan.id}/asset/mask" if scan.segmentation_mask_path else None,
        'overlay_url': f"/api/scans/{scan.id}/asset/overlay" if scan.overlay_path else None,
        'brain_focus_url': f"/api/scans/{scan.id}/asset/brain" if os.path.exists(get_brain_focus_mask_path(scan.image_path)) else None,
        'tumor_volume': scan.tumor_volume,
    })


@detect_bp.route('/api/scans/<int:scan_id>/asset/<string:asset_type>', methods=['GET', 'OPTIONS'])
def scan_asset(scan_id, asset_type):
    if request.method == 'OPTIONS':
        response = jsonify({'status': 'ok'})
        response.headers['Access-Control-Allow-Origin'] = '*'
        response.headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS'
        response.headers['Access-Control-Allow-Headers'] = 'Content-Type'
        return response
    
    if asset_type not in {'mask', 'overlay', 'image', 'brain'}:
        return jsonify({'error': 'Invalid asset type'}), 400

    with get_db() as db:
        scan = db.query(Scan).filter(Scan.id == scan_id).first()

    if not scan:
        return jsonify({'error': 'Scan not found'}), 404

    if asset_type == 'mask':
        requested_path = scan.segmentation_mask_path
    elif asset_type == 'overlay':
        requested_path = scan.overlay_path
    elif asset_type == 'brain':
        requested_path = get_brain_focus_mask_path(scan.image_path)
    else:
        requested_path = scan.image_path

    safe_path = _safe_upload_file_path(requested_path)
    if not safe_path:
        print(f"[ASSET_DEBUG] NOT_FOUND - type:{asset_type} requested:{requested_path}")
        return jsonify({'error': f'Asset not found or inaccessible'}), 404

    print(f"[ASSET_DEBUG] SERVING - type:{asset_type} path:{safe_path}")
    try:
        response = send_file(safe_path, mimetype='image/png')
        response.headers['Access-Control-Allow-Origin'] = '*'
        return response
    except Exception as e:
        print(f"[ASSET_DEBUG] ERROR - {e}")
        return jsonify({'error': f'Failed to serve asset: {str(e)}'}), 500
