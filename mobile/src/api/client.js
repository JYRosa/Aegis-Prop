// 안드로이드 에뮬레이터는 10.0.2.2, iOS 시뮬레이터/웹은 localhost 사용.
// 실기기 테스트 시 PC의 LAN IP로 변경하세요. (예: http://192.168.0.10:4000)
import { Platform } from "react-native";

const HOST = Platform.OS === "android" ? "10.0.2.2" : "localhost";
const API_BASE = `http://${HOST}:4000/api`;

export async function fetchUsers() {
  const res = await fetch(`${API_BASE}/users`);
  if (!res.ok) {
    throw new Error(`Failed to fetch users: ${res.status}`);
  }
  return res.json();
}
