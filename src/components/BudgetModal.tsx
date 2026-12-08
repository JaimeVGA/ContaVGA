import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  formatCurrency,
  formatShortDateTime,
  formatWeekRangeLabel,
} from '../domain/dates';
import { useTheme } from '../theme/themes';
import type { BudgetAddition } from '../types/models';

interface BudgetModalProps {
  visible: boolean;
  weekId: string;
  initialBudget: number;
  additionsTotal: number;
  lastWeekInitialBudget: number | null;
  additions: BudgetAddition[];
  onClose: () => void;
  onSaveInitial: (amount: number) => Promise<void>;
  onAddMoney: (amount: number, note: string | null) => Promise<void>;
  onDeleteAddition: (id: string) => Promise<void>;
}

export function BudgetModal(props: BudgetModalProps) {
  return (
    <Modal
      visible={props.visible}
      animationType="slide"
      transparent
      onRequestClose={props.onClose}
    >
      {props.visible ? <BudgetModalBody {...props} /> : null}
    </Modal>
  );
}

function BudgetModalBody({
  weekId,
  initialBudget,
  additionsTotal,
  lastWeekInitialBudget,
  additions,
  onClose,
  onSaveInitial,
  onAddMoney,
  onDeleteAddition,
}: BudgetModalProps) {
  const { theme } = useTheme();
  const [initialText, setInitialText] = useState(
    initialBudget > 0 ? String(initialBudget) : ''
  );
  const [addAmountText, setAddAmountText] = useState('');
  const [addNote, setAddNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSaveInitial() {
    const parsed = Number(initialText.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0) {
      Alert.alert(
        'Monto inválido',
        'El presupuesto inicial debe ser mayor o igual a 0.'
      );
      return;
    }
    setBusy(true);
    try {
      await onSaveInitial(parsed);
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'No se pudo guardar.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleAddExtra() {
    const parsed = Number(addAmountText.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Monto inválido', 'Ingresa un monto extra mayor a 0.');
      return;
    }
    setBusy(true);
    try {
      await onAddMoney(parsed, addNote.trim() ? addNote.trim() : null);
      setAddAmountText('');
      setAddNote('');
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'No se pudo agregar dinero.'
      );
    } finally {
      setBusy(false);
    }
  }

  const totalWeekBudget = initialBudget + additionsTotal;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.backdrop}
    >
      <Pressable style={styles.backdropTouch} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: theme.text }]}>
              Presupuesto de la semana
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {formatWeekRangeLabel(weekId)}
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={24} color={theme.textSecondary} />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.totalCard,
              { backgroundColor: theme.accentSoft },
            ]}
          >
            <Text style={[styles.totalLabel, { color: theme.accent }]}>
              Presupuesto total semanal
            </Text>
            <Text style={[styles.totalValue, { color: theme.accent }]}>
              {formatCurrency(totalWeekBudget)}
            </Text>
            <Text style={[styles.totalFormula, { color: theme.textSecondary }]}>
              Inicial {formatCurrency(initialBudget)} + Agregado{' '}
              {formatCurrency(additionsTotal)}
            </Text>
          </View>

          <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
            Presupuesto inicial del domingo
          </Text>
          <View style={styles.inlineRow}>
            <TextInput
              value={initialText}
              onChangeText={setInitialText}
              placeholder="Ej. 1500"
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
              onPress={handleSaveInitial}
              disabled={busy}
              style={[styles.actionBtn, { backgroundColor: theme.accent }]}
            >
              <Text style={[styles.actionBtnText, { color: theme.onAccent }]}>
                Guardar
              </Text>
            </Pressable>
          </View>

          {lastWeekInitialBudget && lastWeekInitialBudget > 0 ? (
            <Pressable
              onPress={() => setInitialText(String(lastWeekInitialBudget))}
              style={[
                styles.repeatChip,
                { backgroundColor: theme.surfaceMuted, borderColor: theme.border },
              ]}
            >
              <Ionicons
                name="refresh-outline"
                size={15}
                color={theme.accent}
              />
              <Text style={[styles.repeatText, { color: theme.text }]}>
                Usar {formatCurrency(lastWeekInitialBudget)} de la semana pasada
              </Text>
            </Pressable>
          ) : null}

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
            Agregar dinero al saldo semanal
          </Text>
          <View style={styles.inlineRow}>
            <TextInput
              value={addAmountText}
              onChangeText={setAddAmountText}
              placeholder="+$ Extra"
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
              onPress={handleAddExtra}
              disabled={busy}
              style={[
                styles.actionBtn,
                {
                  backgroundColor: theme.surfaceMuted,
                  borderColor: theme.accent,
                  borderWidth: 1.5,
                },
              ]}
            >
              <Text style={[styles.actionBtnText, { color: theme.accent }]}>
                + Agregar
              </Text>
            </Pressable>
          </View>
          <TextInput
            value={addNote}
            onChangeText={setAddNote}
            placeholder="Nota opcional (ej. Reembolso, ingreso extra)"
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

          {additions.length > 0 ? (
            <View style={styles.additionsList}>
              <Text
                style={[styles.sectionLabel, { color: theme.textSecondary }]}
              >
                Dinero agregado esta semana
              </Text>
              {additions.map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.additionRow,
                    {
                      backgroundColor: theme.surfaceMuted,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <View style={styles.additionInfo}>
                    <Text
                      style={[styles.additionAmount, { color: theme.accent }]}
                    >
                      +{formatCurrency(item.amount)}
                    </Text>
                    <Text
                      style={[
                        styles.additionMeta,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {item.note ? `${item.note} · ` : ''}
                      {formatShortDateTime(item.createdAt)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => onDeleteAddition(item.id)}
                    hitSlop={8}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={theme.danger}
                    />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  backdropTouch: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    maxHeight: '88%',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  body: {
    gap: 10,
    paddingBottom: 14,
  },
  totalCard: {
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  totalValue: {
    fontSize: 28,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  totalFormula: {
    fontSize: 12,
    marginTop: 3,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 4,
  },
  inlineRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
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
  actionBtn: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  repeatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
  repeatText: {
    fontSize: 12,
    fontWeight: '600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 6,
  },
  additionsList: {
    gap: 8,
    marginTop: 4,
  },
  additionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  additionInfo: {
    flex: 1,
    marginRight: 8,
  },
  additionAmount: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  additionMeta: {
    fontSize: 12,
    marginTop: 2,
  },
});
