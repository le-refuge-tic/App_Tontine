import { Tabs } from "expo-router";
import { BarreOnglets } from "@/components/BarreOnglets";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <BarreOnglets {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: "Accueil" }} />
      <Tabs.Screen name="cotiser" options={{ title: "Cotiser" }} />
      <Tabs.Screen name="projets" options={{ title: "Cagnottes" }} />
      <Tabs.Screen name="retirer" options={{ title: "Retirer" }} />
      <Tabs.Screen name="rapport" options={{ title: "Rapport" }} />
    </Tabs>
  );
}
