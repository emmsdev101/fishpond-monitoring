# Fishpond Water Level Monitoring API

Node.js Express API for monitoring fishpond water levels and controlling a water pump.

## Installation

1.  Navigate to the project directory:
    ```bash
    cd d:/Arduino/backends/FishpondWaterLevelMonitoring
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```

## Usage

Start the server:
```bash
node server.js
```
The server runs on port 3000 by default.

## API Endpoints

### Arduino Communication

-   **POST /api/data**
    -   Used by Arduino to send sensor data and receive commands.
    -   Body: `{ "waterLevel": number, "pumpStatus": "ON"|"OFF" }`
    -   Response: `{ "command": "ON"|"OFF"|null }`

### Frontend / User

-   **GET /api/status**
    -   Get the latest water level and pump status.
-   **POST /api/command**
    -   Send a command to turn the pump ON or OFF.
    -   Body: `{ "action": "ON"|"OFF" }`
-   **GET /api/reports/hourly?date=YYYY-MM-DD**
    -   Get hourly average water levels for a specific date.
-   **GET /api/reports/daily?start=YYYY-MM-DD&end=YYYY-MM-DD**
    -   Get daily average water levels for a date range.

## Logging

Data is logged to `logs/YYYY-MM-DD.json` files daily.
