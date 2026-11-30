import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/constants/palette';
import { useSession } from '@/lib/session';

const tabs = [
  ['index', '/', '⌂', 'Accueil'],
  ['prices', '/prices', '▥', 'Prix'],
  ['collect', '/collect', '✎', 'Collecter'],
  ['markets', '/markets', '⌖', 'Marchés'],
  ['requests', '/requests', '▤', 'Demandes'],
  ['admin', '/admin', '✓', 'Admin'],
  ['account', '/account', '◉', 'Compte'],
] as const;

export default function AppTabs() {
  const { user } = useSession();
  // Same five tabs per role as the native bar (Android caps it at 5).
  const isAdmin = !!user?.is_admin;
  const isCollector = !isAdmin && !!user?.is_collector;
  const hidden: Record<string, boolean> = { collect: !isCollector, markets: isCollector, requests: isAdmin, admin: !isAdmin };
  const visibleTabs = tabs.filter(([name]) => !hidden[name]);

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
