import React, { useEffect, useRef } from 'react';
import { Animated, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { Notice, useNoticeStore } from '@/store/noticeStore';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { Avatar } from './Avatar';

const VISIBLE_MS = 6000;

/**
 * The app's own notification banner: drops in from the top for a join
 * request, an approval or a chat message while the app is open (and is all an
 * iPhone gets for now). Tapping it opens what it's about; it hides itself
 * after a few seconds.
 */
export default function NoticeBanner({ onPress }: { onPress: (notice: Notice) => void }) {
  const notice = useNoticeStore(s => s.current);
  const dismiss = useNoticeStore(s => s.dismiss);
  const { top } = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!notice) return;
    slide.setValue(0);
    Animated.spring(slide, { toValue: 1, useNativeDriver: true }).start();
    const timer = setTimeout(dismiss, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [notice, slide, dismiss]);

  if (!notice) return null;

  const translateY = slide.interpolate({ inputRange: [0, 1], outputRange: [-120, 0] });

  return (
    <Animated.View
      style={[styles.wrap, { top: top + spacing.sm, opacity: slide, transform: [{ translateY }] }]}>
      <TouchableOpacity
        activeOpacity={0.9}
        style={styles.banner}
        accessibilityRole="button"
        onPress={() => {
          dismiss();
          onPress(notice);
        }}>
        {notice.person ? (
          <Avatar
            photoUrl={notice.person.photoUrl}
            username={notice.person.username}
            size={40}
            shape="circle"
          />
        ) : (
          <View style={styles.iconWrap}>
            <Icon name={notice.icon} size={22} color={colors.primary} />
          </View>
        )}
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={1}>
            {notice.title}
          </Text>
          {notice.body ? (
            <Text style={styles.sub} numberOfLines={2}>
              {notice.body}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity onPress={dismiss} hitSlop={12}>
          <Icon name="close" size={18} color={colors.textSecondary} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', start: spacing.md, end: spacing.md, zIndex: 11 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primary + '66',
    padding: 12,
    ...shadow.md,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  text: { flex: 1, marginHorizontal: spacing.sm + 4 },
  title: { ...typography.bodyBold, fontWeight: '800', color: colors.textPrimary },
  sub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});
