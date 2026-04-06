# from fastapi import FastAPI, UploadFile, File, HTTPException
# from fastapi.middleware.cors import CORSMiddleware
# import os
# import shutil
# import logging
# from typing import List

# # Setup logging
# logging.basicConfig(level=logging.INFO)
# logger = logging.getLogger("lawvyn-backend")

# app = FastAPI()

# # Allow CORS for the extension or frontend to communicate
# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=["*"],
#     allow_methods=["*"],
#     allow_headers=["*"],
# )

# UPLOAD_DIR = "uploads"
# if not os.path.exists(UPLOAD_DIR):
#     os.makedirs(UPLOAD_DIR)

# @app.post("/upload")
# async def upload_file(file: UploadFile = File(...)):
#     try:
#         logger.info(f"Uploading file: {file.filename}")
#         file_path = os.path.join(UPLOAD_DIR, file.filename)
        
#         # Read in chunks to avoid memory issues and loop blocking
#         with open(file_path, "wb") as buffer:
#             while True:
#                 chunk = await file.read(1024 * 1024) # 1MB chunks
#                 if not chunk:
#                     break
#                 buffer.write(chunk)
        
#         logger.info(f"Successfully uploaded: {file.filename}")
#         return {"filename": file.filename, "status": "success", "message": f"File '{file.filename}' uploaded successfully."}
#     except Exception as e:
#         logger.error(f"Error uploading file: {str(e)}")
#         raise HTTPException(status_code=500, detail=str(e))

# @app.get("/files")
# async def list_files():
#     try:
#         logger.info("Listing files")
#         files = os.listdir(UPLOAD_DIR)
#         file_list = []
#         for filename in files:
#             file_path = os.path.join(UPLOAD_DIR, filename)
#             if os.path.isfile(file_path):
#                 file_list.append({
#                     "name": filename,
#                     "size": os.path.getsize(file_path),
#                     "modified": os.path.getmtime(file_path)
#                 })
#         return {"files": file_list}
#     except Exception as e:
#         logger.error(f"Error listing files: {str(e)}")
#         raise HTTPException(status_code=500, detail=str(e))

# @app.get("/download/{filename}")
# async def download_file(filename: str):
#     file_path = os.path.join(UPLOAD_DIR, filename)
#     if os.path.exists(file_path):
#         from fastapi.responses import FileResponse
#         return FileResponse(file_path)
#     raise HTTPException(status_code=404, detail="File not found")

# SETTINGS_FILE = "settings.json"

# def load_settings():
#     if os.path.exists(SETTINGS_FILE):
#         import json
#         with open(SETTINGS_FILE, "r") as f:
#             return json.load(f)
#     return {
#         "excludedSites": [],
#         "includedSites": [],
#         "enabledSites": {"gmail": False, "googleCalendar": True, "salesforce": True, "allOtherWebsites": True},
#         "assistantEnabled": True
#     }

# def save_settings(settings):
#     import json
#     with open(SETTINGS_FILE, "w") as f:
#         json.dump(settings, f)

# @app.get("/settings")
# async def get_settings():
#     try:
#         settings = load_settings()
#         return settings
#     except Exception as e:
#         logger.error(f"Error getting settings: {str(e)}")
#         raise HTTPException(status_code=500, detail=str(e))

# @app.post("/settings")
# async def update_settings(settings: dict):
#     try:
#         # Merge with existing to ensure no loss of defaults
#         current = load_settings()
#         current.update(settings)
#         save_settings(current)
#         return {"status": "success", "message": "Settings updated successfully.", "settings": current}
#     except Exception as e:
#         logger.error(f"Error updating settings: {str(e)}")
#         raise HTTPException(status_code=500, detail=str(e))

# if __name__ == "__main__":
#     import uvicorn
#     uvicorn.run(app, host="0.0.0.0", port=8000)

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
import os
import logging
import requests
from bs4 import BeautifulSoup

# ================== CONFIG ==================

OPENROUTER_API_KEY = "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"  # 🔑 ADD YOUR KEY
UPLOAD_DIR = "uploads"
SETTINGS_FILE = "settings.json"

# ================== SETUP ==================

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("lawvyn-backend")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

