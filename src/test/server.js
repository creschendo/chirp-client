// One MSW server for every test file. Tests add the handlers they need with server.use(...); they are reset after each
// test (see setup.js). A request with no handler fails the test, so nothing silently hits a real network.
import { setupServer } from 'msw/node';

// Matches VITE_API_URL in vite.config.js's test block.
export const API = 'http://api.test';

export const server = setupServer();
