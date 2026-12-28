import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import { Organizer } from '@/types';
import { apiClient, errorMessage } from '@services/api';
import { Avatar, Card, EmptyState, Input, Tag, Toggle } from '@/components';
import { colors, spacing, typography } from '@/theme';
import { t } from '@/i18n';
import { showError } from '@/components/AppDialog';

/**
 * Admins only: choose who may add friendly tournaments. With an empty search
 * it lists everyone who can now; type a name, username or email to find others.
 */
export default function OrganizersScreen() {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<Organizer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (term: string) => {
    setLoading(true);
    try {
      const response = await apiClient.getOrganizers(term.trim());
      setUsers(response.users);
      setError(null);
    } catch (e) {
      setError(errorMessage(e, t('organizers.loadFailed')));
    } finally {
      setLoading(false);
    }
  }, []);

  // Search a moment after typing stops
  useEffect(() => {
    const timer = setTimeout(() => load(search), 350);
    return () => clearTimeout(timer);
  }, [search, load]);

  const toggle = async (user: Organizer, value: boolean) => {
    setBusyId(user.id);
    try {
      const updated = await apiClient.setOrganizer(user.id, value);
      setUsers(list => list.map(u => (u.id === user.id ? updated : u)));
    } catch (e) {
      showError(t('common.somethingWrong'), errorMessage(e, t('common.tryAgain')));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <FlatList
      style={styles.flex}
      contentContainerStyle={styles.container}
      data={users}
      keyExtractor={u => u.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <>
          <Text style={styles.hint}>{t('organizers.hint')}</Text>
          <Input
            icon="search"
            placeholder={t('organizers.searchPlaceholder')}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {!search.trim() && users.length > 0 && <Text style={styles.section}>{t('organizers.current')}</Text>}
        </>
      }
      renderItem={({ item }) => (
        <Card style={styles.card}>
          <View style={styles.row}>
            <Avatar photoUrl={item.photoUrl ?? undefined} username={item.username} size={40} shape="circle" />
            <View style={styles.info}>
              <Text style={styles.name} numberOfLines={1}>
                {item.fullName || item.username}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                @{item.username} · {item.email}
              </Text>
              {item.isAdmin && <Tag label={t('organizers.admin')} color={colors.secondary} style={styles.tag} />}
            </View>
            <Toggle
              value={item.isAdmin || item.canAddTournaments}
              disabled={item.isAdmin || busyId === item.id}
              onValueChange={value => toggle(item, value)}
            />
          </View>
        </Card>
      )}
      ListEmptyComponent={
        loading ? null : error ? (
          <EmptyState icon="wifi-off" title={t('organizers.loadFailed')} subtitle={error} />
        ) : search.trim() ? (
          <EmptyState icon="person-search" title={t('organizers.noMatch')} />
        ) : (
          <EmptyState icon="admin-panel-settings" title={t('organizers.noneYet')} subtitle={t('organizers.noneYetSub')} />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  hint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.md },
  section: { ...typography.bodyBold, color: colors.textSecondary, marginBottom: spacing.sm },
  card: { marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center' },
  info: { flex: 1, marginHorizontal: spacing.md },
  name: { ...typography.bodyBold, color: colors.textPrimary },
  sub: { ...typography.caption, color: colors.textSecondary },
  tag: { alignSelf: 'flex-start', marginTop: 4 },
});
