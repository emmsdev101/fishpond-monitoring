const fs = require('fs');
const path = require('path');
const moment = require('moment');

const LOG_DIR = path.join(__dirname, '../logs');

// Ensure log directory exists
if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
}

/**
 * Logs data to a daily JSON file.
 * Appends the data as a new line to avoid reading/writing the whole file.
 * Each line is a valid JSON object.
 * @param {Object} data - The data to log.
 */
const logData = (data) => {
    const dateStr = moment().format('YYYY-MM-DD');
    const logFile = path.join(LOG_DIR, `${dateStr}.json`);

    const logEntry = {
        timestamp: moment().toISOString(),
        ...data
    };

    const logString = JSON.stringify(logEntry) + '\n';

    fs.appendFile(logFile, logString, (err) => {
        if (err) {
            console.error('Error writing to log file:', err);
        }
    });
};

/**
 * Reads logs for a specific date.
 * Since we append line by line, we need to read line by line and parse.
 * @param {string} dateStr - YYYY-MM-DD
 * @returns {Promise<Array>} - Array of log objects.
 */
const getLogsByDate = (dateStr) => {
    return new Promise((resolve, reject) => {
        const logFile = path.join(LOG_DIR, `${dateStr}.json`);

        if (!fs.existsSync(logFile)) {
            return resolve([]);
        }

        fs.readFile(logFile, 'utf8', (err, data) => {
            if (err) {
                return reject(err);
            }

            try {
                // Split by newline and parse each line
                // Filter out empty lines
                const logs = data.split('\n')
                    .filter(line => line.trim() !== '')
                    .map(line => JSON.parse(line));
                resolve(logs);
            } catch (parseError) {
                console.error('Error parsing log file:', parseError);
                // Return what we can, or empty array? 
                // Let's try to recover valid lines if possible, but for now reject or return empty
                reject(parseError);
            }
        });
    });
};

module.exports = {
    logData,
    getLogsByDate
};