if not os.path.exists(UPLOAD_DIR):
    os.makedirs(UPLOAD_DIR)

# ================== LLM FUNCTION ==================

def summarize_text(text: str):
    try:
        response = requests.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "model": "deepseek/deepseek-chat",
                "messages": [
                    {
                        "role": "user",
                        "content": f"""
Summarize this content clearly:
- Key points
- Important details
- Keep it short and structured

{text}
"""
                    }
                ]
            },
            timeout=60
        )

        result = response.json()
        return result["choices"][0]["message"]["content"]

    except Exception as e:
        logger.error(f"LLM error: {str(e)}")
        return "Error generating summary"

# ================== FILE UPLOAD ==================

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    try:
        logger.info(f"Uploading file: {file.filename}")
        file_path = os.path.join(UPLOAD_DIR, file.filename)

        with open(file_path, "wb") as buffer:
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                buffer.write(chunk)

        return {
            "filename": file.filename,
            "status": "success",
            "message": f"File '{file.filename}' uploaded successfully."
        }

    except Exception as e:
        logger.error(f"Error uploading file: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# ================== LIST FILES ==================

@app.get("/files")
async def list_files():
    try:
        files = os.listdir(UPLOAD_DIR)
        file_list = []

        for filename in files:
            file_path = os.path.join(UPLOAD_DIR, filename)
            if os.path.isfile(file_path):
                file_list.append({
                    "name": filename,
                    "size": os.path.getsize(file_path),
                    "modified": os.path.getmtime(file_path)
                })

        return {"files": file_list}

    except Exception as e:
        logger.error(f"Error listing files: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# ================== DOWNLOAD ==================

@app.get("/download/{filename}")
async def download_file(filename: str):
    file_path = os.path.join(UPLOAD_DIR, filename)

    if os.path.exists(file_path):
        return FileResponse(file_path)

    raise HTTPException(status_code=404, detail="File not found")

# ================== SETTINGS ==================

def load_settings():
    if os.path.exists(SETTINGS_FILE):
        import json
        with open(SETTINGS_FILE, "r") as f:
            return json.load(f)

    return {
        "excludedSites": [],
        "includedSites": [],
        "enabledSites": {
            "gmail": False,
            "googleCalendar": True,
            "salesforce": True,
            "allOtherWebsites": True
        },
        "assistantEnabled": True
    }

def save_settings(settings):
    import json
    with open(SETTINGS_FILE, "w") as f:
        json.dump(settings, f)

@app.get("/settings")
async def get_settings():
    try:
        return load_settings()
    except Exception as e:
        logger.error(f"Error getting settings: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/settings")
async def update_settings(settings: dict):
    try:
        current = load_settings()
        current.update(settings)
        save_settings(current)

        return {
            "status": "success",
            "message": "Settings updated successfully.",
            "settings": current
        }

    except Exception as e:
        logger.error(f"Error updating settings: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# ================== SUMMARIZE URL ==================

@app.post("/summarize-url")
async def summarize_url(data: dict):
    try:
        url = data.get("url")
        if not url:
            raise HTTPException(status_code=400, detail="URL is required")

        logger.info(f"Summarizing URL: {url}")

        response = requests.get(url, timeout=10)
        soup = BeautifulSoup(response.text, "html.parser")

        text = " ".join([p.get_text() for p in soup.find_all("p")])

        if not text.strip():
            raise HTTPException(status_code=400, detail="No content found")

        summary = summarize_text(text[:5000])

        return {
            "url": url,
            "summary": summary
        }

    except Exception as e:
        logger.error(f"Error summarizing URL: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# ================== SUMMARIZE FILE ==================

@app.post("/summarize-file/{filename}")
async def summarize_file(filename: str):
    try:
        file_path = os.path.join(UPLOAD_DIR, filename)

        if not os.path.exists(file_path):
            raise HTTPException(status_code=404, detail="File not found")

        logger.info(f"Summarizing file: {filename}")

        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            text = f.read()

        summary = summarize_text(text[:5000])

        return {
            "filename": filename,
            "summary": summary
        }

    except Exception as e:
        logger.error(f"Error summarizing file: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# ================== RUN ==================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)