import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { AvatarId, Cheer, Difficulty, GameId, SquadRoom } from '../types';

export interface SquadPlayer {
  id: string;
  name: string;
  avatar: AvatarId;
  level: number;
}

interface Ack {
  ok: boolean;
  error?: string;
  room?: SquadRoom;
}

function normalizeRoom(raw: unknown): SquadRoom | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<SquadRoom>;
  if (typeof value.code !== 'string' || !Array.isArray(value.members)) return null;
  return value as SquadRoom;
}

function request(socket: Socket | null, event: string, payload: unknown, timeoutMs = 6000): Promise<Ack> {
  return new Promise((resolve) => {
    if (!socket || !socket.connected) {
      resolve({ ok: false, error: 'The live squad server is not connected. Wait a moment and try again.' });
      return;
    }
    socket.timeout(timeoutMs).emit(event, payload, (error: Error | null, response: Ack) => {
      if (error) {
        resolve({ ok: false, error: 'The squad server did not answer. Try again.' });
      } else {
        resolve(response && typeof response === 'object' ? response : { ok: false, error: 'Unexpected server response.' });
      }
    });
  });
}

export function useSquad(player: SquadPlayer | null) {
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<SquadRoom | null>(null);
  const [cheers, setCheers] = useState<Cheer[]>([]);
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const playerRef = useRef<SquadPlayer | null>(player);
  const joinedCodeRef = useRef<string | null>(null);
  const roomRef = useRef<SquadRoom | null>(null);

  useEffect(() => {
    playerRef.current = player;
  }, [player]);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    const socket = io({ autoConnect: true, reconnection: true });
    socketRef.current = socket;

    const handleConnect = () => {
      setConnected(true);
      const code = joinedCodeRef.current;
      const currentPlayer = playerRef.current;
      if (code && currentPlayer) {
        socket.timeout(6000).emit('room:join', { code, player: currentPlayer }, (err: Error | null, res: Ack) => {
          if (err) return;
          if (res?.ok && res.room) {
            setRoom(res.room);
          } else if (res && !res.ok) {
            joinedCodeRef.current = null;
            setRoom(null);
            setError(res.error ?? 'That squad is no longer open.');
          }
        });
      }
    };

    const handleDisconnect = () => setConnected(false);
    const handleConnectError = () => setConnected(false);
    const handleRoomUpdate = (raw: unknown) => {
      const next = normalizeRoom(raw);
      setRoom(next);
      if (!next) {
        joinedCodeRef.current = null;
      }
    };
    const handleCheer = (cheer: Cheer) => {
      if (!cheer || typeof cheer.text !== 'string' || typeof cheer.name !== 'string') return;
      setCheers((previous) => [...previous.slice(-24), cheer]);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('room:update', handleRoomUpdate);
    socket.on('room:cheer', handleCheer);

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const createRoom = useCallback(async (teamName: string): Promise<Ack> => {
    const currentPlayer = playerRef.current;
    if (!currentPlayer) return { ok: false, error: 'Create a profile first.' };
    setError(null);
    const response = await request(socketRef.current, 'room:create', { teamName, player: currentPlayer });
    if (response.ok && response.room) {
      joinedCodeRef.current = response.room.code;
      setCheers([]);
      setRoom(response.room);
      return response;
    }
    setError(response.error ?? 'Could not create the squad.');
    return response;
  }, []);

  const joinRoom = useCallback(async (code: string): Promise<Ack> => {
    const currentPlayer = playerRef.current;
    if (!currentPlayer) return { ok: false, error: 'Create a profile first.' };
    const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (clean.length < 4) {
      const message = 'Enter a 4-letter squad code.';
      setError(message);
      return { ok: false, error: message };
    }
    setError(null);
    const response = await request(socketRef.current, 'room:join', { code: clean, player: currentPlayer });
    if (response.ok && response.room) {
      joinedCodeRef.current = response.room.code;
      setCheers([]);
      setRoom(response.room);
      return response;
    }
    setError(response.error ?? 'Could not join the squad.');
    return response;
  }, []);

  const leaveRoom = useCallback(async (): Promise<void> => {
    joinedCodeRef.current = null;
    await request(socketRef.current, 'room:leave', {});
    setRoom(null);
    setCheers([]);
    setError(null);
  }, []);

  const selectGame = useCallback(async (gameId: GameId): Promise<void> => {
    setRoom((previous) => (previous ? { ...previous, selectedGameId: gameId } : previous));
    setError(null);
    const response = await request(socketRef.current, 'room:select-game', { gameId });
    if (!response.ok) setError(response.error ?? 'Could not select the game.');
  }, []);

  const selectDifficulty = useCallback(async (difficulty: Difficulty): Promise<void> => {
    setRoom((previous) => (previous ? { ...previous, selectedDifficulty: difficulty } : previous));
    setError(null);
    const response = await request(socketRef.current, 'room:select-difficulty', { difficulty });
    if (!response.ok) setError(response.error ?? 'Could not select the difficulty.');
  }, []);

  const startRound = useCallback(async (gameId?: GameId, difficulty?: Difficulty): Promise<Ack> => {
    setError(null);
    const response = await request(socketRef.current, 'round:start', { gameId, difficulty });
    if (!response.ok) setError(response.error ?? 'Could not start the round.');
    return response;
  }, []);

  const submitScore = useCallback(async (roundId: string, score: number, accuracy: number): Promise<Ack> => {
    const response = await request(socketRef.current, 'round:submit', { roundId, score, accuracy });
    if (!response.ok) setError(response.error ?? 'Could not send your score.');
    return response;
  }, []);

  const finishRound = useCallback(async (): Promise<Ack> => {
    setError(null);
    const response = await request(socketRef.current, 'round:finish', {});
    if (!response.ok) setError(response.error ?? 'Could not end the round.');
    return response;
  }, []);

  const resetRound = useCallback(async (): Promise<Ack> => {
    setError(null);
    const response = await request(socketRef.current, 'round:reset', {});
    if (!response.ok) setError(response.error ?? 'Could not return to the lobby.');
    return response;
  }, []);

  const sendCheer = useCallback((text: string): void => {
    const clean = text.trim().slice(0, 60);
    const socket = socketRef.current;
    if (!clean || !socket || !socket.connected) return;
    socket.emit('room:cheer', { text: clean });
  }, []);

  const clearError = useCallback((): void => setError(null), []);

  return {
    connected,
    room,
    cheers,
    error,
    createRoom,
    joinRoom,
    leaveRoom,
    selectGame,
    selectDifficulty,
    startRound,
    submitScore,
    finishRound,
    resetRound,
    sendCheer,
    clearError,
    rejoinCode: joinedCodeRef.current,
  };
}

export type SquadApi = ReturnType<typeof useSquad>;
