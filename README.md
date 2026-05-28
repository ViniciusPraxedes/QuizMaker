# SAP Learning Journey Quiz Generator

A standalone web application served by a lightweight local Python backend that programmatically extracts educational text from internal SAP Learning Journey unit API endpoints and generates custom multiple-choice quizzes using the Gemini 3.5 Flash API.

---

## Features

- **No Dependency Bloat**: Implemented entirely with Python's built-in libraries (`http.server`, `urllib`, `html.parser`) and vanilla HTML/CSS/JavaScript.
- **Vibrant Modern UI**: A premium dark-mode interface featuring glassmorphic panels, dynamic hover animations, and intuitive responsive grids.
- **Customizable Quizzes**: Select difficulty levels (Beginner, Intermediate, Advanced) and choose how many questions to generate per unit.
- **Interactive Quiz Player**: Answer questions interactively with instant color-coded visual feedback (correct/incorrect) and detailed explanations.
- **Print & PDF Layouts**: A custom print stylesheet automatically formats quizzes into clean, professional question sheets (with answers highlighted in bold) when saving/printing to PDF.
- **JSON Export**: Download generated questions as a standard structured JSON file.

---

## File Structure

```text
QuizMaker/
├── .env           # Environment configuration (Keys and Cookies)
├── app.py         # Python HTTP server backend & API endpoints
├── index.html     # Single Page App frontend structure
├── style.css      # CSS styles (Glassmorphic theme and Print rules)
├── app.js         # JavaScript controls (Theme toggle, AJAX, renderer)
└── README.md      # Setup and usage instructions (This file)
```

---

## Setup & Quickstart

### 1. Configure the Environment
Create or open the `.env` file in the root of the project and add your keys:
```env
SAP_SESSION_COOKIE=your_sap_cookie_here # Paste your extracted SAP session cookie here
GEMINI_API_KEY=your_gemini_api_key_here # Paste your Google Gemini API Key here
GEMINI_MODEL=gemini-2.5-flash           # Model runtime target version
PORT=8000                               # Local port to bind the server
```

### 2. Start the Server
Run the python backend application directly:
```bash
python app.py # Launches the local server using Python standard libraries
```

### 3. Open the App
Navigate to the web interface in your browser:
```text
http://localhost:8000
```

---

## How to Extract the SAP Session Cookie

To fetch lesson contents, the application requires authorization. You must manually copy the `SAP_SESSION_COOKIE` from your logged-in browser session:

1. **Log In**: Open your browser and log into your account at [SAP Learning Portal](https://learning.sap.com).
2. **Open DevTools**: Press `F12` or right-click anywhere on the page and select **Inspect**.
3. **Locate Storage**:
   - On **Chrome / Edge / Opera**: Go to the **Application** tab, then expand **Cookies** in the left sidebar and click `https://learning.sap.com`.
   - On **Firefox**: Go to the **Storage** tab, then expand **Cookies** in the left sidebar and click `https://learning.sap.com`.
4. **Copy Cookie Value**:
   - Scroll through the list of cookies and find the row named `SAP_SESSION_COOKIE`.
   - Double-click the corresponding **Value** field, copy the full token string, and paste it into the `.env` file or directly into the input box on the Web UI.

---

## API Format

The generated questions are output in the following JSON format:
```json
[
  {
    "question": "What is the primary language used to write SAP CAP service definitions?", # Question prompt
    "options": [ # Choice options
      "Java",
      "JavaScript",
      "CDS (Core Data Services)",
      "Python"
    ],
    "correct_answer": "CDS (Core Data Services)", # The exact matching correct option text
    "explanation": "Core Data Services (CDS) is the primary modeling language used in SAP CAP to define data schemas and service APIs.", # Detailed educational reason
    "unit_id": "5f2c7d91-fa58-4c22-b5e1-8848c7e65ad5", # Source unit uuid
    "unit_title": "Developing a Service with CAP" # Source unit title
  }
]
```
