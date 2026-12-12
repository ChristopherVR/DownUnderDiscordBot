import { useEffect, useCallback, useState } from 'react';
import { useBotStore } from '@/stores/useBotStore';
import type { DashboardGuild, DashboardInstance } from '@/stores/useBotStore';
import { formatTime } from '@/lib/utils';
import {
  Activity,
  AlertTriangle,
  Bot,
  Clock,
  Cpu,
  Globe,
  Hash,
  Headphones,
  LogIn,
  Loader2,
  Monitor,
  Music,
  OctagonX,
  Play,
  Pause,
  Radio,
  RefreshCw,
  Server,
  Trash2,
  Users,
  WifiOff,
  Zap,
  ArrowUpRight,
  Search,
} from 'lucide-react';
import { setApiBaseUrl } from '@/lib/api';
import { isPages, rememberAddress } from '@/lib/botAddress';
import { openExternal, platform } from '@/platform';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

// ---------------------------------------------------------------------------
// Small reusable pieces
// ---------------------------------------------------------------------------

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color = 'text-t-secondary',
  pulse,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
  pulse?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border bg-[var(--surface)] p-3 sm:p-4">
      <div className="flex items-center gap-2">
        <div className="relative">
          <Icon size={16} className={color} />
          {pulse && (
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-spotify-green animate-pulse" />
          )}
        </div>
        <span className="text-xs sm:text-sm font-medium text-t-secondary">{label}</span>
      </div>
      <p className="font-display text-3xl font-bold tracking-tight text-t-primary">{value}</p>
      {sub && <p className="text-[11px] text-t-faint">{sub}</p>}
    </div>
  );
}

function formatUptime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

// ---------------------------------------------------------------------------
// Heartbeat status badge configuration
// ---------------------------------------------------------------------------

const HEARTBEAT_BADGE: Record<string, { label: string; bg: string; text: string; dot?: string; pulse?: boolean }> = {
  healthy: {
    label: 'Healthy',
    bg: 'bg-spotify-green/10',
    text: 'text-spotify-green',
    dot: 'bg-spotify-green',
    pulse: true,
  },
  missed: { label: 'Missed', bg: 'bg-yellow-500/10', text: 'text-yellow-400', dot: 'bg-yellow-400' },
  late: { label: 'Late', bg: 'bg-orange-500/10', text: 'text-orange-400', dot: 'bg-orange-400' },
  timeout: { label: 'Timeout', bg: 'bg-red-500/10', text: 'text-red-400', dot: 'bg-red-400' },
  stale: { label: 'Stale', bg: 'bg-zinc-500/10', text: 'text-zinc-400', dot: 'bg-zinc-400' },
  stopped: { label: 'Stopped', bg: 'bg-red-500/10', text: 'text-red-400', dot: 'bg-red-400' },
};

// ---------------------------------------------------------------------------
// Bot Instance Card
// ---------------------------------------------------------------------------

