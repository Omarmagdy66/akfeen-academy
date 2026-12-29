import asyncio
import difflib
import hmac
import os
import re
import tempfile
import threading
from typing import Dict, List, Optional

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import JSONResponse

ASR_MODEL_ID = os.getenv("ASR_MODEL_ID", "tarteel-ai/whisper-base-ar-quran")
ENABLE_MUAALEM = os.getenv("ENABLE_MUAALEM", "false").lower() == "true"
MUAALEM_MODEL_ID = os.getenv("MUAALEM_MODEL_ID", "obadx/muaalem-model-v3_2")
AI_SERVICE_SECRET = os.getenv("AI_SERVICE_SECRET", "").strip()
ALLOW_UNAUTH = os.getenv("AI_ALLOW_UNAUTH", "0") == "1"
MAX_AUDIO_BYTES = 15 * 1024 * 1024
MAX_TEXT_CHARS = 5000
MAX_WORDS = 250
MAX_CONCURRENT_INFERENCE = max(1, int(os.getenv("MAX_CONCURRENT_INFERENCE", "2")))
ALLOWED_SUFFIXES = {".webm", ".ogg", ".mp3", ".m4a", ".wav", ".aac", ".flac"}
ALLOWED_STRICTNESS = {"easy", "normal", "strict"}

app = FastAPI(title="Akfeen Academy Open-Source Quran AI Service", version="1.0.0")

_model_lock = threading.Lock()
_inference_sem = asyncio.Semaphore(MAX_CONCURRENT_INFERENCE)
_asr_pipe = None
_muaalem_pipe = None


def has_valid_audio_magic(data: bytes) -> bool:
    if len(data) < 12:
        return False
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return True
    if data[:4] == b"OggS" or data[:4] == b"fLaC":
        return True
    if data[:4] == b"\x1a\x45\xdf\xa3":
        return True
    if data[:3] == b"ID3" or (data[0] == 0xFF and (data[1] & 0xE0) == 0xE0):
        return True
    if data[4:8] == b"ftyp":
        return True
    return False


def get_asr_pipeline():
    global _asr_pipe
    if _asr_pipe is None:
        with _model_lock:
            if _asr_pipe is None:
                from transformers import pipeline

                _asr_pipe = pipeline(
                    "automatic-speech-recognition",
                    model=ASR_MODEL_ID,
                    device_map="auto" if os.getenv("USE_GPU", "false").lower() == "true" else None,
                )
    return _asr_pipe


def get_muaalem_pipeline():
    global _muaalem_pipe
    if not ENABLE_MUAALEM:
        return None
    if _muaalem_pipe is None:
        with _model_lock:
            if _muaalem_pipe is None:
                from transformers import pipeline

                _muaalem_pipe = pipeline(
                    "automatic-speech-recognition",
                    model=MUAALEM_MODEL_ID,
                )
    return _muaalem_pipe


