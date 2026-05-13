# database/models.py
from datetime import datetime
from flask_login import UserMixin
from . import db, login_manager

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

class User(db.Model, UserMixin):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(20), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(60), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationship to ActivityLog
    activities = db.relationship('ActivityLog', backref='user', lazy=True)

    def __repr__(self):
        return f"User('{self.username}', '{self.email}')"

class ActivityLog(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    module_name = db.Column(db.String(50), nullable=False)  # e.g., 'Sentiment', 'OCR', 'Vision'
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    input_summary = db.Column(db.String(200), nullable=True) # e.g., Truncated input text or filename
    result_summary = db.Column(db.String(200), nullable=True) # e.g., "Positive (95%)", "12 objects found"
    
    def __repr__(self):
        return f"ActivityLog('{self.module_name}', '{self.timestamp}')"
