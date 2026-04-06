# Lawvyn Assistant - File Upload Implementation

I have implemented a full-stack file upload solution for you. This includes:
1.  **FastAPI Backend**: Handles local storage of files and listing functionality.
2.  **Next.js Frontend**: A standalone dashboard with Tailwind CSS and progress bars.
3.  **Chrome extension sidebar**: updated with a "Files" tab to manage everything directly.

## 🚀 Getting Started

### 1. Run the Backend
```bash
cd backend
pip install -r requirements.txt
python main.py
```
*Wait for the server to start at `http://localhost:8000`.*

### 2. Standalone Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Explore the dashboard at `http://localhost:3000`.

### 3. Extension Updates
Your sidebar now has a **Files** tab. It connects to your local backend and allows:
- **Click or Drag-and-drop** file uploads.
- **Progress tracking** during the upload.
- **Interactive list** of uploaded files at the bottom.

## 📁 File Structure
- `backend/main.py`: FastAPI application logic.
- `backend/uploads/`: Where your files are saved locally.
- `frontend/`: Next.js 14 project for the dashboard.
- `sidebar/`: Updated sidebar files for the extension integration.
