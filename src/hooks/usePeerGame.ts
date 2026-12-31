import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { type DataConnection } from 'peerjs';
import type { ConnectionStatus, Deck, PeerMessage, PlayerRole } from '../types';
import { generateRoomCode, roomCodeToPeerId, sanitizeRoomCode } from '../utils/roomCode';

interface UsePeerGameOptions {
  onMessage: (msg: PeerMessage) => void;
  onPeerConnected?: (role: PlayerRole) => void;
  onPeerDisconnected?: () => void;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:global.stun.twilio.com:3478' },
];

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

  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const pingIntervalRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const onMessageRef = useRef(onMessage);
  const onPeerConnectedRef = useRef(onPeerConnected);
  const onPeerDisconnectedRef = useRef(onPeerDisconnected);
  const isManualCloseRef = useRef(false);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    onPeerConnectedRef.current = onPeerConnected;
  }, [onPeerConnected]);

  useEffect(() => {
    onPeerDisconnectedRef.current = onPeerDisconnected;
  }, [onPeerDisconnected]);

  const stopPing = useCallback(() => {
    if (pingIntervalRef.current !== null) {
      window.clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }
  }, []);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const cleanup = useCallback(() => {
    isManualCloseRef.current = true;
    stopPing();
    clearReconnectTimer();
    if (connRef.current) {
      try {
        connRef.current.close();
      } catch {
        // ignore
      }
      connRef.current = null;
    }
    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch {
        // ignore
      }
      peerRef.current = null;
    }
    setLatencyMs(null);
    setSyncProgress(null);
  }, [clearReconnectTimer, stopPing]);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  const send = useCallback((msg: PeerMessage): boolean => {
    const conn = connRef.current;
    if (!conn || !conn.open) return false;
    try {
      conn.send(msg);
      return true;
    } catch {
      return false;
    }
  }, []);

  const startPingLoop = useCallback(() => {
    stopPing();
    pingIntervalRef.current = window.setInterval(() => {
      send({ type: 'PING', ts: Date.now() });
    }, 6000);
  }, [send, stopPing]);

  const attachConnection = useCallback(
    (conn: DataConnection, myRole: PlayerRole) => {
      if (connRef.current && connRef.current !== conn) {
        try {
          connRef.current.close();
        } catch {
          // ignore
        }
      }
      connRef.current = conn;

      const handleOpen = () => {
        setStatus('connected');
        setError(null);
        startPingLoop();
        send({ type: 'PING', ts: Date.now() });
        onPeerConnectedRef.current?.(myRole);
      };

      if (conn.open) {
        handleOpen();
      } else {
        conn.on('open', handleOpen);
      }

      conn.on('data', (raw) => {
        const msg = raw as PeerMessage;
        if (!msg || typeof msg !== 'object' || !('type' in msg)) return;
        if (msg.type === 'PING') {
          send({ type: 'PONG', ts: msg.ts });
          return;
        }
        if (msg.type === 'PONG') {
          setLatencyMs(Math.max(1, Date.now() - msg.ts));
          return;
        }
        onMessageRef.current(msg);
      });

      conn.on('close', () => {
        stopPing();
        setLatencyMs(null);
        if (connRef.current === conn) {
          connRef.current = null;
        }
        if (!isManualCloseRef.current) {
          setStatus(myRole === 'host' ? 'waiting' : 'disconnected');
          onPeerDisconnectedRef.current?.();
        }
      });

      conn.on('error', () => {
        if (!isManualCloseRef.current) {
          setError('Connection hiccup. You can retry joining or check your network.');
        }
      });
    },
    [send, startPingLoop, stopPing]
  );

  const createRoom = useCallback(
    (customCode?: string, retryCount = 0) => {
      cleanup();
      isManualCloseRef.current = false;
      setError(null);
      setRole('host');
      setStatus('creating');

      const code = customCode ? sanitizeRoomCode(customCode) : generateRoomCode(5);
      setRoomCode(code);

      const peer = new Peer(roomCodeToPeerId(code), {
        config: { iceServers: ICE_SERVERS },
        debug: 0,
      });
      peerRef.current = peer;

      peer.on('open', () => {
        setStatus('waiting');
        setError(null);
      });

      peer.on('connection', (conn) => {
        attachConnection(conn, 'host');
      });

      peer.on('disconnected', () => {
        if (!isManualCloseRef.current) {
          setStatus('reconnecting');
          reconnectTimerRef.current = window.setTimeout(() => {
            try {
              peer.reconnect();
            } catch {
              // ignore
            }
          }, 1500);
        }
      });

      peer.on('error', (err) => {
        if (isManualCloseRef.current) return;
        if (err.type === 'unavailable-id' && retryCount < 3 && !customCode) {
          createRoom(undefined, retryCount + 1);
          return;
        }
        if (err.type === 'unavailable-id') {
          setError('That room code is already in use. Try creating a fresh one.');
        } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
          setError('Could not reach the peer signaling server. Check your internet connection and retry.');
        } else {
          setError(`Connection issue (${err.type}). Please try again.`);
        }
        setStatus('error');
      });

      return code;
    },
    [attachConnection, cleanup]
  );

  const joinRoom = useCallback(
    (rawCode: string) => {
      const code = sanitizeRoomCode(rawCode);
      if (code.length < 3) {
        setError('Please enter a valid room code.');
        return;
      }

      cleanup();
      isManualCloseRef.current = false;
      setError(null);
      setRole('guest');
      setRoomCode(code);
      setStatus('connecting');

      const peer = new Peer({
        config: { iceServers: ICE_SERVERS },
        debug: 0,
      });
      peerRef.current = peer;

      const timeoutId = window.setTimeout(() => {
        if (!connRef.current || !connRef.current.open) {
          setError('Could not find that room yet. Make sure the host has the room open and the code matches.');
          setStatus('error');
        }
      }, 15000);

      peer.on('open', () => {
        const conn = peer.connect(roomCodeToPeerId(code), {
          reliable: true,
          serialization: 'json',
        });
        conn.on('open', () => window.clearTimeout(timeoutId));
        attachConnection(conn, 'guest');
      });

      peer.on('disconnected', () => {
        if (!isManualCloseRef.current) {
          setStatus('reconnecting');
          reconnectTimerRef.current = window.setTimeout(() => {
            try {
              peer.reconnect();
            } catch {
              // ignore
            }
          }, 1500);
        }
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeoutId);
        if (isManualCloseRef.current) return;
        if (err.type === 'peer-unavailable') {
          setError(`No active room found for code "${code}". Double-check the code or ask the host to recreate it.`);
        } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
          setError('Network error connecting to the room. Please try again.');
        } else {
          setError(`Could not join (${err.type}). Please try again.`);
        }
        setStatus('error');
      });
    },
    [attachConnection, cleanup]
  );

  const leaveRoom = useCallback(() => {
    cleanup();
    setStatus('idle');
    setRoomCode('');
    setRole(null);
    setError(null);
  }, [cleanup]);

  /**
   * Streams deck metadata first, then each card image individually so large photo decks
   * never choke a single WebRTC DataChannel message.
   */
  const sendDeck = useCallback(
    async (deck: Deck) => {
      const conn = connRef.current;
      if (!conn || !conn.open) return;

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
        if (!connRef.current || !connRef.current.open) break;
        send({
          type: 'DECK_IMAGE',
          deckId: deck.id,
          cardId: card.id,
          imageUrl: card.imageUrl!,
        });
        setSyncProgress({ sent: i + 1, total: cardsWithImages.length });
        // Yield briefly so the DataChannel drains smoothly on mobile connections
        await new Promise((r) => window.setTimeout(r, 25));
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
