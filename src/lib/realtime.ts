import { useEffect, useEffectEvent } from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_URL, currentTokens, loadTokens, onTokens } from './api';

// One Socket.IO connection for the app. Guests connect too (live chat and gifts);
// signed in, the access token rides along so the server can send messages,
// notifications and wallet changes. Rooms are rejoined after every reconnect.

let socket: Socket | null = null;
const lives = new Set<string>();
const houses = new Set<string>();

export function getSocket() {
  if (!socket) {
    socket = io(API_URL, {
      transports: ['websocket'],
      auth: (cb) => cb({ token: currentTokens()?.accessToken }),
      reconnectionDelayMax: 5000,
    });
    socket.on('connect', () => {
      lives.forEach((id) => socket!.emit('live:join', id));
      houses.forEach((id) => socket!.emit('house:join', id));
    });
    socket.on('connect_error', () => {
      // An expired token: the API client refreshes it on the next call; try again shortly.
      setTimeout(() => socket?.connect(), 3000);
    });
    void loadTokens().then(() => socket!.connect());
    onTokens(() => {
      socket?.disconnect();
      socket?.connect();
    });
  }
  return socket;
}

export function joinLive(id: string) {
  lives.add(id);
  getSocket().emit('live:join', id);
  return () => {
    lives.delete(id);
    getSocket().emit('live:leave', id);
  };
}

export function joinHouse(uuid: string) {
  houses.add(uuid);
  getSocket().emit('house:join', uuid);
  return () => {
    houses.delete(uuid);
    getSocket().emit('house:leave', uuid);
  };
}

/** Listens to one event while the component is mounted. */
export function useSocketEvent<T = unknown>(event: string, handler: (payload: T) => void) {
  const onEvent = useEffectEvent(handler);
  useEffect(() => {
    const s = getSocket();
    const listener = (payload: T) => onEvent(payload);
    s.on(event, listener);
    return () => {
      s.off(event, listener);
    };
  }, [event]);
}
