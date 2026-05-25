
from flask import Blueprint, request, jsonify
from database.db import create_patient, get_doctor_patients

patient_bp = Blueprint('patient', __name__)

@patient_bp.route('/api/patients', methods=['POST'])
def create_patient_route():
    data = request.get_json()
    name = data.get('name')
    age = data.get('age')
    gender = data.get('gender')
    doctor_id = data.get('doctor_id')
    if not all([name, age, gender, doctor_id]):
        return jsonify({'error': 'Missing fields'}), 400
    patient = create_patient(name, age, gender, doctor_id)
    return jsonify({'id': patient.id, 'name': patient.name, 'age': patient.age, 'gender': patient.gender}), 201

@patient_bp.route('/api/patients', methods=['GET'])
def list_patients_route():
    doctor_id = request.args.get('doctor_id')
    if not doctor_id:
        return jsonify({'error': 'Missing doctor_id'}), 400
    patients = get_doctor_patients(doctor_id)
    result = [
        {'id': p.id, 'name': p.name, 'age': p.age, 'gender': p.gender}
        for p in patients
    ]
    return jsonify(result)
