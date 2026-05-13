# analytics/routes.py
from flask import Blueprint, render_template, jsonify
from flask_login import login_required, current_user
from database.models import ActivityLog
from sqlalchemy import func

analytics_bp = Blueprint('analytics', __name__, template_folder='../templates')

@analytics_bp.route('/dashboard')
@login_required
def dashboard():
    """Renders the main analytics dashboard."""
    # Fetch recent activities for the current user
    recent_activities = ActivityLog.query.filter_by(user_id=current_user.id).order_by(ActivityLog.timestamp.desc()).limit(10).all()
    return render_template('dashboard.html', activities=recent_activities)

@analytics_bp.route('/api/analytics/usage')
@login_required
def usage_stats():
    """API endpoint to fetch usage stats for Chart.js"""
    # Count activities by module
    stats = ActivityLog.query.with_entities(ActivityLog.module_name, func.count(ActivityLog.id))\
        .filter_by(user_id=current_user.id)\
        .group_by(ActivityLog.module_name).all()
        
    labels = []
    data = []
    for module, count in stats:
        labels.append(module)
        data.append(count)
        
    return jsonify({
        "labels": labels,
        "data": data
    })
