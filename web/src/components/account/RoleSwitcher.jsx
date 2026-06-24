import { useAccountRoles } from "../../auth/AccountRoleContext.jsx";
import { getRoleLabel, getRoleSubtitle } from "../../auth/roleHelpers.js";
import { ROLE_STATUS } from "../../auth/roleTypes.js";
import "./RoleSwitcher.css";

/**
 * 통합 계정 내 역할 전환(Switch) UI.
 * roles[] 배열에 ACTIVE 역할이 2개 이상일 때 표시됩니다.
 */
export default function RoleSwitcher() {
  const { roles, activeRoleId, switchRole, isAuthenticated } = useAccountRoles();

  const activeRoles = roles.filter((role) => role.status === ROLE_STATUS.ACTIVE);

  if (!isAuthenticated || activeRoles.length < 2) {
    return null;
  }

  return (
    <div className="role-switcher">
      <label className="role-switcher__label" htmlFor="role-switcher-select">
        역할
      </label>
      <select
        id="role-switcher-select"
        className="role-switcher__select"
        value={activeRoleId ?? ""}
        onChange={(event) => switchRole(event.target.value)}
      >
        {activeRoles.map((role) => (
          <option key={role.id} value={role.id}>
            {getRoleLabel(role.type)} ({getRoleSubtitle(role.type)})
          </option>
        ))}
      </select>
    </div>
  );
}
