// Admin: list of users (password hashes are never sent by the backend)
import { PanelTitle, Table } from './adminUi';

export default function UsersPanel({ users }) {
  return (
    <section>
      <PanelTitle title="Users" />
      <Table headers={['Name', 'Email', 'Role', 'Active bookings', 'Joined']} isEmpty={users.length === 0} emptyText="No users yet.">
        {users.map((user) => (
          <tr key={user.id}>
            <td><strong>{user.name}</strong></td>
            <td>{user.email}</td>
            <td><span className={'badge ' + (user.role === 'admin' ? 'bg-blue/20 text-[#9cc3ff]' : '')}>{user.role}</span></td>
            <td>{user.bookingCount}</td>
            <td className="text-muted">{user.createdAt.slice(0, 10)}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}