def normalize_arabic(text: str, strictness: str = "normal") -> str:
    cleaned = re.sub(r"[\u06D6-\u06ED\u0640\u06DF-\u06E8\u06EA-\u06ED]", "", text)
    cleaned = re.sub(r"[^\u0621-\u065F\u0670-\u0671\s]", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()

    if strictness == "easy":
        cleaned = re.sub(r"[\u064B-\u065F\u0670]", "", cleaned)
        cleaned = re.sub(r"[أإآٱ]", "ا", cleaned)
        cleaned = cleaned.replace("ة", "ه").replace("ى", "ي")
        cleaned = cleaned.replace("ؤ", "و").replace("ئ", "ي")
    elif strictness == "normal":
        cleaned = re.sub(r"[\u064B-\u0650\u0652-\u065F\u0670]", "", cleaned)
        cleaned = re.sub(r"[أإآٱ]", "ا", cleaned).replace("ى", "ي")
    else:
        cleaned = cleaned.replace("ٱ", "ا")

    return cleaned


def align_words(expected_text: str, spoken_text: str, strictness: str = "normal") -> Dict:
    exp_raw = [w for w in expected_text.split() if w.strip()][:MAX_WORDS]
    spk_raw = [w for w in spoken_text.split() if w.strip()][:MAX_WORDS]

    exp_norm = [normalize_arabic(w, strictness) for w in exp_raw]
    spk_norm = [normalize_arabic(w, strictness) for w in spk_raw]

    matcher = difflib.SequenceMatcher(a=exp_norm, b=spk_norm)
    results: List[Optional[Dict]] = [None] * len(exp_raw)

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for offset in range(i2 - i1):
                results[i1 + offset] = {
                    "index": i1 + offset,
                    "expected": exp_raw[i1 + offset],
                    "spoken": spk_raw[j1 + offset],
                    "status": "correct",
                }
        elif tag == "replace":
            for offset in range(i2 - i1):
                spk = spk_raw[j1 + offset] if j1 + offset < j2 else None
                results[i1 + offset] = {
                    "index": i1 + offset,
                    "expected": exp_raw[i1 + offset],
                    "spoken": spk,
                    "status": "wrong" if spk else "missing",
                }
        elif tag == "delete":
            for idx in range(i1, i2):
                results[idx] = {
                    "index": idx,
                    "expected": exp_raw[idx],
                    "spoken": None,
                    "status": "missing",
                }

    final_words = [w for w in results if w is not None]
    correct = sum(1 for w in final_words if w["status"] == "correct")
    total = max(len(final_words), 1)
    accuracy = round((correct / total) * 100)

    return {
        "words": final_words,
        "accuracyPct": accuracy,
        "mistakesCount": len(final_words) - correct,
        "tajweedNotes": [],
    }


def _run_inference(tmp_path: str, expected_text: str, strictness: str) -> Dict:
    pipe = get_asr_pipeline()
    out = pipe(tmp_path)
    transcript = (out.get("text") if isinstance(out, dict) else "") or ""

    alignment = align_words(expected_text, transcript, strictness)

    if ENABLE_MUAALEM:
        muaalem = get_muaalem_pipeline()
        if muaalem is not None:
            m_out = muaalem(tmp_path)
            phonetic = (m_out.get("text") if isinstance(m_out, dict) else "") or ""
            if phonetic:
                alignment["tajweedNotes"].append(
                    f"تحليل التجويد الصوتي (QPS): {phonetic[:180]}"
                )

    return {
        "transcript": transcript,
        **alignment,
        "engine": f"{ASR_MODEL_ID}" + (f" + {MUAALEM_MODEL_ID}" if ENABLE_MUAALEM else ""),
        "advisoryNotice": "التصحيح الآلي استرشادي لدعم المراجعة ولا يغني عن التلقي والمشافهة مع معلم مجاز.",
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "asrModel": ASR_MODEL_ID,
        "muaalemEnabled": ENABLE_MUAALEM,
        "muaalemModel": MUAALEM_MODEL_ID if ENABLE_MUAALEM else None,
    }


@app.post("/analyze")
async def analyze(
    audio: UploadFile = File(...),
    expected_text: str = Form(...),
    strictness: str = Form("normal"),
    x_ai_service_secret: Optional[str] = Header(default=None),
):
    if AI_SERVICE_SECRET:
        if not x_ai_service_secret or not hmac.compare_digest(
            x_ai_service_secret.encode("utf-8"), AI_SERVICE_SECRET.encode("utf-8")
        ):
            raise HTTPException(status_code=401, detail="Unauthorized")
    elif not ALLOW_UNAUTH:
        raise HTTPException(status_code=503, detail="AI_SERVICE_SECRET is not configured")

    if len(expected_text) > MAX_TEXT_CHARS or len(expected_text.split()) > MAX_WORDS:
        raise HTTPException(status_code=400, detail="Expected text exceeds maximum length")
    if strictness not in ALLOWED_STRICTNESS:
        raise HTTPException(status_code=400, detail="Invalid strictness level")

    # Bounded streaming read (prevents single-request OOM before size check)
    chunks: List[bytes] = []
    total_read = 0
    while True:
        chunk = await audio.read(64 * 1024)
        if not chunk:
            break
        total_read += len(chunk)
        if total_read > MAX_AUDIO_BYTES:
            raise HTTPException(status_code=413, detail="Audio payload exceeds 15MB limit")
        chunks.append(chunk)

    raw = b"".join(chunks)
    if not raw or not has_valid_audio_magic(raw):
        raise HTTPException(status_code=400, detail="Invalid or unsupported audio payload")

    raw_ext = os.path.splitext(os.path.basename(audio.filename or "recitation.webm"))[1].lower()
    suffix = raw_ext if raw_ext in ALLOWED_SUFFIXES else ".webm"

    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(raw)
        tmp_path = tmp.name

    try:
        async with _inference_sem:
            payload = await asyncio.to_thread(_run_inference, tmp_path, expected_text, strictness)
        return JSONResponse(payload)
    finally:
        try:
            os.remove(tmp_path)
        except OSError:
            pass
