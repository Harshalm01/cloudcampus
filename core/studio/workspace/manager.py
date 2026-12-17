"""Workspace management, native Windows folder picker, and starter project templates."""

from __future__ import annotations

import json
import platform
import subprocess
from pathlib import Path


def pick_native_folder() -> str | None:
    """Open a native Windows folder selection dialog on the local host in STA mode."""
    if platform.system() != "Windows":
        return None
    ps_script = (
        "Add-Type -AssemblyName System.Windows.Forms; "
        "$owner = New-Object System.Windows.Forms.Form; "
        "$owner.TopMost = $true; "
        "$f = New-Object System.Windows.Forms.FolderBrowserDialog; "
        "$f.Description = 'Select Workspace Folder for CAMPUS CLOUD Studio'; "
        "$f.ShowNewFolderButton = $true; "
        "if ($f.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $f.SelectedPath }; "
        "$owner.Dispose()"
    )
    proc = subprocess.run(
        ["powershell", "-NoProfile", "-STA", "-Command", ps_script],
        capture_output=True,
        text=True,
        timeout=120,
        shell=False,
    )
    selected = (proc.stdout or "").strip()
    return selected if selected else None


TEMPLATES: dict[str, dict] = {
    "static": {
        "label": "Static HTML / CSS / JS",
        "files": {
            "index.html": (
                "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\" />\n"
                "  <title>Campus Cloud App</title>\n  <link rel=\"stylesheet\" href=\"style.css\" />\n"
                "</head>\n<body>\n  <h1>Hello from CAMPUS CLOUD Studio</h1>\n"
                "  <script src=\"app.js\"></script>\n</body>\n</html>\n"
            ),
            "style.css": "body { font-family: system-ui, sans-serif; background: #09090b; color: #f4f4f5; padding: 2rem; }\n",
            "app.js": "console.log('CAMPUS CLOUD Studio ready');\n",
            "README.md": "# Static Web App\n\nCreated with CAMPUS CLOUD Studio.\n",
        },
    },
    "vite": {
        "label": "React + Vite",
        "files": {
            "package.json": json.dumps(
                {
                    "name": "campus-vite-app",
                    "private": True,
                    "version": "0.1.0",
                    "type": "module",
                    "scripts": {"dev": "vite --port 8080", "build": "vite build"},
                    "dependencies": {"react": "^19.0.0", "react-dom": "^19.0.0"},
                    "devDependencies": {"@vitejs/plugin-react": "^4.3.4", "vite": "^6.0.3"},
                },
                indent=2,
            )
            + "\n",
            "index.html": "<!doctype html>\n<html><body><div id=\"root\"></div><script type=\"module\" src=\"/src/main.jsx\"></script></body></html>\n",
            "src/main.jsx": "import React from 'react';\nimport { createRoot } from 'react-dom/client';\n\nfunction App() {\n  return <h1>Hello from React + Vite</h1>;\n}\n\ncreateRoot(document.getElementById('root')).render(<App />);\n",
            "README.md": "# React + Vite App\n\nRun `npm install` then `npm run dev`.\n",
        },
    },
    "node": {
        "label": "Node.js HTTP Server",
        "files": {
            "package.json": json.dumps(
                {
                    "name": "campus-node-app",
                    "version": "1.0.0",
                    "scripts": {"start": "node index.js"},
                },
                indent=2,
            )
            + "\n",
            "index.js": (
                "const http = require('http');\n"
                "const port = process.env.PORT || 8080;\n"
                "http.createServer((_req, res) => {\n"
                "  res.writeHead(200, { 'Content-Type': 'application/json' });\n"
                "  res.end(JSON.stringify({ ok: true, service: 'campus-node-app' }));\n"
                "}).listen(port, () => console.log(`Listening on ${port}`));\n"
            ),
            "README.md": "# Node.js App\n\nRun `npm start`.\n",
        },
    },
    "express": {
        "label": "Express.js API",
        "files": {
            "package.json": json.dumps(
                {
                    "name": "campus-express-api",
                    "version": "1.0.0",
                    "scripts": {"start": "node server.js"},
                    "dependencies": {"express": "^4.21.0"},
                },
                indent=2,
            )
            + "\n",
            "server.js": (
                "const express = require('express');\n"
                "const app = express();\n"
                "const port = process.env.PORT || 8080;\n"
                "app.get('/', (_req, res) => res.json({ status: 'ok', framework: 'express' }));\n"
                "app.listen(port, () => console.log(`Express listening on ${port}`));\n"
            ),
            "README.md": "# Express.js API\n\nRun `npm install` then `npm start`.\n",
        },
    },
    "python": {
        "label": "Python Script",
        "files": {
            "main.py": "def main():\n    print('Hello from CAMPUS CLOUD Studio (Python)')\n\nif __name__ == '__main__':\n    main()\n",
            "README.md": "# Python Project\n\nRun `python main.py`.\n",
        },
    },
    "fastapi": {
        "label": "FastAPI Service",
        "files": {
            "requirements.txt": "fastapi>=0.115.0\nuvicorn>=0.32.0\n",
            "main.py": (
                "from fastapi import FastAPI\n\n"
                "app = FastAPI(title='Campus Cloud FastAPI')\n\n"
                "@app.get('/')\n"
                "def root():\n"
                "    return {'status': 'ok', 'framework': 'fastapi'}\n"
            ),
            "README.md": "# FastAPI Service\n\nRun `pip install -r requirements.txt` then `uvicorn main:app --port 8080`.\n",
        },
    },
    "java": {
        "label": "Java Console App",
        "files": {
            "Main.java": (
                "public class Main {\n"
                "    public static void main(String[] args) {\n"
                "        System.out.println(\"Hello from CAMPUS CLOUD Studio (Java)\");\n"
                "    }\n"
                "}\n"
            ),
            "README.md": "# Java App\n\nCompile with `javac Main.java` and run with `java Main`.\n",
        },
    },
    "c": {
        "label": "Basic C Program",
        "files": {
            "main.c": (
                "#include <stdio.h>\n\n"
                "int main(void) {\n"
                "    printf(\"Hello from CAMPUS CLOUD Studio (C)\\n\");\n"
                "    return 0;\n"
                "}\n"
            ),
            "README.md": "# C Program\n\nCompile with `gcc main.c -o main.exe`.\n",
        },
    },
    "cpp": {
        "label": "Basic C++ Program",
        "files": {
            "main.cpp": (
                "#include <iostream>\n\n"
                "int main() {\n"
                "    std::cout << \"Hello from CAMPUS CLOUD Studio (C++)\" << std::endl;\n"
                "    return 0;\n"
                "}\n"
            ),
            "README.md": "# C++ Program\n\nCompile with `g++ main.cpp -o main.exe`.\n",
        },
    },
}


def create_from_template(template_id: str, dest_dir: Path) -> Path:
    if template_id not in TEMPLATES:
        raise ValueError(f"Unknown template: {template_id}")
    if dest_dir.exists() and any(dest_dir.iterdir()):
        raise FileExistsError(f"Destination directory is not empty: {dest_dir}")

    dest_dir.mkdir(parents=True, exist_ok=True)
    for rel, content in TEMPLATES[template_id]["files"].items():
        fpath = dest_dir / rel
        fpath.parent.mkdir(parents=True, exist_ok=True)
        fpath.write_text(content, encoding="utf-8")
    return dest_dir

