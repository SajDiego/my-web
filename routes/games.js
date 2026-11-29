const express = require('express');
const router = express.Router();
const https = require('https');

// ─── Configuración por juego ───────────────────────────────────────────────
const defaultExtract = (data) => ({ nickname: data?.data?.username });

const GAMES = [
    {
        codes: ['honor-of-kings', 'hok'],
        path: (id) => `/honor-of-kings/${id}`,
    },
    {
        codes: ['pubg', 'pubgm'],
        path: (id) => `/pubgm-global/${id}`,
    },
    {
        codes: ['genshin'],
        path: (id, server) => `/genshin/${id}/${server}`,
        needsServer: true,
    },
    {
        codes: ['blood-strike', 'bloodstrike'],
        path: (id) => `/blood-strike/${id}`,
    },
    {
        codes: ['freefire', 'ff', 'garena'],
        path: (id) => `/ff-global/${id}`,
    },
    {
        codes: ['freefire-id', 'ff-id'],
        path: (id) => `/free-fire/${id}`,
    },
    {
        codes: ['mobile-legends', 'mlbb', 'ml'],
        path: (id, server) => `/mobile-legends/${id}/${server}`,
        needsServer: true,
        extract: (data) => ({
            nickname: data?.data?.username,
            region: data?.data?.region || null,
        }),
    },
];

const GAME_CONFIG = Object.fromEntries(
    GAMES.flatMap(({ codes, needsServer = false, extract = defaultExtract, path }) =>
        codes.map((code) => [code, { path, needsServer, extract }])
    )
);

// funcion de obtension de id
function fetchGamePlayer(apiPath) {
    return new Promise((resolve, reject) => {
        const options = {
            method: 'GET',
            hostname: 'id-game-checker.p.rapidapi.com',
            port: null,
            path: apiPath,
            headers: {
                'x-rapidapi-key': process.env.RAPIDAPI_KEY,
                'x-rapidapi-host': 'id-game-checker.p.rapidapi.com',
                'Content-Type': 'application/json',
            },
        };

        const req = https.request(options, (res) => {
            const chunks = [];
            res.on('data', (chunk) => chunks.push(chunk));
            res.on('end', () => {
                try {
                    const data = JSON.parse(Buffer.concat(chunks).toString());
                    resolve({ status: res.statusCode, data });
                } catch {
                    reject(new Error('Error al parsear respuesta de la API'));
                }
            });
        });

        req.on('error', reject);
        req.end();
    });
}

function sendUnverified(res, statusCode, error) {
    return res.status(statusCode).json({
        error,
        unverified: true,
        message: 'No pudimos verificar tu ID. Podés agregarlo al carrito sin verificar.',
    });
}

// ─── Ruta POST /valida jugador
router.post('/validate-player', async (req, res) => {
    const { code, playerId, serverId } = req.body;

    if (!playerId) {
        return res.status(400).json({ error: 'Falta el parámetro playerId' });
    }

    const config = GAME_CONFIG[(code || '').toLowerCase()];
    if (!config) {
        return sendUnverified(res, 400, 'Juego no soportado');
    }

    if (config.needsServer && !serverId) {
        return res.status(400).json({ error: 'Falta el parámetro serverId para este juego' });
    }

    try {
        const apiPath = config.path(playerId, serverId);
        const { status, data } = await fetchGamePlayer(apiPath);

        console.log(`[validate-player] ${code} | path: ${apiPath} | status: ${status} | respuesta:`, JSON.stringify(data));

        if (status === 200 && data?.error === false) {
            const extracted = config.extract(data);
            if (extracted?.nickname) {
                return res.json({
                    nickname: extracted.nickname,
                    ...(extracted.region ? { region: extracted.region } : {}),
                });
            }
            return sendUnverified(res, 400, 'ID inválido o jugador no encontrado');
        }

        return sendUnverified(res, 400, 'ID o servidor inválido');
    } catch (error) {
        console.error('Error validando jugador:', error);
        return sendUnverified(res, 500, 'Error interno validando jugador');
    }
});

module.exports = router;
