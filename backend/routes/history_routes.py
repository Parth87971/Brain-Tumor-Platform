
from flask import Blueprint, jsonify, request
from database.db import get_user_scans
import json

history_bp = Blueprint('history', __name__)


@history_bp.route('/api/history', methods=['GET'])
def get_history():
    user_id = request.args.get('user_id')
    role = request.args.get('role')
    if not user_id:
        return jsonify({'error': 'Missing user_id'}), 400

    normalized_role = (role or '').strip().lower()
    scans = get_user_scans(int(user_id), role=normalized_role or None)

    def _parse_probabilities(value):
        if not value:
            return None
        if isinstance(value, dict):
            return value
        try:
            return json.loads(value)
        except Exception:
            return None

    result = [
        {
            'id': scan.id,
            'image_path': scan.image_path,
            'image_filename': scan.image_filename,
            'tumor_detected': scan.tumor_detected,
            'confidence': scan.detection_confidence if scan.detection_confidence is not None else scan.confidence,
            'detection_confidence': scan.detection_confidence,
            'tumor_type': scan.tumor_type,
            'classification_confidence': scan.classification_confidence,
            'probabilities': _parse_probabilities(scan.probabilities),
            'segmentation_mask_path': scan.segmentation_mask_path,
            'overlay_path': scan.overlay_path,
            'tumor_volume': scan.tumor_volume,
            'status': scan.status,
            'timestamp': scan.scan_date.isoformat() if scan.scan_date else (scan.created_at.isoformat() if scan.created_at else None),
            'scan_date': scan.scan_date.isoformat() if scan.scan_date else None,
            'patient_id': scan.patient_id,
            'uploaded_by_doctor_id': scan.uploaded_by_doctor_id
        }
        for scan in scans
    ]
    return jsonify(result)
