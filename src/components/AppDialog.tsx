import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { create } from 'zustand';
import Button from './Button';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { t } from '@/i18n';

/**
 * The app's own popup, in place of the phone's native alert. It takes the
 * same arguments as React Native's Alert.alert, so a call site only swaps
 * the function name:
 *
 *   showAlert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: 'Yes', onPress }])
 *
 * The popup is drawn as an overlay by a DialogHost. One host sits at the root
 * of the app; screens that are already in a Modal (the quick match sheets, the
 * radius picker) render their own host inside it, because nothing drawn at the
 * root can show above an open Modal. The host mounted last shows the popup.
 */

export type DialogButtonStyle = 'default' | 'cancel' | 'destructive';

export interface DialogButton {
  text?: string;
  style?: DialogButtonStyle;
  onPress?: () => void;
}

export type DialogTone = 'info' | 'success' | 'error' | 'danger';

export interface DialogOptions {
  /** Picks the icon and its colour. Guessed from the buttons when left out. */
  tone?: DialogTone;
  /** A MaterialCommunityIcons name, to override the tone's icon. */
  icon?: string;
  /** Tapping outside or pressing back closes it. On when there's a cancel button or only one button. */
  cancelable?: boolean;
}

export interface Dialog {
  id: number;
  title: string;
  message?: string;
  buttons: DialogButton[];
  tone: DialogTone;
  icon: string;
  cancelable: boolean;
}

const TONE: Record<DialogTone, { icon: string; color: string; tint: string }> = {
  info: { icon: 'information-outline', color: colors.secondary, tint: colors.secondaryLight },
  success: { icon: 'check-circle-outline', color: colors.primary, tint: colors.primaryLight },
  error: { icon: 'alert-circle-outline', color: colors.danger, tint: colors.dangerLight },
  danger: { icon: 'alert-outline', color: colors.danger, tint: colors.dangerLight },
};

interface DialogState {
  queue: Dialog[];
  hosts: number[];
  push: (dialog: Dialog) => void;
  remove: (id: number) => void;
  addHost: (id: number) => void;
  removeHost: (id: number) => void;
}

export const useDialogStore = create<DialogState>(set => ({
  queue: [],
  hosts: [],
  push: dialog => set(s => ({ queue: [...s.queue, dialog] })),
  remove: id => set(s => ({ queue: s.queue.filter(d => d.id !== id) })),
  addHost: id => set(s => ({ hosts: [...s.hosts, id] })),
  removeHost: id => set(s => ({ hosts: s.hosts.filter(h => h !== id) })),
}));

let nextId = 1;

export function showAlert(
  title: string,
  message?: string,
  buttons?: DialogButton[],
  options: DialogOptions = {},
): number {
  const list = buttons && buttons.length > 0 ? buttons : [{ text: t('common.ok') }];
  const tone = options.tone ?? (list.some(b => b.style === 'destructive') ? 'danger' : 'info');
  const cancelable = options.cancelable ?? (list.length === 1 || list.some(b => b.style === 'cancel'));
  const dialog: Dialog = {
    id: nextId++,
    title,
    message,
    buttons: list,
    tone,
    icon: options.icon ?? TONE[tone].icon,
    cancelable,
  };
  useDialogStore.getState().push(dialog);
  return dialog.id;
}

/** A popup for something that went wrong, with a single OK. */
export const showError = (title: string, message?: string) =>
  showAlert(title, message, undefined, { tone: 'error' });

/** Closes a popup as if its cancel (or only) button was pressed. */
function dismiss(dialog: Dialog) {
  const fallback =
    dialog.buttons.find(b => b.style === 'cancel') ?? (dialog.buttons.length === 1 ? dialog.buttons[0] : undefined);
  pressButton(dialog, fallback);
}

function pressButton(dialog: Dialog, button?: DialogButton) {
  useDialogStore.getState().remove(dialog.id);
  button?.onPress?.();
}

/**
 * For a Modal's onRequestClose (Android back): closes the popup showing in
 * it, if there is one, and says whether it did.
 */
export function dismissTopDialog(): boolean {
  const top = useDialogStore.getState().queue[0];
  if (!top) return false;
  if (top.cancelable) dismiss(top);
  return true;
}

let nextHostId = 1;

export function DialogHost() {
  const [hostId] = useState(() => nextHostId++);
  const addHost = useDialogStore(s => s.addHost);
  const removeHost = useDialogStore(s => s.removeHost);
  const active = useDialogStore(s => s.hosts[s.hosts.length - 1] === hostId);
  const dialog = useDialogStore(s => s.queue[0]);

  useEffect(() => {
    addHost(hostId);
    return () => removeHost(hostId);
  }, [hostId, addHost, removeHost]);

  if (!active || !dialog) return null;
  return <DialogCard key={dialog.id} dialog={dialog} />;
}

function DialogCard({ dialog }: { dialog: Dialog }) {
  const appear = useRef(new Animated.Value(0)).current;
  const tone = TONE[dialog.tone];

  useEffect(() => {
    Animated.timing(appear, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [appear]);

  // Android back button for the root host (inside a Modal, the Modal's
  // onRequestClose gets the press instead; see dismissTopDialog)
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (dialog.cancelable) dismiss(dialog);
      return true;
    });
    return () => sub.remove();
  }, [dialog]);

  const stacked = dialog.buttons.length > 2;
  const variantOf = (b: DialogButton) =>
    b.style === 'destructive' ? 'danger' : b.style === 'cancel' ? 'dark' : 'primary';
  // Cancel goes first (left, or right in Arabic), like the phone's own alerts
  const ordered = stacked
    ? dialog.buttons
    : [...dialog.buttons].sort((a, b) => Number(b.style === 'cancel') - Number(a.style === 'cancel'));

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View
        style={[styles.backdrop, { opacity: appear }]}
        onStartShouldSetResponder={() => true}
        onResponderRelease={() => dialog.cancelable && dismiss(dialog)}
      />
      <View style={styles.center} pointerEvents="box-none">
        <Animated.View
          accessibilityRole="alert"
          style={[
            styles.card,
            {
              opacity: appear,
              transform: [{ scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
            },
          ]}>
          <View style={[styles.iconTile, { backgroundColor: tone.tint }]}>
            <Icon name={dialog.icon} size={26} color={tone.color} />
          </View>
          <Text style={styles.title}>{dialog.title}</Text>
          {dialog.message ? <Text style={styles.message}>{dialog.message}</Text> : null}
          <View style={stacked ? styles.stack : styles.row}>
            {ordered.map((b, i) => (
              <Button
                key={`${i}-${b.text}`}
                title={b.text ?? t('common.ok')}
                variant={variantOf(b)}
                size="md"
                onPress={() => pressButton(dialog, b)}
                fullWidth={stacked}
                style={stacked ? styles.stacked : styles.half}
              />
            ))}
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.overlay },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
    ...shadow.md,
  },
  iconTile: {
    width: 52,
    height: 52,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: { ...typography.h3, fontWeight: '800', color: colors.textPrimary, textAlign: 'center' },
  message: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 21,
  },
  row: { flexDirection: 'row', alignSelf: 'stretch', marginTop: spacing.lg, marginHorizontal: -spacing.xs },
  half: { flex: 1, marginHorizontal: spacing.xs },
  stack: { alignSelf: 'stretch', marginTop: spacing.lg },
  stacked: { marginTop: spacing.sm },
});
