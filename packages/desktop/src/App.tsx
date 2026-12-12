import { useEffect, useSyncExternalStore } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useBotStore } from '@/stores/useBotStore';
import { useThemeStore } from '@/stores/useThemeStore';
import { useLayoutStore } from '@/stores/useLayoutStore';
import TitleBar from '@/components/TitleBar';
import Sidebar from '@/components/Sidebar';
import PlayerBar from '@/components/PlayerBar';
import ChatPanel from '@/components/ChatPanel';
import VoiceChannelModal from '@/components/VoiceChannelModal';
import VideoPreview from '@/components/VideoPreview';
import ToastContainer from '@/components/ToastContainer';
import DashboardPage from '@/pages/DashboardPage';
import QueuePage from '@/pages/QueuePage';
import SearchPage from '@/pages/SearchPage';
import LibraryPage from '@/pages/LibraryPage';
import PlaylistDetailPage from '@/pages/PlaylistDetailPage';
import SettingsPage from '@/pages/SettingsPage';
import CommandLogsPage from '@/pages/CommandLogsPage';
import LogsPage from '@/pages/LogsPage';
import AuthCallbackPage from '@/pages/AuthCallbackPage';
import { registerDeepLinkAuth, updaterPlatform, botProcess, platform } from '@/platform';
import { toast } from '@/stores/useToastStore';
import { MessageSquare } from 'lucide-react';

const compactWindow = window.matchMedia('(max-width: 850px)');
function subscribeToWidth(callback: () => void) {
  compactWindow.addEventListener('change', callback);
  return () => compactWindow.removeEventListener('change', callback);
}

export default function App() {
  const compact = useSyncExternalStore(subscribeToWidth, () => compactWindow.matches);
  const pendingPlay = useBotStore((s) => s.pendingPlay);
  const setPendingPlay = useBotStore((s) => s.setPendingPlay);
  const pendingPlaylistPlay = useBotStore((s) => s.pendingPlaylistPlay);
  const setPendingPlaylistPlay = useBotStore((s) => s.setPendingPlaylistPlay);
  const playWithVoiceChannel = useBotStore((s) => s.playWithVoiceChannel);
  const restoreBotConnection = useBotStore((s) => s.restoreBotConnection);
  const appendLocalBotLog = useBotStore((s) => s.appendLocalBotLog);
  const initSystemListener = useThemeStore((s) => s.initSystemListener);
  const sidebarCollapsed = useLayoutStore((s) => s.sidebarCollapsed);
  const chatOpen = useLayoutStore((s) => s.chatOpen);
  const toggleChat = useLayoutStore((s) => s.toggleChat);
  const connected = useBotStore((s) => s.connection.connected);

  // Initialize theme system-preference listener
  useEffect(() => {
    initSystemListener();
  }, [initSystemListener]);

  // Attempt to restore a previous bot connection (non-blocking)
  useEffect(() => {
    restoreBotConnection();
  }, [restoreBotConnection]);

  // Check for an app update on startup (no-op in browser mode)
  useEffect(() => {
    updaterPlatform.checkForUpdate().then((update) => {
      if (!update) return;
      toast.info(`Update v${update.version} available`, {
        label: 'Install & Restart',
        onClick: async () => {
          await updaterPlatform.downloadAndInstall();
          await updaterPlatform.relaunch();
        },
      });
    });
  }, []);

  // Local bot sidecar log/crash streams. No-op in browser mode.
  useEffect(() => {
    let unlistenLog: (() => void) | null = null;
    let unlistenCrash: (() => void) | null = null;
    (async () => {
      unlistenLog = await botProcess.onLog(appendLocalBotLog);
      unlistenCrash = await botProcess.onCrash((message) => toast.error(`Local bot crashed: ${message}`));
    })();
    return () => {
      unlistenLog?.();
      unlistenCrash?.();
    };
  }, [appendLocalBotLog]);

  // Tauri deep-link auth listener. No-op in browser mode (web uses the
  // `/auth/callback` route below to pick the token out of the URL).
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    (async () => {
      unlisten = await registerDeepLinkAuth((token) => {
        useBotStore.getState().connectToBot(token);
      });
    })();
    return () => {
      unlisten?.();
    };
  }, []);

  // App always opens directly - no login or server selection gates
  return (
    <div
      className={`app-shell flex h-dvh flex-col overflow-hidden bg-[var(--background)] ${platform.showCustomTitlebar ? 'native' : ''}`}
    >
      {platform.showCustomTitlebar && <TitleBar />}
      <div className={`flex flex-1 overflow-hidden ${platform.showCustomTitlebar ? 'pt-9' : 'pt-0'}`}>
        <Sidebar compact={compact} />
        <main
          className="flex-1 overflow-y-auto transition-all duration-300 ease-in-out"
          style={{
            marginLeft: compact || sidebarCollapsed ? 60 : 220,
            marginRight: chatOpen && !compact ? 360 : 0,
          }}
        >
          <div
            className="mx-auto max-w-[1450px] p-3 sm:p-6 lg:p-8"
            style={{ paddingBottom: 'calc(var(--player-height) + 2.5rem)' }}
          >
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/queue" element={<QueuePage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/library/playlist/:id" element={<PlaylistDetailPage />} />
              <Route path="/command-logs" element={<CommandLogsPage />} />
              <Route path="/logs" element={<LogsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </div>
        </main>
        <ChatPanel />

        {/* Chat toggle button (floating, right edge) */}
        {!chatOpen && (
          <button
            onClick={toggleChat}
            title="Open chat"
            className="fixed right-4 z-50 flex h-10 w-10 items-center justify-center rounded-full shadow-lg transition-all hover:scale-105 active:scale-95"
            style={{
              bottom: 'calc(var(--player-height) + 1rem)',
              background: connected ? 'var(--gradient-accent)' : 'var(--glass-bg-heavy)',
              border: connected ? undefined : '1px solid var(--glass-border-heavy)',
              color: connected ? 'var(--btn-primary-fg)' : 'var(--text-faint)',
              boxShadow: connected ? '0 4px 14px var(--accent-shadow)' : 'var(--shadow-card)',
            }}
          >
            <MessageSquare size={18} />
          </button>
        )}
      </div>
      <PlayerBar />
      <VideoPreview />
      <VoiceChannelModal
        open={!!pendingPlay || !!pendingPlaylistPlay}
        onClose={() => {
          setPendingPlay(null);
          setPendingPlaylistPlay(null);
        }}
        onSelect={playWithVoiceChannel}
      />
      <ToastContainer />
    </div>
  );
}
