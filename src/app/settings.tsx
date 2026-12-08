import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAppData } from '../context/AppDataContext';
import { validateBackupPayload } from '../db/backup';
import { formatLocalDate } from '../domain/dates';
import { ACCENT_PALETTES, useTheme } from '../theme/themes';
import type { AccentKey, ThemeMode } from '../types/models';

const THEME_MODES: { key: ThemeMode; label: string }[] = [
  { key: 'light', label: 'Claro' },
  { key: 'dark', label: 'Oscuro' },
  { key: 'system', label: 'Automático' },
];

export default function SettingsScreen() {
  const { theme, mode, accent, setThemeMode, setAccent, syncFromSettings } =
    useTheme();
  const { repo, refreshKey, refresh } = useAppData();

  const [categoryCount, setCategoryCount] = useState(0);
  const [busyBackup, setBusyBackup] = useState(false);

  useEffect(() => {
    if (!repo) return;
    repo.listCategories(false).then((list) => setCategoryCount(list.length));
  }, [repo, refreshKey]);

  async function handleExportBackup() {
    if (!repo) return;
    setBusyBackup(true);
    try {
      const payload = await repo.exportBackup();
      const fileName = `contavga-respaldo-${formatLocalDate(new Date())}.json`;
      const file = new File(Paths.cache, fileName);
      file.create({ overwrite: true });
      await file.write(JSON.stringify(payload, null, 2));

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert(
          'Respaldo creado',
          `Archivo guardado en caché: ${file.uri}`
        );
        return;
      }

      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Exportar respaldo de ContaVGA',
        UTI: 'public.json',
      });
    } catch (err) {
      Alert.alert(
        'Error al exportar',
        err instanceof Error ? err.message : 'No se pudo generar el respaldo.'
      );
    } finally {
      setBusyBackup(false);
    }
  }

  async function handleImportBackup() {
    if (!repo) return;
    setBusyBackup(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) {
        return;
      }

      const file = new File(result.assets[0].uri);
      const text = await file.text();
      const parsedJson = JSON.parse(text);
      const validated = validateBackupPayload(parsedJson);

      Alert.alert(
        'Restaurar respaldo',
        `Se restaurarán ${validated.data.expenses.length} gastos y ${validated.data.weeks.length} semanas.\n\nEsto reemplazará tus datos actuales en este teléfono. ¿Deseas continuar?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Restaurar',
            style: 'destructive',
            onPress: async () => {
              try {
                await repo.importBackup(validated);
                const settings = await repo.getSettings();
                syncFromSettings(settings.themeMode, settings.accentKey);
                refresh();
                Alert.alert(
                  'Respaldo restaurado',
                  'Tus datos se importaron correctamente.'
                );
              } catch (restoreErr) {
                Alert.alert(
                  'Error al restaurar',
                  restoreErr instanceof Error
                    ? restoreErr.message
                    : 'No se pudo restaurar el respaldo.'
                );
              }
            },
          },
        ]
      );
    } catch (err) {
      Alert.alert(
        'Respaldo inválido',
        err instanceof Error
          ? err.message
          : 'No se pudo leer el archivo JSON seleccionado.'
      );
    } finally {
      setBusyBackup(false);
    }
  }

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.bg }]}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.sectionHeader, { color: theme.textSecondary }]}>
        Apariencia y temas
      </Text>
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.cardLabel, { color: theme.text }]}>Modo</Text>
        <View
          style={[
            styles.modeRow,
            { backgroundColor: theme.surfaceMuted },
          ]}
        >
          {THEME_MODES.map((opt) => {
            const active = mode === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setThemeMode(opt.key)}
                style={[
                  styles.modePill,
                  active && { backgroundColor: theme.accent },
                ]}
              >
                <Text
                  style={[
                    styles.modeText,
                    {
                      color: active ? theme.onAccent : theme.textSecondary,
                      fontWeight: active ? '700' : '500',
                    },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text
          style={[
            styles.cardLabel,
            { color: theme.text, marginTop: 14 },
          ]}
        >
          Color de acento
        </Text>
        <View style={styles.swatchRow}>
          {(Object.keys(ACCENT_PALETTES) as AccentKey[]).map((key) => {
            const palette = ACCENT_PALETTES[key];
            const selected = accent === key;
            return (
              <Pressable
                key={key}
                onPress={() => setAccent(key)}
                style={styles.swatchItem}
              >
                <View
                  style={[
                    styles.swatchCircle,
                    {
                      backgroundColor: palette.swatch,
                      borderWidth: selected ? 3 : 0,
                      borderColor: theme.text,
                    },
                  ]}
                >
                  {selected ? (
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  ) : null}
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.swatchLabel, { color: theme.textSecondary }]}
                >
                  {palette.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Text style={[styles.sectionHeader, { color: theme.textSecondary }]}>
        Categorías
      </Text>
      <Pressable
        onPress={() => router.push('/categories')}
        style={({ pressed }) => [
          styles.navRow,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            opacity: pressed ? 0.78 : 1,
          },
        ]}
      >
        <View style={styles.navLeft}>
          <View
            style={[styles.navIcon, { backgroundColor: theme.accentSoft }]}
          >
            <Ionicons name="grid-outline" size={18} color={theme.accent} />
          </View>
          <View>
            <Text style={[styles.navTitle, { color: theme.text }]}>
              Gestionar categorías
            </Text>
            <Text style={[styles.navSub, { color: theme.textSecondary }]}>
              {categoryCount} activas · Agrega, edita o archiva
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
      </Pressable>

      <Text style={[styles.sectionHeader, { color: theme.textSecondary }]}>
        Respaldo local (cambio de teléfono)
      </Text>
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border, gap: 10 },
        ]}
      >
        <Text style={[styles.backupDesc, { color: theme.textSecondary }]}>
          Todos tus datos viven 100% en tu teléfono. Exporta un archivo .json
          para guardarlo en Drive, correo o PC antes de cambiar de equipo.
        </Text>

        <Pressable
          onPress={handleExportBackup}
          disabled={busyBackup}
          style={({ pressed }) => [
            styles.backupBtn,
            {
              backgroundColor: theme.accent,
              opacity: busyBackup || pressed ? 0.8 : 1,
            },
          ]}
        >
          <Ionicons
            name="download-outline"
            size={18}
            color={theme.onAccent}
          />
          <Text style={[styles.backupBtnText, { color: theme.onAccent }]}>
            Exportar respaldo (.json)
          </Text>
        </Pressable>

        <Pressable
          onPress={handleImportBackup}
          disabled={busyBackup}
          style={({ pressed }) => [
            styles.backupBtn,
            {
              backgroundColor: theme.surfaceMuted,
              borderColor: theme.border,
              borderWidth: 1,
              opacity: busyBackup || pressed ? 0.8 : 1,
            },
          ]}
        >
          <Ionicons name="push-outline" size={18} color={theme.text} />
          <Text style={[styles.backupBtnText, { color: theme.text }]}>
            Importar respaldo (.json)
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 12,
    paddingBottom: 36,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 6,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  modeRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  modePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  modeText: {
    fontSize: 13,
  },
  swatchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  swatchItem: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  swatchCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  navLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  navIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  navSub: {
    fontSize: 12,
    marginTop: 2,
  },
  backupDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  backupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 13,
    paddingVertical: 13,
  },
  backupBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
