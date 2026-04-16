export default function RoleSelector({ roles, activeRole, onRoleChange }) {
  return (
    <div className="bg-white border-b border-gray-200 px-4 py-2 shrink-0">
      <div className="flex gap-2 flex-wrap">
        {roles.map((role) => (
          <button
            key={role.id}
            onClick={() => onRoleChange(role.id)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
              activeRole === role.id
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {role.label}
          </button>
        ))}
      </div>
    </div>
  );
}
