const express = require('express');
const router = express.Router();
const logger = require('../utils/logger');
const moment = require('moment');

// In-memory state
let currentStatus = {
    waterLevel: 0,
    pumpStatus: "OFF", // "ON" or "OFF"
    lastUpdated: null
};

// Queue for commands to be sent to Arduino
let commandQueue = [];

// --- Arduino Endpoints ---

/**
 * POST /api/data
 * called by Arduino every second.
 * Body: { "waterLevel": number, "pumpStatus": "ON"|"OFF" }
 * Returns: { "command": "ON"|"OFF"|null }
 */
router.post('/data', (req, res) => {
    const { waterLevel, pumpStatus, rawValue } = req.body;

    console.log(`Received data from Arduino: ${JSON.stringify(req.body)}`);

    // Update current status
    currentStatus = {
        waterLevel: parseFloat(waterLevel),
        pumpStatus: pumpStatus == 1 ? "ON" : "OFF",
        lastUpdated: moment().toISOString()
    };

    // Log data (maybe not every second? but user asked for it. 
    // Implementation plan said buffer or just append. Logger handles appending.)
    // To safe space/performance, we could throttle this, but for now let's log every ping as requested or maybe every minute?
    // User said "The data is logged in the json file". 
    // Let's log every time for now to be safe, or maybe check if status changed?
    // Optimization: Log every time might be too much (86400 lines/day).
    // Let's log if it's been more than 1 minute since last log OR if status changed significantly?
    // For simplicity and matching requirements strictly: "The data is logged".
    // I'll stick to logging every request for now, or maybe dampen it.
    // Let's just log it.
    logger.logData({ waterLevel, pumpStatus });

    // Check if there are comma
    // nds to send to Arduino
    let commandToSend = null;
    if (commandQueue.length > 0) {
        commandToSend = commandQueue.shift(); // FIFO
        console.log(`Sending command to Arduino: ${commandToSend}`);
    }

    res.json({ command: commandToSend });
});

// --- Frontend / User Endpoints ---

/**
 * GET /api/status
 * Returns latest status
 */
router.get('/status', (req, res) => {
    res.json(currentStatus);
});

/**
 * POST /api/command
 * Send command to turn pump ON or OFF
 * Body: { "action": "ON" | "OFF" }
 */
router.post('/command', (req, res) => {
    const { action } = req.body;

    if (action !== "ON" && action !== "OFF" && action !== "AUTO") {
        return res.status(400).json({ error: "Invalid action. Use 'ON' or 'OFF' or 'AUTO'." });
    }

    // Add to queue
    commandQueue.push(action);
    console.log(`Command queued: ${action}`);

    res.json({ message: `Command '${action}' queued successfully.`, queueLength: commandQueue.length });
});

// --- Reporting Endpoints ---

/**
 * GET /api/reports/hourly
 * Query: ?date=YYYY-MM-DD
 * Returns hourly average water levels
 */
router.get('/reports/hourly', async (req, res) => {
    const date = req.query.date || moment().format('YYYY-MM-DD');

    try {
        const logs = await logger.getLogsByDate(date);

        // Group by hour
        const hourlyData = {}; // { "00": { sum: 0, count: 0 }, "01": ... }

        logs.forEach(log => {
            const hour = moment(log.timestamp).format('HH');
            if (!hourlyData[hour]) {
                hourlyData[hour] = { sum: 0, count: 0, waterLevelSum: 0 };
            }
            hourlyData[hour].waterLevelSum += parseFloat(log.waterLevel || 0);
            hourlyData[hour].count++;
        });

        // Calculate averages
        const report = Object.keys(hourlyData).sort().map(hour => ({
            hour: `${hour}:00`,
            averageWaterLevel: (hourlyData[hour].waterLevelSum / hourlyData[hour].count).toFixed(2),
            samples: hourlyData[hour].count
        }));

        res.json({ date, report });

    } catch (err) {
        res.status(500).json({ error: "Failed to generate report", details: err.toString() });
    }
});

/**
 * GET /api/reports/daily
 * Query: ?start=YYYY-MM-DD&end=YYYY-MM-DD
 * Returns daily average water levels for a range
 */
router.get('/reports/daily', async (req, res) => {
    const startDate = req.query.start ? moment(req.query.start) : moment().subtract(7, 'days');
    const endDate = req.query.end ? moment(req.query.end) : moment();

    const report = [];
    let current = startDate.clone();

    while (current.isSameOrBefore(endDate, 'day')) {
        const dateStr = current.format('YYYY-MM-DD');
        try {
            const logs = await logger.getLogsByDate(dateStr);
            if (logs.length > 0) {
                const sum = logs.reduce((acc, log) => acc + parseFloat(log.waterLevel || 0), 0);
                const avg = sum / logs.length;
                report.push({
                    date: dateStr,
                    averageWaterLevel: avg.toFixed(2),
                    samples: logs.length
                });
            } else {
                report.push({
                    date: dateStr,
                    averageWaterLevel: 0,
                    samples: 0
                });
            }
        } catch (err) {
            console.error(`Error processing date ${dateStr}:`, err);
            report.push({ date: dateStr, error: "Data unavailable" });
        }
        current.add(1, 'days');
    }

    res.json({ start: startDate.format('YYYY-MM-DD'), end: endDate.format('YYYY-MM-DD'), report });
});

module.exports = router;