function InstanceCard({
  instance,
  isThisInstance,
  onForceStop,
  onPing,
}: {
  instance: DashboardInstance;
  isThisInstance: boolean;
  onForceStop?: (instanceId: string) => void;
  onPing?: (instanceId: string) => Promise<{ rttMs: number } | null>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [pingResult, setPingResult] = useState<{ rttMs: number } | 'timeout' | null>(null);
  const shortId = instance.instanceId.slice(0, 8);
  const heartbeatAgo = instance.lastHeartbeat ? Math.round((Date.now() - instance.lastHeartbeat) / 1000) : null;

  const badge = HEARTBEAT_BADGE[instance.heartbeatStatus] ?? HEARTBEAT_BADGE.timeout;
  const canForceStop = !isThisInstance && instance.online && instance.heartbeatStatus !== 'stopped';
  const canPing = instance.online && instance.heartbeatStatus !== 'stopped';

  const handlePing = async () => {
    if (!onPing || pinging) return;
    setPinging(true);
    setPingResult(null);
    try {
      const result = await onPing(instance.instanceId);
      setPingResult(result ?? 'timeout');
    } catch {
      setPingResult('timeout');
    } finally {
      setPinging(false);
      // Auto-clear after 8 seconds
      setTimeout(() => setPingResult(null), 8_000);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-[var(--surface)] p-4 transition-colors hover:border-white/[0.1]"
    >
      {/* Instance header */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06]">
          <Cpu size={16} className={instance.online ? 'text-spotify-green' : 'text-t-faint'} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold text-t-primary">{instance.hostname ?? shortId}</p>
            {isThisInstance && (
              <span className="shrink-0 rounded bg-spotify-green/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-spotify-green">
                This
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-t-faint">
            <span className="flex items-center gap-1">
              <Hash size={10} />
              {shortId}
            </span>
            {instance.pid != null && <span>PID {instance.pid}</span>}
            {instance.shardId != null && <span>Shard {instance.shardId}</span>}
          </div>
        </div>
        {/* Heartbeat status badge */}
        <span
          className={`flex items-center gap-1.5 rounded-full ${badge.bg} px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${badge.text}`}
        >
          {badge.dot && (
            <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}${badge.pulse ? ' animate-pulse' : ''}`} />
          )}
          {badge.label}
        </span>
      </div>

      {/* Guilds this instance is connected to */}
      {instance.guilds.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {instance.guilds.map(({ guildId, guildName, isActiveForGuild }) => (
            <div key={guildId} className="flex items-center gap-2 rounded-xl bg-white/[0.03] px-3 py-2">
              <Globe size={12} className="shrink-0 text-t-faint" />
              <span className="min-w-0 flex-1 truncate text-[12px] text-t-tertiary">{guildName}</span>
              {isActiveForGuild ? (
                <span className="shrink-0 rounded bg-spotify-green/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-spotify-green">
                  Active
                </span>
              ) : (
                <span className="shrink-0 rounded bg-white/[0.04] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-t-faint">
                  Standby
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Footer meta + ping + force-stop */}
      <div className="flex flex-wrap gap-2 items-center justify-between px-1">
        <div className="flex items-center gap-4 text-[11px] text-t-faint">
          {instance.uptimeSeconds != null && (
            <span className="flex items-center gap-1">
              <Monitor size={11} />
              Up {formatUptime(instance.uptimeSeconds * 1000)}
            </span>
          )}
          {heartbeatAgo != null && (
            <span className="flex items-center gap-1">
              <Clock size={11} />
              {heartbeatAgo < 5 ? 'just now' : `${heartbeatAgo}s ago`}
            </span>
          )}
          {/* Ping result inline */}
          {pingResult && pingResult !== 'timeout' && (
            <span className="flex items-center gap-1 text-spotify-green">
              <Zap size={10} />
              {pingResult.rttMs}ms
            </span>
          )}
          {pingResult === 'timeout' && (
            <span className="flex items-center gap-1 text-red-400">
              <WifiOff size={10} />
              Timeout
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Ping button */}
          {canPing && onPing && (
            <button
              onClick={handlePing}
              disabled={pinging}
              className="flex items-center gap-1 rounded bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-t-faint transition-colors hover:bg-cyan-500/10 hover:text-cyan-400 disabled:opacity-40"
              title="Ping this instance"
            >
              {pinging ? <Loader2 size={11} className="animate-spin" /> : <Zap size={11} />}
              {pinging ? 'Pinging...' : 'Ping'}
            </button>
          )}

          {/* Force stop button */}
          {canForceStop &&
            onForceStop &&
            (confirming ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    onForceStop(instance.instanceId);
                    setConfirming(false);
                  }}
                  className="rounded bg-red-500/20 px-2 py-0.5 text-[10px] font-semibold text-red-400 transition-colors hover:bg-red-500/30"
                >
                  Confirm
                </button>
                <button
                  onClick={() => setConfirming(false)}
                  className="rounded bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-t-faint transition-colors hover:bg-white/[0.1]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirming(true)}
                className="flex items-center gap-1 rounded bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-t-faint transition-colors hover:bg-red-500/10 hover:text-red-400"
                title="Force stop this instance"
              >
                <OctagonX size={11} />
                Force Stop
              </button>
            ))}

          {instance.forceStopped && (
            <span className="flex items-center gap-1 text-[10px] font-semibold text-red-400">
              <AlertTriangle size={11} />
              Force Stopped
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Guild Player Card
// ---------------------------------------------------------------------------

function GuildCard({
  guild,
  isSelected,
  onSelect,
}: {
  guild: DashboardGuild;
  isSelected: boolean;
  onSelect?: () => void;
}) {
  const { player } = guild;

  return (
    <motion.button
      type="button"
      aria-pressed={isSelected}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={onSelect}
      className={`flex cursor-pointer flex-col text-left gap-3 rounded-2xl border p-4 backdrop-blur-md transition-colors ${
        isSelected
          ? 'border-spotify-green/30 bg-spotify-green/[0.04] ring-1 ring-spotify-green/10'
          : 'border-white/[0.06] bg-[var(--surface)] hover:border-white/[0.1]'
      }`}
    >
      {/* Guild header */}
      <div className="flex items-center gap-3">
        {guild.guildIcon ? (
          <img src={guild.guildIcon} alt={guild.guildName} className="h-9 w-9 rounded-xl object-cover" />
        ) : (
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06]">
            <Globe size={16} className="text-t-faint" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[13px] font-semibold text-t-primary">{guild.guildName}</p>
            {isSelected && (
              <span className="shrink-0 rounded bg-spotify-green/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-spotify-green">
                Focused
              </span>
            )}
          </div>
          <p className="text-[11px] text-t-faint">{guild.memberCount.toLocaleString()} members</p>
        </div>
        {player.active ? (
          <span className="flex items-center gap-1.5 rounded-full bg-spotify-green/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-spotify-green">
            <span className="h-1.5 w-1.5 rounded-full bg-spotify-green animate-pulse" />
            {player.isPlaying ? 'Playing' : 'Paused'}
          </span>
        ) : (
          <span className="flex items-center gap-1.5 rounded-full bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-t-faint">
            Idle
          </span>
        )}
      </div>

      {/* Player info */}
      {player.active && player.currentTrack && (
        <div className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
          {player.currentTrack.thumbnail ? (
            <img
              src={player.currentTrack.thumbnail}
              alt=""
              className="h-10 w-10 rounded-lg object-cover shadow-lg shadow-black/40"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/[0.06]">
              <Music size={14} className="text-t-faint" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-semibold text-t-secondary">{player.currentTrack.title}</p>
            <p className="truncate text-[11px] text-t-faint">{player.currentTrack.artist ?? 'Unknown Artist'}</p>
          </div>
          {player.isPlaying ? (
            <Play size={14} className="shrink-0 text-spotify-green" />
          ) : (
            <Pause size={14} className="shrink-0 text-yellow-400/60" />
          )}
        </div>
      )}

      {/* Footer stats */}
      <div className="flex items-center gap-4 px-1 text-[11px] text-t-faint">
        {player.voiceChannelName && (
          <span className="flex items-center gap-1">
            <Headphones size={11} />
            {player.voiceChannelName}
          </span>
        )}
        <span className="flex items-center gap-1">
          <Music size={11} />
          {player.queueSize} in queue
        </span>
      </div>
    </motion.button>
  );
}

// ---------------------------------------------------------------------------
// Main Dashboard Page
// ---------------------------------------------------------------------------

export default function DashboardPage() {
  const connected = useBotStore((s) => s.connection.connected);
  const connection = useBotStore((s) => s.connection);
  const player = useBotStore((s) => s.player);
  const pause = useBotStore((s) => s.pause);
  const resume = useBotStore((s) => s.resume);
  const dashboard = useBotStore((s) => s.dashboard);
  const dashboardLoading = useBotStore((s) => s.dashboardLoading);
  const fetchDashboard = useBotStore((s) => s.fetchDashboard);
  const forceStopInstance = useBotStore((s) => s.forceStopInstance);
  const clearStaleInstances = useBotStore((s) => s.clearStaleInstances);
  const pingInstance = useBotStore((s) => s.pingInstance);
  const botUser = useBotStore((s) => s.botUser);
  const botConnecting = useBotStore((s) => s.botConnecting);
  const botError = useBotStore((s) => s.botError);
  const connectToBot = useBotStore((s) => s.connectToBot);
  const focusedGuildId = useBotStore((s) => s.focusedGuildId);
  const focusGuild = useBotStore((s) => s.focusGuild);
  const playbackMode = useBotStore((s) => s.playbackMode);
  const fetchGuilds = useBotStore((s) => s.fetchGuilds);
  const setConnection = useBotStore((s) => s.setConnection);
  const connectWs = useBotStore((s) => s.connect);
  const disconnectWs = useBotStore((s) => s.disconnect);

  const [host, setHost] = useState(connection.host);
  const [port, setPort] = useState(connection.port.toString());

  const refresh = useCallback(() => {
    if (connected) fetchDashboard();
  }, [connected, fetchDashboard]);

  /** Ping a specific instance and return the first RTT result (or null on timeout). */
  const handlePing = useCallback(
    async (instanceId: string): Promise<{ rttMs: number } | null> => {
      const result = await pingInstance(instanceId);
      if (result.success && result.responses.length > 0) {
        return { rttMs: result.responses[0].rttMs };
      }
      return null;
    },
    [pingInstance],
  );

  // Fetch guilds when user becomes authenticated
  useEffect(() => {
    if (botUser) fetchGuilds();
  }, [botUser, fetchGuilds]);

  // Auto-fetch dashboard data on mount and every 10s
  useEffect(() => {
    if (!connected) return;
    fetchDashboard();
    const interval = setInterval(fetchDashboard, 10_000);
    return () => clearInterval(interval);
  }, [connected, fetchDashboard]);

  if (!connected) {
    return (
      <section className="mx-auto mt-[5vh] max-w-[760px] overflow-hidden rounded-3xl border bg-[var(--surface)] shadow-lg">
        <div className="scenery flex min-h-48 flex-col justify-center gap-3 p-6 sm:min-h-60 sm:p-10">
          <h1>{botUser ? 'Connecting...' : 'Connect your bot'}</h1>
          <p className="max-w-[32ch] text-sm leading-relaxed text-[#ded9f4] sm:max-w-[46%]">
            {botUser
              ? 'Waiting for live updates from your bot.'
              : 'Bring your Discord servers, playlists and queue into one dashboard.'}
          </p>
        </div>
        {botUser ? (
          <div className="flex flex-wrap items-center gap-4 p-6 sm:p-10" role="status">
            <Loader2 className="animate-spin text-accent" size={20} />
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate font-semibold">{botUser.username}</p>
              <p className="truncate text-t-tertiary">
                Authenticated · {connection.host}:{connection.port}
              </p>
            </div>
            <button
              className="btn-glass"
              onClick={() => {
                disconnectWs();
                setTimeout(connectWs, 300);
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <form
            className="space-y-6 p-6 sm:p-10"
            onSubmit={(event) => {
              event.preventDefault();
              const hostname = host.trim().toLowerCase();
              if (isPages) {
                rememberAddress(hostname, Number(port));
                setApiBaseUrl(hostname, Number(port));
              }
              setConnection(hostname, Number(port));
              connectToBot();
            }}
          >
            <div>
              <h2 className="text-xl font-bold">Bot address</h2>
              <p className="mt-1 text-sm leading-relaxed text-t-tertiary">
                Use localhost if the bot is running on this computer.{isPages && ' Remote hosts use HTTPS.'}
              </p>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-3 text-sm sm:grid-cols-[1fr_7rem]">
              <label>
                Host
                <input
                  type="text"
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  placeholder="localhost"
                  required
                  pattern={isPages ? '[a-zA-Z0-9.\\-]+' : undefined}
                  title="Enter a hostname or IP address without a protocol or port"
                  className="input-glass mt-2 w-full"
                />
              </label>
              <label>
                Port
                <input
                  type="number"
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  placeholder="3000"
                  min="1"
                  max="65535"
                  required
                  className="input-glass mt-2 w-full"
                />
              </label>
            </div>
            {botError && (
              <p role="alert" className="text-sm text-t-secondary">
                <AlertTriangle size={16} className="mr-2 inline text-rose-400" />
                {botError}. Check the address and make sure the bot is running.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4">
              <button className="btn-primary disabled:opacity-50" disabled={botConnecting}>
                {botConnecting ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
                {botConnecting ? 'Connecting...' : 'Connect to Bot'}
              </button>
              {platform.canRunBotLocally ? (
                <Link className="text-sm text-accent hover:underline" to="/settings">
                  Set up a local bot
                </Link>
              ) : (
                <button
                  type="button"
                  className="flex items-center gap-1 text-sm text-accent hover:underline"
                  onClick={() => openExternal('https://github.com/ChristopherVR/DownUnderDiscordBot#quick-start')}
                >
                  Setup guide <ArrowUpRight size={15} />
                </button>
              )}
            </div>
          </form>
        )}
      </section>
    );
  }

  // ---- Loading state ----
  if (!dashboard && dashboardLoading) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <div
          className="h-6 w-6 animate-spin rounded-full border-2 border-white/10"
          style={{ borderTopColor: 'var(--accent)' }}
        />
      </div>
    );
  }

  const bot = dashboard?.bot;
  const guilds = dashboard?.guilds ?? [];
  const instances = dashboard?.instances;

  const activePlayerCount = guilds.filter((g) => g.player.active).length;
  const playingCount = guilds.filter((g) => g.player.isPlaying).length;
  const totalQueued = guilds.reduce((acc, g) => acc + g.player.queueSize, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-bold">Dashboard</h1>
        <button onClick={refresh} disabled={dashboardLoading} className="btn-glass disabled:opacity-50">
          <RefreshCw size={14} className={dashboardLoading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>
      <section className="overflow-hidden rounded-2xl border bg-[var(--surface)]">
        <div className="scenery flex min-h-48 flex-col justify-center gap-5 p-5 sm:px-8">
          <div className="flex items-center gap-4">
            {bot?.avatar ? (
              <img src={bot.avatar} alt="" className="h-14 w-14 rounded-2xl object-cover" />
            ) : (
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#ffffff17] text-[#c5acff]">
                <Bot size={28} />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="truncate text-2xl font-bold">{bot?.username ?? 'Bot'}</h2>
                {bot && (
                  <span
                    className={`flex items-center gap-1.5 text-xs font-semibold ${bot.online ? 'text-[#71e7c7]' : 'text-[#ff899d]'}`}
                  >
                    <span className="h-2 w-2 rounded-full bg-current" />
                    {bot.online ? 'Online' : 'Offline'}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-[#d4cdea]">
                {bot
                  ? `Uptime ${formatUptime(bot.uptime)}${Number.isFinite(bot.ping) ? ` · Ping ${bot.ping}ms` : ''}`
                  : 'Loading...'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/search"
              className="inline-flex items-center gap-2 rounded-full bg-[#c5acff] px-4 py-2 text-sm font-semibold text-[#160f2c] hover:bg-[#dbcbff]"
            >
              <Search size={15} />
              Find music
            </Link>
            <Link
              to="/queue"
              className="inline-flex items-center gap-2 rounded-full border border-[#ffffff42] bg-[#16152c] px-4 py-2 text-sm font-semibold hover:bg-[#292449]"
            >
              View queue
            </Link>
          </div>
        </div>
        {botUser && (
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3 px-6 py-4 text-xs text-t-tertiary">
            <span className="inline-flex items-center gap-2">
              <Zap size={15} className="text-accent" />
              <span>Connected</span>
              {connection.host}:{connection.port}
            </span>
            <span className="inline-flex items-center gap-2">
              <Bot size={15} className="text-accent" />
              <span>Authenticated</span>
              {botUser.username}
            </span>
            <span className="inline-flex items-center gap-2">
              <Radio size={15} className="text-accent" />
              {playbackMode === 'bot' ? 'Discord' : playbackMode === 'sync' ? 'Sync' : 'Local'} playback
            </span>
          </div>
        )}
      </section>

      {/* ---- Quick Stats Grid  ---- */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          icon={Server}
          label="Servers"
          value={bot?.guildCount ?? ' - '}
          sub={`${activePlayerCount} with active players`}
          color="text-purple-400"
        />
        <StatCard
          icon={Cpu}
          label="Instances"
          value={instances?.health.onlineInstances ?? ' - '}
          sub={`${instances?.health.totalInstances ?? 0} total registered`}
          color="text-cyan-400"
          pulse={(instances?.health.onlineInstances ?? 0) > 0}
        />
        <StatCard
          icon={Radio}
          label="Playing now"
          value={playingCount}
          sub={`${totalQueued} tracks queued`}
          color="text-spotify-green"
          pulse={playingCount > 0}
        />
        <StatCard
          icon={Users}
          label="Members"
          value={guilds.reduce((acc, g) => acc + g.memberCount, 0).toLocaleString()}
          sub={`across ${guilds.length} server${guilds.length !== 1 ? 's' : ''}`}
          color="text-pink-400"
        />
      </div>

      {/* ---- Now Playing (from local WS player state) ---- */}
      {player.currentTrack && (
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[var(--surface)] p-5 backdrop-blur-md">
          <div className="relative">
            <div className="mb-3 flex items-center gap-2">
              <Activity size={14} className="text-spotify-green" />
              <span className="text-sm font-semibold text-t-secondary">Now playing</span>
            </div>
            <div className="flex items-center gap-4">
              {player.currentTrack.thumbnail ? (
                <img
                  src={player.currentTrack.thumbnail}
                  alt=""
                  className="h-16 w-16 rounded-xl object-cover shadow-lg shadow-black/40"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-white/[0.06]">
                  <Music size={22} className="text-t-ghost" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold text-t-primary">{player.currentTrack.title}</p>
                <p className="truncate text-[13px] text-t-faint">{player.currentTrack.artist ?? 'Unknown Artist'}</p>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-spotify-green to-emerald-400 transition-all"
                      style={{
                        width: `${player.duration > 0 ? (player.position / player.duration) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <span className="shrink-0 text-[10px] font-medium tabular-nums text-t-faint">
                    {formatTime(player.position)} / {formatTime(player.duration)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="grid h-10 w-10 place-items-center rounded-full bg-[var(--nav-active-bg)] text-accent hover:scale-105"
                title={player.isPlaying ? 'Pause track' : 'Resume track'}
                onClick={() => (player.isPlaying ? pause() : resume())}
              >
                {player.isPlaying ? <Pause size={16} /> : <Play size={16} />}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr))]">
        {/* ---- Bot Instances ---- */}
        {instances && instances.list.length > 0 && (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-t-primary">Bot instances</h2>
              {instances.list.some((i) => i.heartbeatStatus === 'timeout' || i.heartbeatStatus === 'stale') && (
                <button
                  onClick={clearStaleInstances}
                  className="flex items-center gap-1.5 rounded-lg bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold text-t-faint transition-colors hover:bg-red-500/10 hover:text-red-400"
                  title="Remove all timed-out and stale instances"
                >
                  <Trash2 size={12} />
                  Clear Stale
                </button>
              )}
            </div>
            <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))]">
              {instances.list.map((inst) => (
                <InstanceCard
                  key={inst.instanceId}
                  instance={inst}
                  isThisInstance={inst.instanceId === instances.thisInstanceId}
                  onForceStop={forceStopInstance}
                  onPing={handlePing}
                />
              ))}
            </div>
          </div>
        )}

        {/* ---- Guild Players ---- */}
        {guilds.length > 0 && (
          <div>
            <h2 className="mb-3 text-xl font-semibold text-t-primary">Server players</h2>
            <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))]">
              {guilds.map((guild) => (
                <GuildCard
                  key={guild.guildId}
                  guild={guild}
                  isSelected={guild.guildId === focusedGuildId}
                  onSelect={() => focusGuild(guild.guildId === focusedGuildId ? null : guild.guildId)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
