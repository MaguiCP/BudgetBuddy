import { useEffect, useState } from 'react';
import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const defaultForm = () => ({ description: '', amount: '', type: 'expense', category: '', nextDate: new Date().toISOString().slice(0, 10) });

function RecurringTransactionsPage() {
  const { t, formatCurrency, formatDate, errorMessage } = useLanguage();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(defaultForm());
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [recurringResponse, categoriesResponse] = await Promise.all([api.get('/recurring-transaction'), api.get('/category')]);
      setItems(recurringResponse.data || []);
      setCategories(categoriesResponse.data || []);
    } catch (err) {
      setError(errorMessage(err, 'errorLoad'));
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);
  const handleChange = (event) => { const { name, value } = event.target; setForm((current) => ({ ...current, [name]: value })); };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const payload = { ...form, amount: Math.abs(Number(form.amount)), nextDate: form.nextDate };
    try {
      if (editingId) await api.put(`/recurring-transaction/${editingId}`, payload);
      else await api.post('/recurring-transaction', payload);
      setEditingId(null); setForm(defaultForm()); await fetchData();
    } catch (err) { setError(errorMessage(err, 'errorSave')); }
  };

  const generate = async (id) => {
    try { await api.post(`/recurring-transaction/${id}/generate`); await fetchData(); }
    catch (err) { setError(errorMessage(err, 'errorGenerate')); }
  };
  const remove = async (id) => {
    if (!window.confirm(t('confirmDelete'))) return;
    try { await api.delete(`/recurring-transaction/${id}`); await fetchData(); }
    catch (err) { setError(errorMessage(err, 'errorDelete')); }
  };

  if (loading) return <div className="page-shell">{t('loading')}</div>;
  return (
    <div className="page-shell">
      <div className="section-header"><div><p className="eyebrow">{t('automation')}</p><h1>{t('recurringTransactions')}</h1><p className="page-subtitle">{t('recurringAutomatic')}</p></div></div>
      {error && <p className="error-message">{error}</p>}
      <div className="cards-grid">
        <section className="card-panel">
          <h2>{editingId ? t('editRecurring') : t('createRecurring')}</h2>
          <form onSubmit={handleSubmit} className="stack-form">
            <div className="form-group"><label htmlFor="recurring-description">{t('description')}</label><input id="recurring-description" name="description" value={form.description} onChange={handleChange} required /></div>
            <div className="form-group"><label htmlFor="recurring-amount">{t('amount')}</label><input id="recurring-amount" name="amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={handleChange} required /></div>
            <div className="form-group"><label htmlFor="recurring-type">{t('type')}</label><select id="recurring-type" name="type" value={form.type} onChange={handleChange}><option value="expense">{t('expense')}</option><option value="income">{t('income')}</option></select></div>
            <div className="form-group"><label htmlFor="recurring-category">{t('category')}</label><select id="recurring-category" name="category" value={form.category} onChange={handleChange} required><option value="">{t('selectCategory')}</option>{categories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}</select></div>
            <div className="form-group"><label htmlFor="recurring-date">{t('nextDate')}</label><input id="recurring-date" name="nextDate" type="date" value={form.nextDate} onChange={handleChange} required /></div>
            <button type="submit" className="primary-button">{editingId ? t('update') : t('save')}</button>
            {editingId && <button type="button" className="secondary-button" onClick={() => { setEditingId(null); setForm(defaultForm()); }}>{t('cancel')}</button>}
          </form>
        </section>
        <section className="card-panel"><h2>{t('scheduledTransactions')}</h2><ul className="simple-list">{items.length === 0 ? <li>{t('noRecurring')}</li> : items.map((item) => <li key={item.id} className="list-item-row"><div><strong>{item.description}</strong><small>{item.category} · {formatCurrency(item.amount)} · {t('nextDate')}: {formatDate(item.nextDate)}</small></div><div className="list-item-actions"><button type="button" className="primary-button compact-button" onClick={() => generate(item.id)}>{t('generateNow')}</button><button type="button" className="link-button neutral" onClick={() => { setEditingId(item.id); setForm({ description: item.description, amount: item.amount, type: item.type, category: item.category, nextDate: item.nextDate.slice(0, 10) }); }}>{t('edit')}</button><button type="button" className="link-button" onClick={() => remove(item.id)}>{t('delete')}</button></div></li>)}</ul></section>
      </div>
    </div>
  );
}

export default RecurringTransactionsPage;
