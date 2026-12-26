import { Stack } from "expo-router";

export default function GroupesLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="nouveau" />
      <Stack.Screen name="rejoindre" />
      <Stack.Screen name="[id]/index" />
      <Stack.Screen name="[id]/ordre" />
      <Stack.Screen name="[id]/payer" />
      <Stack.Screen name="[id]/retirer" />
    </Stack>
  );
}
