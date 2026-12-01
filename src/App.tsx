import React, { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { RoomPage } from './pages/RoomPage';
import { AdminPage } from './pages/AdminPage';
import {
  ensurePlayersSeeded,
  subscribePlayers,
  subscribeProfiles,
} from './lib/database';
import { SEED_PLAYERS } from './data/seedPlayers';
import { Player, UserProfile } from './types/auction';

const USERNAME_KEY = 'auctionwar_username';

export function App() {
  const [username, setUsername] = useState<string>(
    () => localStorage.getItem(USERNAME_KEY) || ''
  );
  const [players, setPlayers] = useState<Player[]>(SEED_PLAYERS);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);

  const handleSaveUsername = (name: string) => {
    const clean = name.trim();
    localStorage.setItem(USERNAME_KEY, clean);
    setUsername(clean);
  };

  const handleChangeUsername = () => {
    const next = window.prompt('Enter new Manager Username:', username);
    if (next && next.trim().length >= 2) {
      handleSaveUsername(next);
    }
  };

  useEffect(() => {
    ensurePlayersSeeded().catch(() => {
      // Fallback to SEED_PLAYERS already in state
    });
    const unsubPlayers = subscribePlayers((list) => {
      if (list.length > 0) setPlayers(list);
    });
    const unsubProfiles = subscribeProfiles((list) => {
      setProfiles(list);
    });
    return () => {
      unsubPlayers();
      unsubProfiles();
    };
  }, []);

  return (
    <BrowserRouter>
      <div className="min-h-screen w-full overflow-x-hidden bg-[#0B1120] text-slate-100 flex flex-col">
        <Navbar username={username} onChangeUsername={handleChangeUsername} />
        <main className="flex-1">
          <Routes>
            <Route
              path="/"
              element={
                <HomePage
                  username={username}
                  onSaveUsername={handleSaveUsername}
                  profiles={profiles}
                />
              }
            />
            <Route
              path="/room/:code"
              element={
                <RoomPage
                  username={username}
                  onSaveUsername={handleSaveUsername}
                  players={players}
                />
              }
            />
            <Route path="/admin" element={<AdminPage players={players} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
