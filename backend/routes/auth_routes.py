from flask import Blueprint, request, jsonify
from database.db import SessionLocal, User
from werkzeug.security import generate_password_hash, check_password_hash

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    role = data.get('role')
    if not email or not password or not role:
        return jsonify({'error': 'Missing fields'}), 400
    db = SessionLocal()
    if db.query(User).filter_by(email=email).first():
        db.close()
        return jsonify({'error': 'Email already registered'}), 400
    user = User(name=name, email=email, password_hash=generate_password_hash(password), role=role)
    db.add(user)
    db.commit()
    # return created user info
    db.refresh(user)
    response = {'id': user.id, 'name': user.name or user.email, 'email': user.email, 'role': user.role}
    db.close()
    return jsonify(response), 201

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')
    db = SessionLocal()
    user = db.query(User).filter_by(email=email).first()
    if not user or not check_password_hash(user.password_hash, password):
        db.close()
        return jsonify({'error': 'Invalid credentials'}), 401
    response = {'id': user.id, 'name': user.name or user.email, 'email': user.email, 'role': user.role}
    db.close()
    return jsonify(response), 200
