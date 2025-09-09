import json
import os
import base64
import logging
import tempfile
from pathlib import Path
import numpy as np
import librosa
import soundfile as sf
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash
from functools import wraps

# Logging setup
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler("server.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

app = Flask(__name__, static_folder="static", static_url_path="/static")
CORS(app, resources={r"/api/*": {"origins": ["http://localhost:8000", "http://127.0.0.1:8000"]}})

# Phrases management
PHRASES_PATH = str(Path(__file__).parent / "phrases.json")
DATASET_DIR = str(Path(__file__).parent / "dataset" / "audio")
METADATA_PATH = str(Path(__file__).parent / "dataset" / "metadata.json")
phrases = []
metadata = []
SPEED_LEVELS = {"slow": 0.8, "medium": 1.0, "fast": 1.2}
NOISE_LEVELS = {"zero": 0.0, "low": 0.01, "medium": 0.05}
PITCH_SHIFTS = {"normal": 0, "high": 2, "low": -2}

def load_phrases():
    global phrases
    try:
        if os.path.exists(PHRASES_PATH):
            with open(PHRASES_PATH, "r", encoding="utf-8") as f:
                phrases = json.load(f)
            logger.info(f"Loaded phrases: {phrases}")
        else:
            phrases = [
                "حساب",
                "موجودی",
                "کارت",
                "وام",
                "سپرده",
                "رمز",
                "تراکنش",
                "شبا",
                "ساتنا",
                "پایا",
                "چک",
                "سفته",
                "سود",
                "کارمزد",
                "واریز",
                "برداشت",
                "انتقال",
                "پرداخت",
                "قسط",
                "اقساط"
            ]
            save_phrases()
        logger.info(f"Loaded {len(phrases)} phrases")
    except Exception as e:
        logger.error(f"Error loading phrases: {e}")
        phrases = []

def save_phrases():
    try:
        with open(PHRASES_PATH, "w", encoding="utf-8") as f:
            json.dump(phrases, f, ensure_ascii=False, indent=4)
        logger.debug("Phrases saved")
    except Exception as e:
        logger.error(f"Error saving phrases: {e}")

def load_metadata():
    global metadata
    try:
        if os.path.exists(METADATA_PATH):
            with open(METADATA_PATH, "r", encoding="utf-8") as f:
                metadata = json.load(f)
            logger.info(f"Loaded metadata with {len(metadata)} entries")
        else:
            metadata = []
            save_metadata()
    except Exception as e:
        logger.error(f"Error loading metadata: {e}")
        metadata = []

def save_metadata():
    try:
        with open(METADATA_PATH, "w", encoding="utf-8") as f:
            json.dump(metadata, f, ensure_ascii=False, indent=4)
        logger.debug("Metadata saved")
    except Exception as e:
        logger.error(f"Error saving metadata: {e}")

def get_next_id():
    if not metadata:
        return "0001"
    try:
        last_id = max(int(entry["path"].split("/")[-1].split("_")[0]) for entry in metadata)
        return f"{last_id + 1:04d}"
    except:
        return "0001"

# Authentication
def check_auth(username, password):
    return username == "telecomsoft" and password == "telecomsoft"

def requires_auth(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        auth = request.authorization
        if not auth or not check_auth(auth.username, auth.password):
            logger.warning(f"Failed auth attempt: {auth.username if auth else 'No auth'}")
            return jsonify({"error": "Unauthorized - Invalid credentials"}), 401
        logger.info(f"Authenticated user: {auth.username}")
        return f(*args, **kwargs)
    return decorated

# Audio processing
def process_audio(audio_file, text):
    if text not in phrases:
        raise ValueError("Text must be one of the available phrases")
    if len(text) < 2 or len(text) > 200:
        raise ValueError("طول متن نامعتبر است!")

    tmp_path = None
    try:
        os.makedirs(DATASET_DIR, exist_ok=True)
        next_id = get_next_id()
        original_path = os.path.join(DATASET_DIR, f"{next_id}_original.wav")

        # ذخیره موقت webm
        with tempfile.NamedTemporaryFile(delete=False, suffix=".webm", dir=DATASET_DIR) as tmp:
            tmp.write(audio_file.read())
            tmp_path = tmp.name
        
        # لود و تبدیل به wav
        y, sr = librosa.load(tmp_path, sr=16000)
        if len(y) < 1000:
            raise ValueError("صدای ضبط‌شده خیلی کوتاه است!")
        
        # ذخیره original
        sf.write(original_path, y, sr)
        metadata.append({"path": original_path, "text": text})
        
        # تولید augmented files
        for speed_name, speed_rate in SPEED_LEVELS.items():
            y_speed = librosa.effects.time_stretch(y, rate=speed_rate)
            for noise_name, noise_level in NOISE_LEVELS.items():
                y_noise = y_speed.copy()
                if noise_level > 0:
                    noise = np.random.randn(len(y_noise)) * noise_level * np.max(np.abs(y_noise))
                    y_noise += noise
                
                for pitch_name, pitch_shift in PITCH_SHIFTS.items():
                    y_aug = librosa.effects.pitch_shift(y_noise, sr=sr, n_steps=pitch_shift)
                    aug_filename = f"{next_id}_{speed_name}_{noise_name}_{pitch_name}.wav"
                    aug_path = os.path.join(DATASET_DIR, aug_filename)
                    sf.write(aug_path, y_aug, sr)
                    metadata.append({
                        "path": aug_path,
                        "text": text,
                        "speed": speed_name,
                        "noise": noise_name,
                        "pitch": pitch_name
                    })
        
        # ذخیره metadata
        save_metadata()
        
        logger.info(f"Audio and metadata saved locally: {original_path}")
        return {"message": f"ویس ذخیره شد و {len(SPEED_LEVELS) * len(NOISE_LEVELS) * len(PITCH_SHIFTS)} نسخه تولید شد! ID: {next_id}"}
    
    except Exception as e:
        logger.error(f"Upload error: {str(e)}")
        raise
    
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)

# Routes
@app.route("/", methods=["GET"])
def root():
    logger.info("Serving root index.html")
    return send_from_directory(app.static_folder, "index.html")

@app.route("/admin", methods=["GET"])
@requires_auth
def admin():
    logger.info("Serving admin.html")
    return send_from_directory(app.static_folder, "admin.html")

@app.route("/api/phrases", methods=["GET"])
@requires_auth
def api_get_phrases():
    logger.info("Fetching phrases")
    return jsonify(phrases)

@app.route("/api/phrases", methods=["POST"])
@requires_auth
def api_add_phrase():
    try:
        data = request.form
        new_phrase = data.get("new_phrase")
        if not new_phrase or not new_phrase.strip():
            logger.error("Error adding phrase: Phrase cannot be empty")
            return jsonify({"error": "Phrase cannot be empty"}), 400
        phrases.append(new_phrase.strip())
        save_phrases()
        logger.info(f"Added phrase: {new_phrase}")
        return jsonify({"message": "Phrase added successfully", "phrases": phrases}), 200
    except Exception as e:
        logger.error(f"Error adding phrase: {str(e)}")
        return jsonify({"error": str(e)}), 400

@app.route("/api/phrases/<int:index>", methods=["PUT"])
@requires_auth
def api_update_phrase(index):
    try:
        data = request.form
        new_phrase = data.get("new_phrase")
        if index < 0 or index >= len(phrases):
            logger.error("Error updating phrase: Invalid index")
            return jsonify({"error": "Invalid index"}), 400
        if not new_phrase or not new_phrase.strip():
            logger.error("Error updating phrase: Phrase cannot be empty")
            return jsonify({"error": "Phrase cannot be empty"}), 400
        phrases[index] = new_phrase.strip()
        save_phrases()
        logger.info(f"Updated phrase at index {index}: {new_phrase}")
        return jsonify({"message": "Phrase updated successfully", "phrases": phrases}), 200
    except Exception as e:
        logger.error(f"Error updating phrase: {str(e)}")
        return jsonify({"error": str(e)}), 400

@app.route("/api/phrases/<int:index>", methods=["DELETE"])
@requires_auth
def api_delete_phrase(index):
    try:
        if index < 0 or index >= len(phrases):
            logger.error("Error deleting phrase: Invalid index")
            return jsonify({"error": "Invalid index"}), 404
        deleted = phrases.pop(index)
        save_phrases()
        logger.info(f"Deleted phrase at index {index}: {deleted}")
        return jsonify({"message": "Phrase deleted successfully", "phrases": phrases}), 200
    except Exception as e:
        logger.error(f"Error deleting phrase: {str(e)}")
        return jsonify({"error": str(e)}), 404

@app.route("/api/upload", methods=["POST"])
@requires_auth
def api_upload_audio():
    try:
        audio_file = request.files.get("audio")
        text = request.form.get("text")
        if not audio_file or not text:
            logger.error("Error uploading audio: Missing audio or text")
            return jsonify({"error": "Missing audio or text"}), 400
        result = process_audio(audio_file, text)
        logger.info(f"Audio uploaded successfully for text: {text}")
        return jsonify(result), 200
    except ValueError as e:
        logger.error(f"Error uploading audio: {str(e)}")
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        logger.error(f"Processing error: {str(e)}")
        return jsonify({"error": f"خطا در پردازش: {str(e)}"}), 500

# Load phrases and metadata on startup
load_phrases()
load_metadata()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=False)