import { Stack } from "expo-router";

export default function ProjetsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="nouveau" />
      <Stack.Screen name="[id]/index" />
      <Stack.Screen name="[id]/deposer" />
      <Stack.Screen name="[id]/modifier" />
      <Stack.Screen name="[id]/retirer" />
    </Stack>
  );
}
