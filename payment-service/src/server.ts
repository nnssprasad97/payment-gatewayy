// Initialize OpenTelemetry first (before any other imports)
import './config/tracing';

import app from './app';
import { logger } from './utils/logger';

const PORT = process.env.PORT || 8000;

app.listen(PORT, () => {
    logger.info(`Payment service running on port ${PORT}`);
});
