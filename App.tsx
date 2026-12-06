import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';

const STORAGE_KEY = '@ventolin_usage_logs_v1';

interface UsageEntry {
  id: string;
  puffs: number;
  timestamp: string;
}

export default function App() {
  const [logs, setLogs] = useState<UsageEntry[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const loadLogs = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: UsageEntry[] = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setLogs(parsed);
        }
      }
    } catch {
      setStatusMessage('Could not load saved entries.');
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const recordDose = async (puffs: number) => {
    const entry: UsageEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      puffs,
      timestamp: new Date().toLocaleString(),
    };
    const nextLogs = [entry, ...logs];
    setLogs(nextLogs);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextLogs));
      setStatusMessage(`Logged ${puffs} ${puffs === 1 ? 'puff' : 'puffs'}.`);
    } catch {
      setStatusMessage('Logged in memory; storage save failed.');
    }
  };

  const clearLogs = async () => {
    setLogs([]);
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
      setStatusMessage('History cleared.');
    } catch {
      setStatusMessage('Cleared view; storage remove failed.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <Text style={styles.title}>Ventolin Usage</Text>
      <Text style={styles.subtitle}>Quick inhaler dose log</Text>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => recordDose(1)}
          accessibilityRole="button"
        >
          <Text style={styles.primaryButtonText}>+ 1 Puff</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => recordDose(2)}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryButtonText}>+ 2 Puffs</Text>
        </TouchableOpacity>
      </View>

      {statusMessage ? <Text style={styles.status}>{statusMessage}</Text> : null}

      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>Recent Logs ({logs.length})</Text>
        {logs.length > 0 ? (
          <TouchableOpacity onPress={clearLogs} accessibilityRole="button">
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        data={logs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No doses recorded yet.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.rowPuffs}>
              {item.puffs} {item.puffs === 1 ? 'puff' : 'puffs'}
            </Text>
            <Text style={styles.rowTime}>{item.timestamp}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 14,
    color: '#475569',
    marginTop: 4,
    marginBottom: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: '#0284c7',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: '#e0f2fe',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#0369a1',
    fontSize: 16,
    fontWeight: '600',
  },
  status: {
    marginTop: 12,
    fontSize: 13,
    color: '#0369a1',
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  clearText: {
    fontSize: 14,
    color: '#dc2626',
    fontWeight: '500',
  },
  listContent: {
    paddingBottom: 24,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14,
    marginTop: 8,
  },
  row: {
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  rowPuffs: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
  },
  rowTime: {
    fontSize: 12,
    color: '#64748b',
  },
});
