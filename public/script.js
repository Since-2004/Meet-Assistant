const btnSchedule = document.getElementById('btnSchedule');
const btnCancel = document.getElementById('btnCancel');
const btnCheckDevices = document.getElementById('btnCheckDevices');
const statusState = document.getElementById('statusState');
const statusMsg = document.getElementById('statusMsg');
const statusDot = document.getElementById('statusDot');
const lastUpdated = document.getElementById('lastUpdated');
const progressContainer = document.getElementById('progressContainer');
const deviceList = document.getElementById('deviceList');
const sessionListContainer = document.getElementById('sessionList');

// Poll for status every 2 seconds
setInterval(fetchStatus, 2000);
fetchSessions();

// --- EVENT LISTENERS ---

btnSchedule.addEventListener('click', async () => {
    const url = document.getElementById('meetUrl').value;
    const startTime = document.getElementById('startTime').value;
    const stopTime = document.getElementById('stopTime').value;

    if (!url || !startTime) return alert('Please enter URL and Start Time');

    const res = await fetch('/api/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, startTime, stopTime })
    });

    const data = await res.json();
    if (data.success) {
        alert('Meeting scheduled successfully!');
        fetchStatus();
    }
});

btnCancel.addEventListener('click', async () => {
    const res = await fetch('/api/cancel', { method: 'POST' });
    const data = await res.json();
    if (data.success) {
        alert('Schedule cancelled');
        fetchStatus();
    }
});

btnCheckDevices.addEventListener('click', async () => {
    deviceList.classList.remove('hidden');
    deviceList.innerText = 'Analyzing audio drivers...';
    const res = await fetch('/api/devices');
    const data = await res.json();
    deviceList.innerText = data.output;
});

// --- FUNCTIONS ---

async function fetchStatus() {
    try {
        const res = await fetch('/api/status');
        const { status, schedule } = await res.json();

        statusState.innerText = status.state;
        statusMsg.innerText = status.message;
        lastUpdated.innerText = `Last sync: ${new Date(status.lastUpdated).toLocaleTimeString()}`;
        
        // Update Dot
        statusDot.className = `dot ${status.state.toLowerCase()}`;
        
        // Progress Bar
        if (status.state === 'Running') {
            progressContainer.classList.remove('hidden');
        } else {
            progressContainer.classList.add('hidden');
        }

        // Update Buttons
        if (schedule.active) {
            btnSchedule.classList.add('hidden');
            btnCancel.classList.remove('hidden');
        } else {
            btnSchedule.classList.remove('hidden');
            btnCancel.classList.add('hidden');
        }

        // Fill form if scheduled
        if (schedule.active && !document.getElementById('meetUrl').value) {
            document.getElementById('meetUrl').value = schedule.url;
            document.getElementById('startTime').value = schedule.startTime;
            document.getElementById('stopTime').value = schedule.stopTime;
        }

    } catch (e) {}
}

async function fetchSessions() {
    try {
        const res = await fetch('/api/sessions');
        const sessions = await res.json();
        
        if (sessions.length === 0) {
            sessionListContainer.innerHTML = '<p class="mini-text">No sessions found.</p>';
            return;
        }

        sessionListContainer.innerHTML = sessions.map(s => `
            <div class="session-item">
                <div class="session-info">
                    <h4>${s.name.split('_')[0]}</h4>
                    <p>${new Date(s.time).toLocaleString()}</p>
                </div>
                <div class="session-actions">
                    <span class="mini-text">Recording & Transcript in sessions/${s.name}</span>
                </div>
            </div>
        `).join('');
    } catch (e) {}
}
