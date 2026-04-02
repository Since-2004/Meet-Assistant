const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const AUTH_FILE = 'auth_state.json';

async function setupAuth() {
    // Using a dedicated subfolder to avoid locking issues with the main Chrome
    const userDataDir = path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'User Data', 'AgentProfile');

    console.log(`Using Chrome Data Directory: ${userDataDir}`);
    console.log('Launching persistent browser context using profile: AutomationAgent...');

    const context = await chromium.launchPersistentContext(userDataDir, { 
        headless: false, 
        channel: 'chrome',
        args: [
            '--disable-blink-features=AutomationControlled',
            '--window-size=1280,720',
            '--profile-directory=AutomationAgent'
        ],
        ignoreDefaultArgs: ['--enable-automation']
    });

    const page = context.pages().length > 0 ? context.pages()[0] : await context.newPage();

    // Stealth: Remove webdriver property
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', {
            get: () => undefined,
        });
    });

    await page.goto('https://accounts.google.com');

    console.log('------------------------------------------------------------');
    console.log('PLEASE LOGIN TO YOUR GOOGLE ACCOUNT IN THE BROWSER WINDOW.');
    console.log('Once you are logged in and see your inbox or account page,');
    console.log('come back here and press ENTER to save your session.');
    console.log('------------------------------------------------------------');

    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    await new Promise(resolve => rl.question('', resolve));

    await context.storageState({ path: AUTH_FILE });
    console.log(`Authentication state saved to ${AUTH_FILE}`);

    await context.close();
    process.exit(0);
}

setupAuth().catch(err => {
    console.error('Error during setup:', err);
    process.exit(1);
});
