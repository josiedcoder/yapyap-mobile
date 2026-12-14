import { useState } from 'react';
import { Alert } from 'react-native';

import { api, errorMessage } from './api';
import { haptics } from './haptics';
import { useSession } from './session';
import type { Person } from './types';

/**
 * Follow buttons for a list of people. `on(id, fromServer)` gives the state to show:
 * what the person tapped, else what the server said.
 */
export function useFollows() {
  const { requireAuth, refreshMe } = useSession();
  const [flip, setFlip] = useState<Record<string, boolean>>({});
  const on = (id: string, fromServer = false) => flip[id] ?? fromServer;
  const toggle = async (p: Person, fromServer = false) => {
    if (!requireAuth(`follow ${p.name}`)) return;
    const was = on(p.id, fromServer);
    haptics.tap();
    setFlip((f) => ({ ...f, [p.id]: !was }));
    try {
      await api(`/users/${p.id}/follow`, { method: was ? 'DELETE' : 'POST' });
      void refreshMe();
    } catch (e) {
      setFlip((f) => ({ ...f, [p.id]: was }));
      Alert.alert('Follow', errorMessage(e));
    }
  };
  return { on, toggle };
}
