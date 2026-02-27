import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
export default defineConfig({
    plugins: [react()],
    server: {
        port: 5173,
        proxy: {
            '/socket.io': {
                target: 'http://localhost:3001',
                ws: true,
            },
        },
    },
    resolve: {
        alias: {
            '@shasn/shared': path.resolve(__dirname, '../shared/src/index.ts'),
        },
    },
});
//# sourceMappingURL=vite.config.js.map