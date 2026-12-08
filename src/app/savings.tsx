import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppData } from '../context/AppDataContext';
import { formatCurrency, formatShortDateTime } from '../domain/dates';
import { useTheme } from '../theme/themes';
import type { SavingsLedgerEntry } from '../types/models';

export default function SavingsScreen() {
  const { theme } = useTheme();
  const { repo, refreshKey, refresh } = useAppData();

  const [balance, setBalance] = useState(0);
  const [ledger, setLedger] = useState<SavingsLedgerEntry[]>([]);
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!repo) return;
    let active = true;
    const currentRepo = repo;

    async function run() {
      const [bal, entries] = await Promise.all([
        currentRepo.getSavingsBalance(),
        currentRepo.listSavingsLedger(),
      ]);
      if (!active) return;
      setBalance(bal);
      setLedger(entries);
    }

    void run();
    return () => {
      active = false;
    };
  }, [repo, refreshKey]);

  async function handleAddDeposit() {
    if (!repo) return;
    const parsed = Number(amountText.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Monto inválido', 'Ingresa un monto mayor a 0.');
      return;
    }

    setBusy(true);
    try {
      await repo.addManualSavingsDeposit(
        parsed,
        note.trim() ? note.trim() : null
      );
      setAmountText('');
      setNote('');
      refresh();
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'No se pudo agregar al ahorro.'
      );
    } finally {
      setBusy(false);
    }
  }

  function handleDeleteDeposit(entry: SavingsLedgerEntry) {
    if (!repo || entry.kind !== 'manual_deposit') return;
    Alert.alert(
      'Eliminar aporte',
      `¿Eliminar este aporte de ${formatCurrency(entry.amount)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            await repo.deleteManualSavingsDeposit(entry.sourceId);
            refresh();
          },
        },
      ]
    );
  }

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.bg }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={[
          styles.heroCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
        ]}
      >
        <Text style={[styles.heroLabel, { color: theme.textSecondary }]}>
          Saldo acumulado en ahorro
        </Text>
        <Text
          style={[
            styles.heroAmount,
            { color: balance < 0 ? theme.danger : theme.accent },
          ]}
        >
          {formatCurrency(balance)}
        </Text>
        <Text style={[styles.heroHint, { color: theme.textMuted }]}>
          Suma lo que sobra cada semana más tus aportes directos.
        </Text>
      </View>

      <View
        style={[
          styles.formCard,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Agregar dinero al ahorro
        </Text>
        <View style={styles.inputRow}>
          <TextInput
            value={amountText}
            onChangeText={setAmountText}
            placeholder="$ Monto"
            placeholderTextColor={theme.textMuted}
            keyboardType="decimal-pad"
            style={[
              styles.input,
              styles.flexInput,
              {
                backgroundColor: theme.surfaceMuted,
                borderColor: theme.border,
                color: theme.text,
              },
            ]}
          />
          <Pressable
            onPress={handleAddDeposit}
            disabled={busy}
            style={({ pressed }) => [
              styles.addBtn,
              {
                backgroundColor: theme.accent,
                opacity: busy || pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={[styles.addBtnText, { color: theme.onAccent }]}>
              + Agregar
            </Text>
          </Pressable>
        </View>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Nota opcional (ej. Saldo inicial, bono)"
          placeholderTextColor={theme.textMuted}
          style={[
            styles.input,
            {
              backgroundColor: theme.surfaceMuted,
              borderColor: theme.border,
              color: theme.text,
            },
          ]}
        />
      </View>

      <Text style={[styles.listHeader, { color: theme.textSecondary }]}>
        Movimientos de ahorro
      </Text>

      {ledger.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Ionicons name="wallet-outline" size={28} color={theme.textMuted} />
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Aún no hay movimientos en tu ahorro.
          </Text>
        </View>
      ) : (
        <View
          style={[
            styles.ledgerCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {ledger.map((item, idx) => {
            const isPositive = item.amount >= 0;
            return (
              <View
                key={item.id}
                style={[
                  styles.ledgerRow,
                  idx > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: theme.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.ledgerIcon,
                    {
                      backgroundColor: isPositive
                        ? theme.accentSoft
                        : theme.dangerSoft,
                    },
                  ]}
                >
                  <Ionicons
                    name={
                      item.kind === 'weekly_rollover'
                        ? 'calendar-outline'
                        : item.kind === 'manual_deposit'
                        ? 'arrow-down-outline'
                        : 'arrow-up-outline'
                    }
                    size={16}
                    color={isPositive ? theme.accent : theme.danger}
                  />
                </View>

                <View style={styles.ledgerInfo}>
                  <Text
                    numberOfLines={1}
                    style={[styles.ledgerTitle, { color: theme.text }]}
                  >
                    {item.title}
                  </Text>
                  <Text style={[styles.ledgerSub, { color: theme.textMuted }]}>
                    {item.subtitle ? `${item.subtitle} · ` : ''}
                    {formatShortDateTime(item.occurredAt)}
                  </Text>
                </View>

                <View style={styles.ledgerRight}>
                  <Text
                    style={[
                      styles.ledgerAmount,
                      { color: isPositive ? theme.accent : theme.danger },
                    ]}
                  >
                    {isPositive ? '+' : ''}
                    {formatCurrency(item.amount)}
                  </Text>
                  {item.kind === 'manual_deposit' ? (
                    <Pressable
                      onPress={() => handleDeleteDeposit(item)}
                      hitSlop={8}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color={theme.textMuted}
                      />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    gap: 4,
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  heroAmount: {
    fontSize: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  heroHint: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 2,
  },
  formCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  flexInput: {
    flex: 1,
  },
  addBtn: {
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  listHeader: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 4,
  },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
  },
  ledgerCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  ledgerIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ledgerInfo: {
    flex: 1,
  },
  ledgerTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  ledgerSub: {
    fontSize: 12,
    marginTop: 2,
  },
  ledgerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ledgerAmount: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
