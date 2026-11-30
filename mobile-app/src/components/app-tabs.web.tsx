import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/constants/palette';
import { useSession } from '@/lib/session';

const tabs = [
  ['index', '/', '⌂', 'Accueil'],
  ['prices', '/prices', '▥', 'Prix'],
  ['markets', '/markets', '⌖', 'Marchés'],
  ['requests', '/requests', '▤', 'Demandes'],
  ['admin', '/admin', '✓', 'Admin'],
  ['account', '/account', '◉', 'Compte'],
] as const;

export default function AppTabs() {
  const { user } = useSession();
  // Android caps the native tab bar at 5 items: admins swap the buyer tab for the admin one.
  const visibleTabs = tabs.filter(([name]) => (name === 'admin' ? !!user?.is_admin : name === 'requests' ? !user?.is_admin : true));

  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList style={styles.tabBar}>
        {visibleTabs.map(([name, href, icon, label]) => (
          <TabTrigger key={name} name={name} href={href} asChild>
            <Pressable style={styles.tab}>
              <Text style={styles.tabIcon}>{icon}</Text>
              <Text style={styles.tabLabel}>{label}</Text>
            </Pressable>
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: { position: 'absolute', bottom: 0, width: '100%', minHeight: 64, paddingHorizontal: 6, paddingTop: 7, paddingBottom: 8, flexDirection: 'row', justifyContent: 'space-around', backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 45 },
  tabIcon: { color: colors.forest, fontSize: 18, lineHeight: 21 },
  tabLabel: { color: colors.muted, fontSize: 12, fontWeight: '700' },
});
