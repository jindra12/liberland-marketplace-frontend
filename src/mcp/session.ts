import { createHash } from "crypto";
import { normalizeBackendUrl } from "./backend";
import { MAX_SESSIONS, MAX_SERVERS_PER_SESSION, SESSION_TTL_MS } from "../server/security/constants";
import { getNetworkKey } from "../server/security/rateLimits";
import { verifyBackendAuthorization } from "./authorization";

type Session = { servers: string[]; expiresAt: number; network: string };
/** Least recently used first. */
const sessions = new Map<string, Session>();

const pruneExpiredSessions = (): void => {
    sessions.forEach((session, key) => {
        if (session.expiresAt <= Date.now()) {
            sessions.delete(key);
        }
    });
};

const getSessionKey = (authorization: string): string => createHash("sha256").update(authorization).digest("hex");

/** The current session of a login, which becomes the most recently used one. */
const touchSession = (authorization: string): Session | undefined => {
    pruneExpiredSessions();
    const key = getSessionKey(authorization);
    const session = sessions.get(key);
    if (session) {
        sessions.delete(key);
        sessions.set(key, session);
    }
    return session;
};

/** In a full cache, the client with the most sessions gives up its least recently used one. */
const makeRoomForSession = (): void => {
    if (sessions.size < MAX_SESSIONS) {
        return;
    }
    const keysByNetwork = Map.groupBy(sessions.keys(), (key) => sessions.get(key)?.network);
    const [leastUsed] = Array.from(keysByNetwork.values()).reduce((most, keys) =>
        keys.length > most.length ? keys : most,
    );
    sessions.delete(leastUsed);
};

const getOrCreateSession = (authorization: string, clientKey: string): Session => {
    const existing = touchSession(authorization);
    if (existing) {
        return existing;
    }
    makeRoomForSession();
    const key = getSessionKey(authorization);
    const session = { servers: [], expiresAt: Date.now() + SESSION_TTL_MS, network: getNetworkKey(clientKey) };
    sessions.set(key, session);
    return session;
};

export const addSyndicatedServer = async (
    authorization: string,
    serverUrl: string,
    authServerUrl: string,
    clientKey: string,
): Promise<string[]> => {
    if (!(await verifyBackendAuthorization(authorization, authServerUrl))) {
        throw new Error("A valid authenticated session is required.");
    }
    const normalized = normalizeBackendUrl(serverUrl);
    const session = getOrCreateSession(authorization, clientKey);
    if (!session.servers.includes(normalized) && session.servers.length >= MAX_SERVERS_PER_SESSION) {
        throw new Error(`A session can contain at most ${MAX_SERVERS_PER_SESSION} backends.`);
    }
    if (!session.servers.includes(normalized)) {
        session.servers.push(normalized);
    }
    return session.servers;
};

export const removeSyndicatedServer = (authorization: string, serverUrl: string): string[] => {
    const session = touchSession(authorization);
    if (!session) {
        return [];
    }
    const normalized = normalizeBackendUrl(serverUrl);
    session.servers = session.servers.filter((entry) => entry !== normalized);
    return session.servers;
};

export const listSyndicatedServers = (authorization?: string): string[] => {
    return authorization ? (touchSession(authorization)?.servers ?? []) : [];
};
