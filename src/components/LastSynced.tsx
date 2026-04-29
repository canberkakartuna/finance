import { useEffect, useState } from 'react';
import { Pressable, Text, View, ActivityIndicator } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { T, fontFamily } from '@theme/tokens';
import { useSync } from '@stores/sync';

function relativeTime(unixSec: number): string {
  if (unixSec === 0) return 'never synced';
  const now = Math.floor(Date.now() / 1000);
  const diff = Math.max(0, now - unixSec);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
  return `${Math.floor(diff / 86400)} day${diff < 172800 ? '' : 's'} ago`;
}

export function LastSynced({ inline }: { inline?: boolean }) {
  const lastSyncAt = useSync(s => s.lastSyncAt);
  const syncing = useSync(s => s.syncing);
  const error = useSync(s => s.error);
  const refresh = useSync(s => s.refresh);
  // Re-render every minute to keep the relative time fresh.
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick(x => x + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  return (
    <Pressable
      onPress={() => {
        if (!syncing) refresh();
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: inline ? 0 : 4,
        paddingVertical: inline ? 0 : 2,
      }}
    >
      {syncing ? (
        <ActivityIndicator size="small" color={T.accent} />
      ) : (
        <Feather name="refresh-cw" size={12} color={error ? T.loss : T.ink50} />
      )}
      <Text
        style={{
          fontFamily: fontFamily.sans,
          fontSize: 11,
          color: error ? T.loss : T.ink50,
        }}
      >
        {syncing ? 'syncing…' : error ? 'sync failed — tap to retry' : `synced ${relativeTime(lastSyncAt)}`}
      </Text>
    </Pressable>
  );
}
