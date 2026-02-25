// const axios = require('axios'); // Removed to avoid dependency
// To be safe and since I already installed deps, I'll use 'http' standard mod or just install axios quickly.
// Actually, I'll use a simple http helper function to avoid extra deps for the test script.

const http = require('http');

process.on('unhandledRejection', (reason, p) => {
    console.error('Unhandled Rejection at:', p, 'reason:', reason);
    process.exit(1);
});

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
    process.exit(1);
});


const makeRequest = (method, path, data) => {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
            },
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(body));
                } catch (e) {
                    resolve(body);
                }
            });
        });

        req.on('error', (e) => reject(e));

        if (data) {
            req.write(JSON.stringify(data));
        }
        req.end();
    });
};

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function runTest() {
    console.log("Starting System Test...");

    // 1. Simulate Arduino sending data
    console.log("\n--- Simulating Arduino Data Stream ---");
    for (let i = 0; i < 5; i++) {
        const waterLevel = 50 + Math.random() * 10;
        const pumpStatus = "OFF";
        try {
            const res = await makeRequest('POST', '/api/data', { waterLevel, pumpStatus });
            console.log(`[Arduino] Sent: Level=${waterLevel.toFixed(2)}, Pump=${pumpStatus} | Response:`, res);
        } catch (err) {
            console.error("[Arduino] Error:", err.message);
        }
        await sleep(1000);
    }

    // 2. Simulate Frontend sending Command
    console.log("\n--- Simulating Frontend Command ---");
    try {
        const res = await makeRequest('POST', '/api/command', { action: "ON" });
        console.log(`[Frontend] Sent Command ON | Response:`, res);
    } catch (err) {
        console.error("[Frontend] Error:", err.message);
    }

    // 3. Simulate Arduino receiving Command
    console.log("\n--- Simulating Arduino picking up Command ---");
    // Send data again, expecting command in response
    try {
        const res = await makeRequest('POST', '/api/data', { waterLevel: 60, pumpStatus: "OFF" });
        console.log(`[Arduino] Sent Data | Response (Expect ON):`, res);

        if (res.command === "ON") {
            console.log("SUCCESS: Arduino received command!");
        } else {
            console.error("FAILURE: Arduino did NOT receive command.");
        }
    } catch (err) {
        console.error("[Arduino] Error:", err.message);
    }

    // 4. Verify Status
    console.log("\n--- Verifying Status Endpoint ---");
    try {
        const res = await makeRequest('GET', '/api/status');
        console.log("[Frontend] Status:", res);
    } catch (err) {
        console.error("Error:", err.message);
    }

    // 5. Verify Reports
    console.log("\n--- Verifying Reports ---");
    try {
        const res = await makeRequest('GET', '/api/reports/hourly');
        console.log("[Frontend] Hourly Report (First 2 entries):", res.report ? res.report.slice(0, 2) : res);
    } catch (err) {
        console.error("Error:", err.message);
    }

}

// Wait for server to start roughly
setTimeout(runTest, 2000);
