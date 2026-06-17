import { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View, FlatList } from "react-native";
import { fetchUsers } from "./src/api/client";

export default function App() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchUsers()
      .then(setUsers)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>App Frontend (React Native)</Text>
      <Text style={styles.subtitle}>Backend API에서 불러온 사용자 목록</Text>
      {error && <Text style={styles.error}>에러: {error}</Text>}
      <FlatList
        data={users}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <Text style={styles.item}>
            {item.name} ({item.email})
          </Text>
        )}
      />
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    paddingTop: 64,
    paddingHorizontal: 24,
  },
  title: { fontSize: 22, fontWeight: "bold", marginBottom: 8 },
  subtitle: { fontSize: 14, color: "#555", marginBottom: 16 },
  error: { color: "red", marginBottom: 12 },
  item: { fontSize: 16, paddingVertical: 6 },
});
