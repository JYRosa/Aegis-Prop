import { useEffect, useState } from "react";
import { fetchUsers } from "./api/client.js";

export default function App() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchUsers()
      .then(setUsers)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <main style={{ fontFamily: "sans-serif", padding: "2rem" }}>
      <h1>Web Frontend (React)</h1>
      <p>Backend API에서 불러온 사용자 목록입니다.</p>
      {error && <p style={{ color: "red" }}>에러: {error}</p>}
      <ul>
        {users.map((user) => (
          <li key={user.id}>
            {user.name} ({user.email})
          </li>
        ))}
      </ul>
    </main>
  );
}
