import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, User, Loader2 } from 'lucide-react';
import { FRANCHISES } from '../data/franchises';
import { subscribeRoom } from '../lib/database';
import { AuctionRoom, Player } from '../types/auction';
import { LobbyView } from '../components/room/LobbyView';
import { RetentionView } from '../components/room/RetentionView';
import { AuctionStageView } from '../components/room/AuctionStageView';
import { TradeWindowView } from '../components/room/TradeWindowView';
import { ResultsView } from '../components/room/ResultsView';
import { LiveRoomChat } from '../components/room/LiveRoomChat';

interface RoomPageProps {
  username: string;
  onSaveUsername: (name: string) => void;
  players: Player[];
}

export const RoomPage: React.FC<RoomPageProps> = ({
  username,
  onSaveUsername,
  players,
}) => {
  const { code = '' } = useParams<{ code: string }>();
  const [room, setRoom] = useState<AuctionRoom | null>(null);
  const [loading, setLoading] = useState(true);
  const [nameInput, setNameInput] = useState('');

  useEffect(() => {
    if (!code) return;
    setLoading(true);
    const unsub = subscribeRoom(code, (data) => {
      setRoom(data);
      setLoading(false);
    });
    return () => unsub();
  }, [code]);

  // Prompt for username if user landed directly on /room/:code
  if (!username) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-card gold-glow rounded-2xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <User className="h-6 w-6" />
          </div>
          <h1 className="font-broadcast text-2xl font-bold text-white">
            JOINING ROOM #{code.toUpperCase()}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Enter your Manager Username to enter the War Room.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (nameInput.trim().length >= 2) {
                onSaveUsername(nameInput.trim());
              }
            }}
            className="mt-5 space-y-3"
          >
            <input
              type="text"
              maxLength={20}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Manager Username"
              className="w-full rounded-xl border border-[#1E293B] bg-[#0B1120] px-4 py-3 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-[#0B1120] hover:bg-amber-400"
            >
              Enter War Room
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
        <p className="text-sm">Connecting to Room #{code.toUpperCase()}...</p>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="glass-card rounded-2xl p-8">
          <h2 className="font-broadcast text-2xl font-bold text-white">
            Room #{code.toUpperCase()} Not Found
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Double check the 6-character code or create a new room from Home.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-[#0B1120]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const isHost = room.host === username;
  const myTeamId =
    FRANCHISES.find((f) => room.teams?.[f.id]?.owner === username)?.id ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {room.stage === 'lobby' && (
        <LobbyView
          room={room}
          username={username}
          isHost={isHost}
          players={players}
        />
      )}
      {room.stage === 'retention' && (
        <RetentionView
          room={room}
          myTeamId={myTeamId}
          isHost={isHost}
          players={players}
        />
      )}
      {room.stage === 'auction' && (
        <AuctionStageView
          room={room}
          username={username}
          myTeamId={myTeamId}
          isHost={isHost}
          players={players}
        />
      )}
      {room.stage === 'trade' && (
        <TradeWindowView room={room} myTeamId={myTeamId} isHost={isHost} />
      )}
      {room.stage === 'results' && (
        <ResultsView
          room={room}
          username={username}
          myTeamId={myTeamId}
          isHost={isHost}
          players={players}
        />
      )}
      <LiveRoomChat room={room} username={username} myTeamId={myTeamId} />
    </div>
  );
};
