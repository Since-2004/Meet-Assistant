const express = require('express');
const { spawn, exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const bodyParser = require('body-parser');

const app = express();
const PORT = 3000;

app.use(express.static('public'));
app.use(bodyParser.json());

let currentAgent = null;
let currentStatus = {
    state: 'Idle',
    message: 'Ready to schedule',
    lastUpdated: new Date().toISOString()
};

let schedule = {
    url: '',
    startTime: '',
    stopTime: '',
    active: false
};

// --- API ROUTES ---

// Get current status
app.get('/api/status', (req, res) => {
    res.json({ status: currentStatus, schedule });
});

// Schedule a meeting
app.post('/api/schedule', (req, res) => {
    const { url, startTime, stopTime } = req.body;
    if (!url || !startTime) {
        return res.status(400).json({ error: 'URL and Start Time required' });
    }
    schedule = { url, startTime, stopTime, active: true };
    updateStatus('Scheduled', `Waitng for ${startTime}...`);
    console.log(`[Server] Scheduled meeting: ${url} at ${startTime}`);
    res.json({ success: true, schedule });
});

// Cancel schedule
app.post('/api/cancel', (req, res) => {
    schedule.active = false;
    if (currentAgent) {
        currentAgent.kill('SIGINT');
        currentAgent = null;
    }
    updateStatus('Idle', 'Schedule cancelled');
    res.json({ success: true });
});

// List sessions
app.get('/api/sessions', (req, res) => {
    const sessionsDir = path.join(__dirname, 'sessions');
    if (!fs.existsSync(sessionsDir)) return res.json([]);
    
    const sessions = fs.readdirSync(sessionsDir)
        .filter(f => fs.lstatSync(path.join(sessionsDir, f)).isDirectory())
        .map(name => ({
            name,
            path: `/sessions/${name}`,
            time: fs.statSync(path.join(sessionsDir, name)).mtime
        }))
        .sort((a, b) => b.time - a.time);
    
    res.json(sessions);
});

// List Audio Devices
app.get('/api/devices', (req, res) => {
    const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');
    exec(`"${ffmpegInstaller.path}" -list_devices true -f dshow -i dummy`, (err, stdout, stderr) => {
        // FFmpeg writes devices to stderr
        res.json({ output: stderr || stdout });
    });
});

// Start a timer to check the schedule
setInterval(() => {
    if (!schedule.active) return;

    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    if (timeStr === schedule.startTime && currentStatus.state !== 'Running') {
        runAgent();
    }

    if (schedule.stopTime && timeStr === schedule.stopTime) {
        if (currentAgent) {
            currentAgent.kill('SIGINT');
            currentAgent = null;
        }
        schedule.active = false;
        updateStatus('Finished', 'Meeting completed');
    }
}, 10000); // Check every 10 seconds

function runAgent() {
    updateStatus('Running', 'Launching Agent...');
    
    currentAgent = spawn('node', ['meet_agent.js', schedule.url], {
        stdio: ['ignore', 'pipe', 'pipe']
    });

    currentAgent.stdout.on('data', (data) => {
        const msg = data.toString().trim();
        if (msg.includes('[Agent]')) {
            updateStatus('Running', msg.replace('[Agent]', '').trim());
        }
        console.log(msg);
    });

    currentAgent.stderr.on('data', (data) => {
        console.error(`[Agent Error] ${data}`);
    });

    currentAgent.on('close', (code) => {
        console.log(`[Server] Agent exited with code ${code}`);
        currentAgent = null;
        if (schedule.active) {
            updateStatus('Finished', `Agent stopped (Exit code: ${code})`);
            schedule.active = false;
        }
    });
}

function updateStatus(state, message) {
    currentStatus = {
        state,
        message,
        lastUpdated: new Date().toISOString()
    };
}

app.listen(PORT, () => {
    console.log(`[Server] Dashboard running at http://localhost:${PORT}`);
});
