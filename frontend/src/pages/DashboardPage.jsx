import { useEffect, useState } from 'react';
import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import EvolutionChart from '../components/EvolutionChart';

const REPORT_MONTHS = 12;

function DashboardPage() {
  const { t, formatCurrency, formatDate, errorMessage } = useLanguage();
  const [dashboard, setDashboard] = useState({
    totalIncome: 0,
    totalExpenses: 0,
    balance: 0,
    byCategory: [],
    recentTransactions: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState([]);
  const [report, setReport] = useState([]);
  const [reportError, setReportError] = useState('');

  // The filter lists every category of the user, not only those in the current
  // result, so picking one category does not hide the others.
  useEffect(() => {
    api.get('/category')
      .then((response) => setCategories(response.data || []))
      .catch(() => setCategories([]));
  }, []);

  // The chart follows the month picker, not the category filter.
  useEffect(() => {
    api.get('/transaction/report', { params: { months: REPORT_MONTHS, to: month } })
      .then((response) => {
        setReport(Array.isArray(response.data) ? response.data : []);
        setReportError('');
      })
      .catch((reportFailure) => {
        setReport([]);
        setReportError(errorMessage(reportFailure, 'errorLoad'));
      });
  }, [month]);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const response = await api.get('/transaction/summary', {
          params: { month, category: category || undefined },
        });

        setDashboard(response.data);
        setError('');
      } catch (error) {
        setError(errorMessage(error, 'errorLoad'));
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [month, category]);

  if (loading) {
    return <div className="page-shell">{t('loading')}</div>;
  }

  return (
    <div className="page-shell dashboard-page">
      <div className="dashboard-header">
        <div>
          <p className="eyebrow">{t('overview')}</p>
          <h1>{t('dashboard')}</h1>
        </div>

        <div className="month-picker-wrap">
          <label htmlFor="month">{t('month')}</label>
          <input
            id="month"
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />
          <label htmlFor="dashboard-category">{t('category')}</label>
          <select id="dashboard-category" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">{t('allCategories')}</option>
            {categories.map((item) => (
              <option key={item.id} value={item.name}>{item.name}</option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className="error-message">{error}</p>}

      <div className="stats-grid">
        <div className="stat-card income">
          <span>{t('totalIncome')}</span>
          <strong>{formatCurrency(dashboard.totalIncome)}</strong>
        </div>
        <div className="stat-card expense">
          <span>{t('totalExpenses')}</span>
          <strong>{formatCurrency(dashboard.totalExpenses)}</strong>
        </div>
        <div className="stat-card balance">
          <span>{t('balance')}</span>
          <strong>{formatCurrency(dashboard.balance)}</strong>
        </div>
      </div>

      <section className="panel evolution-panel">
        <h2>{t('evolutionTitle')}</h2>
        <p className="page-subtitle">{t('evolutionSubtitle')}</p>
        {reportError ? <p className="error-message">{reportError}</p> : <EvolutionChart data={report} />}
      </section>

      <div className="dashboard-panels">
        <section className="panel">
          <h2>{t('byCategory')}</h2>
          <div className="category-chart" aria-label={t('byCategory')}>
            {dashboard.byCategory.length === 0 ? (
              <p>{t('noData')}</p>
            ) : (
              dashboard.byCategory.map((item) => {
                const maxValue = Math.max(...dashboard.byCategory.map((entry) => Math.abs(entry.total)), 1);
                const width = `${Math.max((Math.abs(item.total) / maxValue) * 100, 4)}%`;

                return (
                  <div key={item.category} className="chart-row">
                    <div className="chart-label">
                      <span>{item.category}</span>
                      <strong>{formatCurrency(item.total)}</strong>
                    </div>
                    <div className="chart-track">
                      <span className={item.total >= 0 ? 'chart-bar income-bar' : 'chart-bar expense-bar'} style={{ width }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="panel">
          <h2>{t('recentTransactions')}</h2>
          <ul className="list">
            {dashboard.recentTransactions.length === 0 ? (
              <li>{t('noTransactions')}</li>
            ) : (
              dashboard.recentTransactions.map((item) => (
                <li key={item.id} className="list-row">
                  <div>
                    <strong>{item.description}</strong>
                    <small>{item.category}</small>
                  </div>
                  <span className={item.amount >= 0 ? 'positive' : 'negative'}>
                    {formatCurrency(item.amount)}
                  </span>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}

export default DashboardPage;
