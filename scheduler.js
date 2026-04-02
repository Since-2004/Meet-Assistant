const { spawn } = require('child_process');

const MEET_URL = "https://meet.google.com/ycf-odqg-pfw"; // Updated link
const START_TIME = "12:58"; // 12:58 PM sharp
const STOP_TIME = "14:10"; // Updated stop time to allow for summary

function checkAndRun() {
    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    console.log(`[Scheduler] Checking time: ${timeStr} | Target: ${START_TIME}`);

    if (timeStr === START_TIME) {
        console.log(`[Scheduler] It is 1:00 PM! Starting Meeting Agent...`);
        const agent = spawn('node', ['meet_agent.js', MEET_URL], {
            stdio: 'inherit',
            detached: true
        });

        agent.unref(); // Allow the scheduler to keep running
    }

    if (timeStr === STOP_TIME) {
        console.log(`[Scheduler] It is 2:05 PM. Stopping all agent processes...`);
        // Force kill any node processes related to meet_agent.js
        spawn('taskkill', ['/F', '/IM', 'node.exe', '/T']);
    }
}

console.log(`[Scheduler] Started. Waiting for ${START_TIME} daily...`);
setInterval(checkAndRun, 60000); // Check every minute
