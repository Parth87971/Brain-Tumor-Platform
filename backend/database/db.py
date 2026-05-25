from sqlalchemy import create_engine, Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, inspect, text
import os
import json
from datetime import datetime
from contextlib import contextmanager
from sqlalchemy.orm import declarative_base, sessionmaker

DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), 'app.db'))
DATABASE_URL = f'sqlite:///{DB_PATH}'
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()



class User(Base):
    __tablename__ = 'users'
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=True)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    is_active = Column(Boolean, default=True, nullable=False)

class Patient(Base):
    __tablename__ = 'patients'
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    age = Column(Integer, nullable=False)
    gender = Column(String, nullable=False)
    doctor_id = Column(Integer, ForeignKey('users.id'), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey('users.id'), nullable=True, index=True)  # Links patient login to medical record
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)



class Scan(Base):
    __tablename__ = 'scans'
    id = Column(Integer, primary_key=True, index=True)
    # Legacy uploader column kept for backward compatibility.
    user_id = Column(Integer, ForeignKey('users.id'), nullable=False, index=True)
    uploaded_by_doctor_id = Column(Integer, ForeignKey('users.id'), nullable=True, index=True)
    patient_id = Column(Integer, ForeignKey('patients.id'), nullable=False, index=True)
    image_path = Column(String, nullable=False)
    image_filename = Column(String, nullable=True)
    image_size = Column(Integer, nullable=True)
    tumor_detected = Column(Boolean, nullable=False)
    # Legacy confidence kept for existing frontend responses.
    confidence = Column(Float, nullable=False)
    detection_confidence = Column(Float, nullable=True)
    tumor_type = Column(String, nullable=True)
    classification_confidence = Column(Float, nullable=True)
    probabilities = Column(Text, nullable=True)
    segmentation_mask_path = Column(String, nullable=True)
    overlay_path = Column(String, nullable=True)
    tumor_volume = Column(Float, nullable=True)
    status = Column(String, default='completed', nullable=False)
    scan_date = Column(DateTime, default=datetime.utcnow, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)



def save_scan(
    user_id,
    patient_id,
    image_path,
    tumor_detected,
    confidence,
    tumor_type=None,
    classification_confidence=None,
    probabilities=None,
    segmentation_mask_path=None,
    overlay_path=None,
    tumor_volume=None,
):
    db = SessionLocal()
    try:
        image_filename = os.path.basename(image_path) if image_path else None
        image_size = os.path.getsize(image_path) if image_path and os.path.exists(image_path) else None
        scan = Scan(
            user_id=int(user_id),
            uploaded_by_doctor_id=int(user_id),
            patient_id=int(patient_id),
            image_path=image_path,
            image_filename=image_filename,
            image_size=image_size,
            tumor_detected=bool(tumor_detected),
            confidence=float(confidence),
            detection_confidence=float(confidence),
            tumor_type=tumor_type,
            classification_confidence=classification_confidence,
            probabilities=(json.dumps(probabilities) if isinstance(probabilities, dict) else probabilities),
            segmentation_mask_path=segmentation_mask_path,
            overlay_path=overlay_path,
            tumor_volume=tumor_volume,
            status='completed'
        )
        db.add(scan)
        db.commit()
        db.refresh(scan)
        return scan
    finally:
        db.close()



def get_user_role(user_id):
    db = SessionLocal()
    try:
        user = db.query(User).filter_by(id=int(user_id)).first()
        return user.role if user else None
    finally:
        db.close()


@contextmanager
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_user_scans(user_id, role=None):
    normalized_role = (role or '').strip().lower()
    if not normalized_role:
        db_role = get_user_role(user_id)
        normalized_role = (db_role or '').strip().lower()

    if normalized_role == 'doctor':
        return get_doctor_scans(user_id)

    db = SessionLocal()
    try:
        scans = (
            db.query(Scan)
            .join(Patient, Scan.patient_id == Patient.id)
            .filter(Patient.user_id == int(user_id))
            .order_by(Scan.created_at.desc())
            .all()
        )
        return scans
    finally:
        db.close()

def get_doctor_patients(doctor_id):
    db = SessionLocal()
    try:
        patients = db.query(Patient).filter_by(doctor_id=int(doctor_id)).all()
        return patients
    finally:
        db.close()

def create_patient(name, age, gender, doctor_id):
    db = SessionLocal()
    try:
        patient = Patient(name=name, age=int(age), gender=gender, doctor_id=int(doctor_id))
        db.add(patient)
        db.commit()
        db.refresh(patient)
        return patient
    finally:
        db.close()

