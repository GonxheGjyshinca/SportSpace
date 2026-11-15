// Small layout pieces shared by the admin panels
import { EmptyState } from '../../components/ui';

// A table that scrolls sideways on small screens
export function Table({ headers, children, emptyText, isEmpty }) {
  if (isEmpty) return <EmptyState title="Nothing here" text={emptyText} />;
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full border-collapse text-[0.93rem]">
        <thead>
          <tr>
            {headers.map((header, index) => (
              <th key={index} className="whitespace-nowrap border-b border-line bg-navy-800 px-3.5 py-3 text-left text-sm font-semibold text-muted">{header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:whitespace-nowrap [&_td]:border-b [&_td]:border-line [&_td]:px-3.5 [&_td]:py-3 [&_tr:last-child_td]:border-b-0 [&_tr:hover]:bg-navy-700/35">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function PanelTitle({ title, children }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-[2rem]">{title}</h2>
      {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
    </div>
  );
}
