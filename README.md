<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# CleanAir & Clear Streets — Indian Civic Pollution Hotspots Tracker

A multi-screen React, Vite, and TypeScript application for tracking and reporting civic pollution hotspots (e.g., Smoke, Dust, Garbage Fires, Sewage issues) in Indian cities, with bilingual (English, Hindi, Telugu) support.

View the app in AI Studio: [AI Studio App Link](https://ai.studio/apps/7ae6f9de-c921-4a12-bb68-1375c8c7e701)

---

## 🛠️ Run Locally (Portable Node.js Environment)

Since Node.js might not be installed globally on your machine, this workspace includes a local, portable Node.js runtime located in the `.node` folder. A convenience script (`run-node.ps1`) has been provided to run Node and NPM commands from this isolated environment.

### 1. Set environment variables (Optional)
If you want to use the Gemini API Integration:
1. Copy `.env.example` to `.env.local`
2. Set `GEMINI_API_KEY` to your Gemini API key.

### 2. Install dependencies
Run the following command in PowerShell to install packages using the portable runtime:
```powershell
powershell -ExecutionPolicy Bypass -File .\run-node.ps1 npm install
```

### 3. Run the Development Server
Since folder paths containing ampersands (`&`) can break standard NPM wrappers in Windows shell environments, launch Vite directly via Node:
```powershell
powershell -ExecutionPolicy Bypass -File .\run-node.ps1 node node_modules/vite/bin/vite.js --port=3000 --host=0.0.0.0
```
Open [http://localhost:3000/](http://localhost:3000/) in your browser to interact with the application.

### 4. Build for Production
To bundle and compile the application:
```powershell
powershell -ExecutionPolicy Bypass -File .\run-node.ps1 node node_modules/vite/bin/vite.js build
```

---

## 🧪 Running Tests

A core test suite is written using **Vitest** and **Happy DOM** to verify navigation, incident creation, dynamic alerts triggering, and status resolution:

To run the tests:
```powershell
powershell -ExecutionPolicy Bypass -File .\run-node.ps1 node node_modules/vitest/vitest.mjs run
```

### Test Coverage Highlights:
- **Navigation Validation:** Verifies that the React App mounts and loads structural text correctly.
- **Incident Creation Flow:** Confirms that submitting a new report successfully inserts it into local storage and updates the hotspots list.
- **Active Alert Resolution:** Tests that active warnings can be updated to a `resolved` status.
- **Dynamic Alerts:** Validates that high-severity incident reporting triggers corresponding high-AQI alerts in real-time.
