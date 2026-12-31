import { useCallback, useEffect, useRef, useState } from 'react';
import mqtt, { type MqttClient } from 'mqtt';
import type { ConnectionStatus, Deck, PeerMessage, PlayerRole } from '../types';
import { generateRoomCode, sanitizeRoomCode } from '../utils/roomCode';

interface UsePeerGameOptions {
  onMessage: (msg: PeerMessage) => void;
  onPeerConnected?: (role: PlayerRole) => void;
  onPeerDisconnected?: () => void;
}

const BROKER_URL = 'wss://broker.emqx.io:8084/mqtt';
const FALLBACK_BROKER_URL = 'wss://broker.hivemq.com:8884/mqtt';
const APP_SALT = 'whosthat-cozy-v2:';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveTopicAndKey(roomCode: string): Promise<{
  topicBase: string;
  cryptoKey: CryptoKey | null;
}> {
  const normalized = sanitizeRoomCode(roomCode);
  const seed = textEncoder.encode(`${APP_SALT}${normalized}`);

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', seed);
    const hex = Array.from(new Uint8Array(digest))
      .slice(0, 12)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      digest,
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt']
    );
    return { topicBase: `whosthat-v2/${hex}`, cryptoKey };
  }

  // Fallback for non-secure http:// LAN previews (GitHub Pages is always HTTPS)
  return { topicBase: `whosthat-v2/room-${normalized.toLowerCase()}`, cryptoKey: null };
}

async function encryptPayload(data: string, key: CryptoKey | null): Promise<string> {
  if (!key) return JSON.stringify({ p: data });
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = textEncoder.encode(data);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return JSON.stringify({
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipher)),
  });
}

async function decryptPayload(raw: string, key: CryptoKey | null): Promise<string | null> {
  try {
    const parsed = JSON.parse(raw) as { iv?: string; ct?: string; p?: string };
    if (!key) return typeof parsed.p === 'string' ? parsed.p : null;
    if (!parsed.iv || !parsed.ct) return null;
    const iv = base64ToBytes(parsed.iv);
    const ct = base64ToBytes(parsed.ct);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, ct as BufferSource);
    return textDecoder.decode(plain);
  } catch {
    return null;
  }
}

/**
 * Encrypted WebSocket relay (MQTT over TLS) so two players connect reliably
 * across ANY network (mobile 4G/5G, strict Wi-Fi, VPNs, iOS Safari <-> desktop)
 * with zero WebRTC NAT/ICE/TURN failures.
 */