def get_doctor_scans(doctor_id):
    db = SessionLocal()
    try:
        scans = (
            db.query(Scan)
            .join(Patient, Scan.patient_id == Patient.id)
            .filter(Patient.doctor_id == int(doctor_id))
            .order_by(Scan.created_at.desc())
            .all()
        )
        return scans
    finally:
        db.close()


def _add_column_if_missing(connection, table_name, column_name, column_sql):
    existing = {
        row[1]
        for row in connection.execute(text(f'PRAGMA table_info({table_name})')).fetchall()
    }
    if column_name not in existing:
        connection.execute(text(f'ALTER TABLE {table_name} ADD COLUMN {column_sql}'))


def _run_sqlite_migrations():
    if engine.url.get_backend_name() != 'sqlite':
        return

    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())
    if 'users' in table_names:
        with engine.begin() as connection:
            _add_column_if_missing(connection, 'users', 'created_at', 'created_at DATETIME')
            _add_column_if_missing(connection, 'users', 'updated_at', 'updated_at DATETIME')
            _add_column_if_missing(connection, 'users', 'is_active', 'is_active BOOLEAN DEFAULT 1')
            connection.execute(text("UPDATE users SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL"))
            connection.execute(text("UPDATE users SET is_active = 1 WHERE is_active IS NULL"))

    if 'patients' in table_names:
        with engine.begin() as connection:
            _add_column_if_missing(connection, 'patients', 'user_id', 'user_id INTEGER')
            _add_column_if_missing(connection, 'patients', 'created_at', 'created_at DATETIME')
            _add_column_if_missing(connection, 'patients', 'updated_at', 'updated_at DATETIME')
            connection.execute(text("UPDATE patients SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL"))

    if 'scans' not in table_names:
        return

    with engine.begin() as connection:
        _add_column_if_missing(connection, 'scans', 'user_id', 'user_id INTEGER')
        _add_column_if_missing(connection, 'scans', 'uploaded_by_doctor_id', 'uploaded_by_doctor_id INTEGER')
        _add_column_if_missing(connection, 'scans', 'image_filename', 'image_filename VARCHAR(255)')
        _add_column_if_missing(connection, 'scans', 'image_size', 'image_size INTEGER')
        _add_column_if_missing(connection, 'scans', 'detection_confidence', 'detection_confidence FLOAT')
        _add_column_if_missing(connection, 'scans', 'tumor_type', 'tumor_type VARCHAR(64)')
        _add_column_if_missing(connection, 'scans', 'classification_confidence', 'classification_confidence FLOAT')
        _add_column_if_missing(connection, 'scans', 'probabilities', 'probabilities TEXT')
        _add_column_if_missing(connection, 'scans', 'segmentation_mask_path', 'segmentation_mask_path VARCHAR(1024)')
        _add_column_if_missing(connection, 'scans', 'overlay_path', 'overlay_path VARCHAR(1024)')
        _add_column_if_missing(connection, 'scans', 'tumor_volume', 'tumor_volume FLOAT')
        _add_column_if_missing(connection, 'scans', 'status', "status VARCHAR(50) DEFAULT 'completed'")
        _add_column_if_missing(connection, 'scans', 'scan_date', 'scan_date DATETIME')
        _add_column_if_missing(connection, 'scans', 'updated_at', 'updated_at DATETIME')

        # Backfill values for upgraded schema fields.
        connection.execute(text(
            'UPDATE scans '
            'SET user_id = ('
            '  SELECT doctor_id FROM patients WHERE patients.id = scans.patient_id'
            ') '
            'WHERE user_id IS NULL'
        ))
        connection.execute(text(
            'UPDATE scans '
            'SET uploaded_by_doctor_id = user_id '
            'WHERE uploaded_by_doctor_id IS NULL'
        ))
        connection.execute(text(
            'UPDATE scans '
            'SET detection_confidence = confidence '
            'WHERE detection_confidence IS NULL'
        ))
        connection.execute(text("UPDATE scans SET status = 'completed' WHERE status IS NULL"))
        connection.execute(text("UPDATE scans SET scan_date = created_at WHERE scan_date IS NULL AND created_at IS NOT NULL"))
        connection.execute(text("UPDATE scans SET scan_date = CURRENT_TIMESTAMP WHERE scan_date IS NULL"))
        connection.execute(text("UPDATE scans SET updated_at = created_at WHERE updated_at IS NULL AND created_at IS NOT NULL"))
        connection.execute(text("UPDATE scans SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL"))

# Create tables
Base.metadata.create_all(bind=engine)
_run_sqlite_migrations()
