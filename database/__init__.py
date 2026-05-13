# database/__init__.py
from flask_sqlalchemy import SQLAlchemy
from flask_bcrypt import Bcrypt
from flask_login import LoginManager

db = SQLAlchemy()
bcrypt = Bcrypt()
login_manager = LoginManager()

# Configure login manager
login_manager.login_view = "auth.login"
login_manager.login_message = "Please log in to access this enterprise module."
login_manager.login_message_category = "error"
