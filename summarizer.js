const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
dotenv.config();

async function summarizetranscript(sessionDir) {
    if (!sessionDir) {
        console.error('Usage: node summarizer.js <SESSION_DIR>');
        process.exit(1);
    }

    const transcriptPath = path.join(sessionDir, 'transcript.txt');
    const summaryPath = path.join(sessionDir, 'summary.md');

    if (!fs.existsSync(transcriptPath)) {
        console.log(`Error: transcript.txt not found in ${sessionDir}`);
        return;
    }

    const transcript = fs.readFileSync(transcriptPath, 'utf8');
    if (transcript.trim().length < 50) {
        console.log('Transcript is too short to summarize.');
        return;
    }

    console.log(`Summarizing transcript for session: ${sessionDir}...`);
    
    // Summary logic (placeholder)
    const summary = `# Class Summary - ${sessionDir}\n\n## Key Points\n- Captured from automated transcript.\n- Transcript length: ${transcript.length} characters.\n\n## Transcript Preview\n${transcript.slice(0, 500)}...\n\n[Full summarization requires an API key in .env or manual pasting of transcript to an LLM]`;

    fs.writeFileSync(summaryPath, summary);
    console.log(`Summary saved to ${summaryPath}`);
}

const sessionDir = process.argv[2];
summarizetranscript(sessionDir);
