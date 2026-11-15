// Admin: Create, Update and Delete facilities or trainers (kind = "facility" | "trainer")
import { useRef, useState } from 'react';
import { apiRequest } from '../../api';
import { Alert, ItemImage } from '../../components/ui';
import { categoryLabel, formatPrice, hoursLabel } from '../../utils/format';
import { PanelTitle, Table } from './adminUi';

// The form fields for each kind
const FORMS = {
  facility: {
    url: '/api/admin/facilities',
    priceField: 'pricePerHour',
    priceUnit: 'hour',
    empty: { name: '', description: '', category: 'swimming', pricePerHour: '', openHour: 8, closeHour: 22, imageUrl: '' },
    fields: [
      { name: 'name', label: 'Name' },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'category', label: 'Category', type: 'select', options: ['swimming', 'basketball', 'football', 'tennis'], half: true },
      { name: 'pricePerHour', label: 'Price per hour (€)', type: 'number', half: true },
      { name: 'openHour', label: 'Opens at (hour)', type: 'number', half: true },
      { name: 'closeHour', label: 'Closes at (hour)', type: 'number', half: true },
      { name: 'imageUrl', label: 'Image URL', placeholder: 'https://...' }
    ]
  },
  trainer: {
    url: '/api/admin/trainers',
    priceField: 'pricePerSession',
    priceUnit: 'session',
    empty: { name: '', specialty: '', bio: '', pricePerSession: '', openHour: 8, closeHour: 20, imageUrl: '' },
    fields: [
      { name: 'name', label: 'Name', half: true },
      { name: 'specialty', label: 'Specialty', placeholder: 'Swimming technique', half: true },
      { name: 'bio', label: 'Short bio', type: 'textarea' },
      { name: 'pricePerSession', label: 'Price per session (€)', type: 'number', half: true },
      { name: 'imageUrl', label: 'Image URL', placeholder: 'https://...', half: true },
      { name: 'openHour', label: 'Available from (hour)', type: 'number', half: true },
      { name: 'closeHour', label: 'Available until (hour)', type: 'number', half: true }
    ]
  }
};

export default function CatalogPanel({ kind, items, afterChange }) {
  const settings = FORMS[kind];
  const dialogRef = useRef(null);
  const [editingId, setEditingId] = useState(null); // null = adding a new one
  const [form, setForm] = useState(settings.empty);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  function openForm(item) {
    setEditingId(item ? item.id : null);
    setForm(item ? { ...settings.empty, ...item } : settings.empty);
    setFormError('');
    dialogRef.current.showModal();
  }

  async function handleSave(event) {
    event.preventDefault();
    setIsSaving(true);
    setFormError('');

    // Numbers come from inputs as text, so convert them
    const body = { ...form };
    [settings.priceField, 'openHour', 'closeHour'].forEach((field) => {
      body[field] = body[field] === '' ? undefined : Number(body[field]);
    });

    try {
      if (editingId) {
        await apiRequest(settings.url + '/' + editingId, { method: 'PUT', body });
      } else {
        await apiRequest(settings.url, { method: 'POST', body });
      }
      dialogRef.current.close();
      await afterChange(editingId ? 'Saved your changes.' : 'Added ' + body.name + '.');
    } catch (error) {
      setFormError(error.message); // e.g. "Closing hour must be later than opening hour."
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(item) {
    if (!confirm('Delete ' + item.name + '? This cannot be undone.')) return;
    try {
      await apiRequest(settings.url + '/' + item.id, { method: 'DELETE' });
      await afterChange(item.name + ' was deleted.');
    } catch (error) {
      afterChange(error.message, 'error'); // e.g. 409: it still has reservations
    }
  }

  const title = kind === 'facility' ? 'Facilities' : 'Trainers';

  return (
    <section>
      <PanelTitle title={title}>
        <button type="button" className="btn btn-primary btn-small" onClick={() => openForm(null)}>
          Add {kind}
        </button>
      </PanelTitle>

      <Table headers={['', 'Name', kind === 'facility' ? 'Category' : 'Specialty', 'Price', 'Hours', '']} isEmpty={items.length === 0} emptyText={'No ' + kind + ' yet. Add the first one.'}>
        {items.map((item) => (
          <tr key={item.id}>
            <td><ItemImage src={item.imageUrl} className="h-11 w-11 rounded-lg" /></td>
            <td><strong>{item.name}</strong></td>
            <td>{kind === 'facility' ? categoryLabel(item.category) : item.specialty}</td>
            <td>{formatPrice(item[settings.priceField])} / {settings.priceUnit}</td>
            <td>{hoursLabel(item.openHour, item.closeHour)}</td>
            <td>
              <div className="flex gap-2">
                <button type="button" className="btn btn-secondary btn-small" onClick={() => openForm(item)}>Edit</button>
                <button type="button" className="btn btn-danger btn-small" onClick={() => handleDelete(item)}>Delete</button>
              </div>
            </td>
          </tr>
        ))}
      </Table>

      {/* Add / edit form in a modal dialog */}
      <dialog ref={dialogRef} className="m-auto w-[min(560px,calc(100%-32px))] rounded-[26px] border border-line bg-navy-900 p-0 text-ink shadow-2xl backdrop:bg-navy-950/70 backdrop:backdrop-blur-sm">
        <form onSubmit={handleSave} noValidate>
          <div className="flex items-center justify-between px-6 pt-5">
            <h2 className="text-[2rem]">{editingId ? 'Edit ' + kind : 'Add ' + kind}</h2>
            <button type="button" aria-label="Close" className="h-10 w-10 cursor-pointer rounded-full border border-line text-xl" onClick={() => dialogRef.current.close()}>×</button>
          </div>
          <div className="px-6 pb-6 pt-5">
            <Alert>{formError}</Alert>
            <div className="grid grid-cols-2 gap-x-3.5">
              {settings.fields.map((field) => (
                <div key={field.name} className={'mb-4 ' + (field.half ? 'col-span-2 sm:col-span-1' : 'col-span-2')}>
                  <label className="label" htmlFor={kind + '-' + field.name}>{field.label}</label>
                  <FormField id={kind + '-' + field.name} field={field} value={form[field.name] ?? ''} onChange={(value) => setForm({ ...form, [field.name]: value })} />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2.5">
              <button type="button" className="btn btn-secondary btn-small" onClick={() => dialogRef.current.close()}>Cancel</button>
              <button type="submit" className="btn btn-primary btn-small" disabled={isSaving}>{isSaving ? 'Saving...' : 'Save ' + kind}</button>
            </div>
          </div>
        </form>
      </dialog>
    </section>
  );
}

// One input, textarea or select
function FormField({ id, field, value, onChange }) {
  if (field.type === 'textarea') {
    return <textarea id={id} className="input min-h-[90px]" value={value} onChange={(e) => onChange(e.target.value)} />;
  }
  if (field.type === 'select') {
    return (
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {field.options.map((option) => <option key={option} value={option}>{categoryLabel(option)}</option>)}
      </select>
    );
  }
  return (
    <input id={id} className="input" type={field.type || 'text'} placeholder={field.placeholder} value={value}
      min={field.type === 'number' ? 0 : undefined} onChange={(e) => onChange(e.target.value)} />
  );
}
