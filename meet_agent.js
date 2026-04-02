const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');
const ffmpeg = require('fluent-ffmpeg');

// Set the portable ffmpeg path
ffmpeg.setFfmpegPath(ffmpegInstaller.path);

/**
 * Auto-detect the best available audio device for recording.
 * Prefers "Stereo Mix" (system audio), falls back to any microphone.
 */
function detectAudioDevice() {
    console.log('[Agent] Detecting available audio devices...');
    try {
        const result = execSync(
            `"${ffmpegInstaller.path}" -list_devices true -f dshow -i dummy`,
            { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
        );
        return parseDevices(result);
    } catch (err) {
        // FFmpeg always exits with code 1 for -list_devices, output is in stderr
        const stderr = err.stderr ? err.stderr.toString() : '';
        return parseDevices(stderr);
    }
}

function parseDevices(output) {
    const audioSection = output.split('DirectShow audio devices')[1] || '';
    const deviceLines = audioSection.match(/"([^"]+)"/g) || [];
    const devices = deviceLines
        .map(d => d.replace(/"/g, ''))
        .filter(d => !d.startsWith('@device')); // Filter out "Alternative name" entries

    console.log(`[Agent] Found audio devices: ${devices.length > 0 ? devices.join(', ') : 'NONE'}`);

    // Prefer Stereo Mix (captures system audio directly)
    const stereoMix = devices.find(d => d.toLowerCase().includes('stereo mix'));
    if (stereoMix) {
        console.log(`[Agent] Using system audio device: "${stereoMix}"`);
        return stereoMix;
    }

    // Fall back to any microphone
    if (devices.length > 0) {
        console.log(`[Agent] No Stereo Mix found. Using microphone: "${devices[0]}"`);
        return devices[0];
    }

    console.log('[Agent] WARNING: No audio device found. Recording video only.');
    return null;
}

async function runAgent(meetUrl) {
    // Extract Meet ID and create a session folder
    const meetId = meetUrl.split('/').pop().split('?')[0];
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const sessionDir = path.join('sessions', `${meetId}_${timestamp}`);
    
    if (!fs.existsSync('sessions')) fs.mkdirSync('sessions');
    fs.mkdirSync(sessionDir);

    const transcriptPath = path.join(sessionDir, 'transcript.txt');
    const videoPath = path.join(sessionDir, 'screen_recording.mp4');

    console.log(`[Agent] Session folder: ${sessionDir}`);
    
    // Detect audio device BEFORE launching the browser
    const audioDeviceName = detectAudioDevice();
    
    const userDataDir = path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'User Data', 'AgentProfile');

    const context = await chromium.launchPersistentContext(userDataDir, { 
        headless: false, 
        channel: 'chrome',
        args: [
            '--disable-blink-features=AutomationControlled',
            '--start-maximized',
            '--use-fake-ui-for-media-stream', 
            '--use-fake-device-for-media-stream',
            '--profile-directory=AutomationAgent' 
        ],
        ignoreDefaultArgs: ['--enable-automation'],
        viewport: null,
        recordVideo: {
            dir: sessionDir
        }
    });

    const page = context.pages().length > 0 ? context.pages()[0] : await context.newPage();

    // Stealth: Remove webdriver property
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', {
            get: () => undefined,
        });
    });

    console.log(`[Agent] Navigating to ${meetUrl}...`);
    await page.goto(meetUrl, { waitUntil: 'load', timeout: 60000 });

    let ffmpegProcess = null;

    try {
        console.log('[Agent] Bypassing pre-join screens...');
        await page.waitForTimeout(5000);

        // Handle pre-join popups
        const preJoinPopups = [
            'button:has-text("Got it")',
            'button:has-text("Allow")',
            'button:has-text("Dismiss")',
            'text="Do you want people to see and hear you"'
        ];

        for (const selector of preJoinPopups) {
            try {
                const el = page.locator(selector).first();
                if (await el.isVisible({ timeout: 2000 })) {
                    console.log(`[Agent] Clearing popup: ${selector}`);
                    await el.click();
                    await page.waitForTimeout(1000);
                }
            } catch (e) {}
        }

        // Mute Mic/Cam BEFORE joining
        console.log('[Agent] Muting microphone and camera...');
        try { 
            const micBtn = page.locator('[aria-label*="mute microphone"], [aria-label*="turn off microphone"]').first();
            const camBtn = page.locator('[aria-label*="turn off camera"], [aria-label*="mute camera"]').first();
            
            if (await micBtn.isVisible({ timeout: 5000 })) await micBtn.click();
            if (await camBtn.isVisible({ timeout: 5000 })) await camBtn.click();
            console.log('[Agent] Mic and Camera turned off.');
        } catch (e) {
            console.log('[Agent] Could not find mute buttons, they might already be off.');
        }

        // Click Join
        console.log('[Agent] Attempting to join meeting...');
        const joinSelectors = [
            'button:has-text("Join now")',
            'button:has-text("Ask to join")',
            'button:has-text("Join")',
            '[aria-label*="Join now"]'
        ];

        let joined = false;
        for (const selector of joinSelectors) {
            try {
                const btn = page.locator(selector).first();
                if (await btn.isVisible({ timeout: 5000 })) {
                    console.log(`[Agent] Clicking join button: ${selector}`);
                    await btn.click();
                    joined = true;
                    break;
                }
            } catch (e) {}
        }

        if (!joined) {
            console.log('[Agent] Primary join buttons not found, trying generic filter...');
            await page.locator('button').filter({ hasText: /Join now|Ask to join|Join/i }).first().click({ timeout: 10000 });
        }
        
        console.log('[Agent] Joined successfully!');

        // --- START SCREEN + AUDIO RECORDING ---
        console.log('[Agent] Starting Screen Recording via FFmpeg...');
        
        const ffmpegArgs = [
            '-y',
            '-f', 'gdigrab',
            '-framerate', '15',
            '-i', 'desktop',
        ];

        // Add audio input if a device was found
        if (audioDeviceName) {
            ffmpegArgs.push('-f', 'dshow');
            ffmpegArgs.push('-i', `audio=${audioDeviceName}`);
        }

        ffmpegArgs.push(
            '-vcodec', 'libx264',
            '-preset', 'ultrafast',
            '-pix_fmt', 'yuv420p',
            '-crf', '28',
            videoPath
        );

        console.log(`[Agent] FFmpeg command: ffmpeg ${ffmpegArgs.join(' ')}`);
        ffmpegProcess = spawn(ffmpegInstaller.path, ffmpegArgs);

        ffmpegProcess.stderr.on('data', (data) => {
            const msg = data.toString();
            // Only log important FFmpeg messages
            if (msg.includes('Error') || msg.includes('error')) {
                console.log(`[Agent] FFmpeg: ${msg.trim()}`);
            }
        });

        ffmpegProcess.on('close', (code) => {
            console.log(`[Agent] FFmpeg exited with code ${code}`);
        });

        console.log('[Agent] FFmpeg Recording Started.');

        // Enable Captions for Transcript
        try {
            await page.waitForTimeout(5000);
            await page.locator('[aria-label*="Turn on captions"]').first().click({ timeout: 5000 });
            console.log('[Agent] Captions enabled.');
        } catch (e) {
            console.log('[Agent] Could not enable captions (may not be available).');
        }

        // Caption Scraper
        const pollId = setInterval(async () => {
            try {
                const captionElements = await page.$$('.bhS89c, .VfPpkd-v0o9Oe-L1979b'); 
                let currentBatch = '';
                for (const el of captionElements) {
                    currentBatch += await el.innerText() + ' ';
                }
                if (currentBatch.trim()) {
                    fs.appendFileSync(transcriptPath, `[${new Date().toLocaleTimeString()}] ${currentBatch.trim()}\n`);
                }
            } catch (e) {}
        }, 2000);

        // Cleanup on finish
        let cleanupDone = false;
        const stopRecording = () => {
            if (cleanupDone) return;
            cleanupDone = true;
            console.log('[Agent] Meeting ended. Stopping recording...');
            clearInterval(pollId);
            if (ffmpegProcess) {
                // Send 'q' to FFmpeg to gracefully stop recording
                try { ffmpegProcess.stdin.write('q'); } catch (e) {}
            }
            setTimeout(() => {
                console.log('[Agent] Cleanup complete.');
                process.exit(0);
            }, 5000);
        };

        page.on('close', stopRecording);
        process.on('SIGINT', stopRecording);
        process.on('SIGTERM', stopRecording);

    } catch (err) {
        console.error('[Agent] An error occurred:', err);
    }
}

const url = process.argv[2];
if (url) runAgent(url);
