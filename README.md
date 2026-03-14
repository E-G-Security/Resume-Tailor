# Resume Tailor

A local web app that generates tailored resumes using Claude. Paste a job listing, and it rewrites your resume to match — using your real experience, reframed for the target role.

## How It Works

1. Drop your resume and background PDFs into the `context-docs/` folder
2. Paste a job listing into the app
3. Claude analyzes the listing and generates a tailored resume based on your actual experience
4. Generated resumes are saved to history for easy reference

## Setup

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- An [Anthropic API key](https://console.anthropic.com/)

### Installation

```bash
git clone https://github.com/YOUR_USERNAME/Resume-Tailor.git
cd Resume-Tailor
npm install
```

### Configuration

1. Copy the example environment file and add your API key:
   ```bash
   cp .env.example .env
   ```
2. Edit `.env` and replace `your-api-key-here` with your Anthropic API key

3. Add your resume and any other background PDFs to the `context-docs/` folder. These are used as context when generating tailored resumes. The more background material you provide, the better the output.

### Run

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
resume-tailor/
├── server.js              # Express server + Anthropic API integration
├── prompts/
│   └── system-prompt.txt  # Claude's resume-writing instructions
├── public/                # Frontend (HTML/CSS/JS)
├── context-docs/          # Your PDFs go here (gitignored)
├── data/                  # Generated resume history (gitignored)
└── .env                   # API key (gitignored)
```

## Tech Stack

- **Backend:** Node.js, Express
- **AI:** Claude (Anthropic API)
- **Frontend:** Vanilla HTML/CSS/JS
- **PDF Parsing:** pdf-parse