export function usePeerGame({
  onMessage,
  onPeerConnected,
  onPeerDisconnected,
}: UsePeerGameOptions) {
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [roomCode, setRoomCode] = useState<string>('');
  const [role, setRole] = useState<PlayerRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [syncProgress, setSyncProgress] = useState<{ sent: number; total: number } | null>(null);

  const clientRef = useRef<MqttClient | null>(null);
  const topicBaseRef = useRef<string>('');
  const pubTopicRef = useRef<string>('');
  const keyRef = useRef<CryptoKey | null>(null);
  const roleRef = useRef<PlayerRole | null>(null);
  const isManualCloseRef = useRef(false);
  const isConnectedToPeerRef = useRef(false);
  const lastSeenRef = useRef<number>(0);
  const joinedAtRef = useRef<number>(0);
  const heartbeatRef = useRef<number | null>(null);
  const publishChainRef = useRef<Promise<void>>(Promise.resolve());
  const sessionIdRef = useRef<number>(0);

  const onMessageRef = useRef(onMessage);
  const onPeerConnectedRef = useRef(onPeerConnected);
  const onPeerDisconnectedRef = useRef(onPeerDisconnected);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    onPeerConnectedRef.current = onPeerConnected;
  }, [onPeerConnected]);

  useEffect(() => {
    onPeerDisconnectedRef.current = onPeerDisconnected;
  }, [onPeerDisconnected]);

  const stopHeartbeat = useCallback(() => {
    if (heartbeatRef.current !== null) {
      window.clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
  }, []);

  const cleanup = useCallback(() => {
    isManualCloseRef.current = true;
    sessionIdRef.current += 1;
    stopHeartbeat();
    isConnectedToPeerRef.current = false;
    lastSeenRef.current = 0;
    if (clientRef.current) {
      try {
        clientRef.current.end(true);
      } catch {
        // ignore
      }
      clientRef.current = null;
    }
    topicBaseRef.current = '';
    pubTopicRef.current = '';
    keyRef.current = null;
    roleRef.current = null;
    publishChainRef.current = Promise.resolve();
    setLatencyMs(null);
    setSyncProgress(null);
  }, [stopHeartbeat]);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  const publishRaw = useCallback((msg: PeerMessage | { type: 'LEAVE'; role: PlayerRole }): boolean => {
    const client = clientRef.current;
    const topic = pubTopicRef.current;
    if (!client || !topic) return false;
    const key = keyRef.current;
    const session = sessionIdRef.current;
    const serialized = JSON.stringify(msg);

    // Serialize encryption + publish so message ordering (e.g. DECK_META -> DECK_IMAGE) is preserved
    publishChainRef.current = publishChainRef.current
      .then(async () => {
        if (session !== sessionIdRef.current || !clientRef.current) return;
        const encrypted = await encryptPayload(serialized, key);
        if (session !== sessionIdRef.current || !clientRef.current) return;
        clientRef.current.publish(topic, encrypted, { qos: 1 });
      })
      .catch(() => {
        // ignore transient errors; mqtt.js auto-retries on reconnect
      });

    return true;
  }, []);

  const send = useCallback(
    (msg: PeerMessage): boolean => publishRaw(msg),
    [publishRaw]
  );

  const connectRoom = useCallback(
    async (myRole: PlayerRole, rawCode: string, brokerUrl = BROKER_URL, fallbackAttempted = false) => {
      const code = sanitizeRoomCode(rawCode);
      cleanup();
      isManualCloseRef.current = false;
      const mySession = sessionIdRef.current;

      setError(null);
      setRole(myRole);
      roleRef.current = myRole;
      setRoomCode(code);
      setStatus(myRole === 'host' ? 'creating' : 'connecting');
      joinedAtRef.current = Date.now();

      const { topicBase, cryptoKey } = await deriveTopicAndKey(code);
      if (mySession !== sessionIdRef.current) return;

      const subTopic = `${topicBase}/${myRole === 'host' ? 'to-host' : 'to-guest'}`;
      const pubTopic = `${topicBase}/${myRole === 'host' ? 'to-guest' : 'to-host'}`;
      topicBaseRef.current = topicBase;
      pubTopicRef.current = pubTopic;
      keyRef.current = cryptoKey;

      const clientId = `wt_${myRole}_${Math.random().toString(36).slice(2, 10)}`;
      const client = mqtt.connect(brokerUrl, {
        clientId,
        clean: true,
        connectTimeout: 7000,
        reconnectPeriod: 1500,
        keepalive: 25,
      });
      clientRef.current = client;

      let brokerConnectedOnce = false;
      const fallbackTimer = window.setTimeout(() => {
        if (
          mySession === sessionIdRef.current &&
          !brokerConnectedOnce &&
          !fallbackAttempted &&
          !isManualCloseRef.current
        ) {
          connectRoom(myRole, code, FALLBACK_BROKER_URL, true);
        }
      }, 6000);

      const markPeerAlive = () => {
        lastSeenRef.current = Date.now();
        if (!isConnectedToPeerRef.current) {
          isConnectedToPeerRef.current = true;
          setStatus('connected');
          setError(null);
          onPeerConnectedRef.current?.(myRole);
        }
      };

      const startHeartbeatLoop = () => {
        stopHeartbeat();
        heartbeatRef.current = window.setInterval(() => {
          if (mySession !== sessionIdRef.current || isManualCloseRef.current) return;
          if (!client.connected) return;

          publishRaw({ type: 'PING', ts: Date.now() });

          const now = Date.now();
          if (isConnectedToPeerRef.current && now - lastSeenRef.current > 15000) {
            isConnectedToPeerRef.current = false;
            setStatus(myRole === 'host' ? 'waiting' : 'reconnecting');
            setLatencyMs(null);
            onPeerDisconnectedRef.current?.();
          } else if (
            !isConnectedToPeerRef.current &&
            myRole === 'guest' &&
            now - joinedAtRef.current > 12000
          ) {
            setError(
              `Still looking for room "${code}". Make sure the host has it open and the code matches.`
            );
          }
        }, 2500);
      };

      client.on('connect', () => {
        if (mySession !== sessionIdRef.current || isManualCloseRef.current) return;
        brokerConnectedOnce = true;
        window.clearTimeout(fallbackTimer);

        client.subscribe(subTopic, { qos: 1 }, (err) => {
          if (mySession !== sessionIdRef.current || isManualCloseRef.current) return;
          if (err) {
            setError('Could not subscribe to the room channel. Please tap Try Again.');
            setStatus('error');
            return;
          }
          if (!isConnectedToPeerRef.current) {
            setStatus(myRole === 'host' ? 'waiting' : 'connecting');
          }
          setError(null);
          // Immediately announce presence
          publishRaw({ type: 'PING', ts: Date.now() });
          startHeartbeatLoop();
        });
      });

      client.on('message', async (topic, payloadBuf) => {
        if (topic !== subTopic || mySession !== sessionIdRef.current || isManualCloseRef.current) {
          return;
        }
        const plain = await decryptPayload(payloadBuf.toString(), keyRef.current);
        if (!plain || mySession !== sessionIdRef.current || isManualCloseRef.current) return;

        let msg: (PeerMessage | { type: 'LEAVE'; role: PlayerRole });
        try {
          msg = JSON.parse(plain);
        } catch {
          return;
        }
        if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

        if (msg.type === 'LEAVE') {
          if (isConnectedToPeerRef.current) {
            isConnectedToPeerRef.current = false;
            setLatencyMs(null);
            setStatus(myRole === 'host' ? 'waiting' : 'disconnected');
            onPeerDisconnectedRef.current?.();
          }
          return;
        }

        markPeerAlive();

        if (msg.type === 'PING') {
          publishRaw({ type: 'PONG', ts: msg.ts });
          return;
        }
        if (msg.type === 'PONG') {
          setLatencyMs(Math.max(1, Date.now() - msg.ts));
          return;
        }

        onMessageRef.current(msg);
      });

      client.on('reconnect', () => {
        if (mySession !== sessionIdRef.current || isManualCloseRef.current) return;
        setStatus('reconnecting');
      });

      client.on('offline', () => {
        if (mySession !== sessionIdRef.current || isManualCloseRef.current) return;
        if (brokerConnectedOnce) {
          setStatus('reconnecting');
        }
      });

      client.on('error', () => {
        if (mySession !== sessionIdRef.current || isManualCloseRef.current) return;
        if (!brokerConnectedOnce && !fallbackAttempted) {
          window.clearTimeout(fallbackTimer);
          connectRoom(myRole, code, FALLBACK_BROKER_URL, true);
          return;
        }
        if (!brokerConnectedOnce) {
          setError('Could not reach the game relay. Check your internet connection and retry.');
          setStatus('error');
        }
      });
    },
    [cleanup, publishRaw, stopHeartbeat]
  );

  // Immediately re-ping when a phone wakes up or tab comes back to foreground
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && clientRef.current && pubTopicRef.current) {
        if (!clientRef.current.connected) {
          clientRef.current.reconnect();
        } else {
          publishRaw({ type: 'PING', ts: Date.now() });
        }
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [publishRaw]);

  const createRoom = useCallback(
    (customCode?: string) => {
      const code = customCode ? sanitizeRoomCode(customCode) : generateRoomCode(5);
      void connectRoom('host', code);
      return code;
    },
    [connectRoom]
  );

  const joinRoom = useCallback(
    (rawCode: string) => {
      const code = sanitizeRoomCode(rawCode);
      if (code.length < 3) {
        setError('Please enter a valid room code.');
        return;
      }
      void connectRoom('guest', code);
    },
    [connectRoom]
  );

  const leaveRoom = useCallback(() => {
    if (roleRef.current && clientRef.current?.connected) {
      publishRaw({ type: 'LEAVE', role: roleRef.current });
    }
    window.setTimeout(() => {
      cleanup();
      setStatus('idle');
      setRoomCode('');
      setRole(null);
      setError(null);
    }, 60);
  }, [cleanup, publishRaw]);

  const sendDeck = useCallback(
    async (deck: Deck) => {
      if (!clientRef.current || !pubTopicRef.current) return;

      const cardsWithImages = deck.cards.filter((c) => Boolean(c.imageUrl));
      send({
        type: 'DECK_META',
        deckId: deck.id,
        deckName: deck.name,
        cards: deck.cards.map((c) => ({
          id: c.id,
          name: c.name,
          colorIndex: c.colorIndex,
          hasImage: Boolean(c.imageUrl),
        })),
        totalImages: cardsWithImages.length,
      });

      if (cardsWithImages.length === 0) {
        send({ type: 'DECK_SYNC_DONE', deckId: deck.id });
        setSyncProgress(null);
        return;
      }

      setSyncProgress({ sent: 0, total: cardsWithImages.length });
      for (let i = 0; i < cardsWithImages.length; i++) {
        const card = cardsWithImages[i];
        if (!clientRef.current || !pubTopicRef.current) break;
        send({
          type: 'DECK_IMAGE',
          deckId: deck.id,
          cardId: card.id,
          imageUrl: card.imageUrl!,
        });
        setSyncProgress({ sent: i + 1, total: cardsWithImages.length });
        await new Promise((r) => window.setTimeout(r, 40));
      }

      send({ type: 'DECK_SYNC_DONE', deckId: deck.id });
      window.setTimeout(() => setSyncProgress(null), 500);
    },
    [send]
  );

  return {
    status,
    roomCode,
    role,
    error,
    latencyMs,
    syncProgress,
    createRoom,
    joinRoom,
    leaveRoom,
    send,
    sendDeck,
  };
}
