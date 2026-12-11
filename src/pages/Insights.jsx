import { useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { Activity as ActivityIcon, ArrowRight, CalendarDays, ChartNoAxesCombined, Clock3, Code2, Download, Gift, Mail, Play, Star, Tags } from 'lucide-react';
import { ActivityList } from '../components/ActivityList.jsx';
import { DataChart } from '../components/Charts.jsx';
import { Badge, Button, DistributionList, Empty, ErrorState, PageHeading, Pager, Skeleton, Spinner } from '../components/common.jsx';
import { useApp } from '../context/Providers.jsx';
import { downloadContacts, messageFor } from '../services/api.js';
import { useResource } from '../utils/hooks.js';
import { birthdayLabel, dateLabel, monthName, number, shareLabel, timeLabel } from '../utils/format.js';

const reports = {
  'category-count': ['Contacts per category', 'Counts include categories with zero contacts.', Tags, [['category_name', 'Category'], ['contact_count', 'Contacts']]],
  'monthly-contacts': ['Added this month', 'Contacts added since the start of the current month.', CalendarDays, [['name', 'Contact'], ['category_name', 'Category'], ['created_at', 'Added']]],
  'missing-email': ['Missing email', 'Contacts without a saved email address.', Mail, [['name', 'Contact'], ['phone', 'Phone'], ['category_name', 'Category']]],
  'stale-contacts': ['Not updated recently', 'Contacts last updated more than 90 days ago.', Clock3, [['name', 'Contact'], ['category_name', 'Category'], ['updated_at', 'Last updated']]],
  'upcoming-birthdays': ['Upcoming birthdays', 'Birthdays today and over the following six days, using UTC.', Gift, [['name', 'Contact'], ['category_name', 'Category'], ['next_birthday', 'Birthday'], ['days_until', 'In']]],
  favourites: ['Favourite contacts', 'All contacts you have starred.', Star, [['name', 'Contact'], ['email', 'Email'], ['category_name', 'Category']]],
  activity: ['Activity history', 'Contact changes recorded by MySQL triggers.', ActivityIcon, [['contact_name', 'Contact'], ['action', 'Action'], ['action_time', 'Date and time']]],
  'active-days': ['Most active days', 'Days ranked by the number of recorded changes.', ChartNoAxesCombined, [['activity_day', 'Date'], ['actions', 'Changes']]],
};

function renderCell(row, key) {
  const value = row[key];
  if (key === 'name') return <Link className="text-link" to={'/contacts/' + row.contact_id}>{value}</Link>;
  if (key === 'category_name') return <Badge>{value}</Badge>;
  if (key === 'days_until') return Number(value) === 0 ? <span className="today-badge">Today</span> : value + (Number(value) === 1 ? ' day' : ' days');
  if (key === 'next_birthday') return birthdayLabel(value);
  if (key === 'action_time') return timeLabel(value);
  if (['created_at', 'updated_at', 'activity_day'].includes(key)) return dateLabel(value);
  if (typeof value === 'number') return number(value);
  return value || '—';
}

function ReportMenu({ selected, choose, label = 'Reports' }) {
  return <nav className="panel report-menu" aria-label={label}>{Object.entries(reports).map(([id, [label, , Icon]]) =>
    <button key={id} className={'report-button ' + (selected === id ? 'chosen' : '')} onClick={() => choose(id)} aria-current={selected === id ? 'true' : undefined}><Icon size={16} />{label}</button>)}</nav>;
}

function ReportResults({ report, columns, icon, page, setPage }) {
  return <>
    {report.loading ? <Skeleton lines={6} /> : report.error ? <ErrorState error={report.error} retry={report.retry} /> :
      report.data?.length ? <div className="table-scroll"><table className="report-table">
        <thead><tr>{columns.map(([field, label]) => <th key={field} scope="col">{label}</th>)}</tr></thead>
        <tbody>{report.data.map((row, index) => <tr key={row.log_id || row.contact_id || row.category_id || row.activity_day || index}>
          {columns.map(([field]) => <td key={field}>{renderCell(row, field)}</td>)}
        </tr>)}</tbody>
      </table></div> : <Empty title="No results for this report" icon={icon} />}
    {(page > 1 || report.meta?.hasMore) && <Pager page={page} previous={page > 1 ? () => setPage(page - 1) : null} next={report.meta?.hasMore ? () => setPage(page + 1) : null} />}
  </>;
}

function ReportOverview({ choose }) {
  const { directoryStats, birthdays } = useOutletContext();
  const { toast } = useApp();
  const [exporting, setExporting] = useState(false);
  const missing = useResource('/reports/missing-email?limit=99');
  const stale = useResource('/reports/stale-contacts?limit=99');
  const active = useResource('/reports/active-days?limit=5');
  const summary = directoryStats.data;
  const counts = summary?.category_breakdown || [];
  const activity = (active.data || []).map(row => ({ label: dateLabel(row.activity_day), value: Number(row.actions), detail: number(row.actions) + ' events' }));
  const exportDirectory = async () => {
    setExporting(true);
    try { await downloadContacts(); toast('Contacts exported.'); }
    catch (error) { toast(messageFor(error), true); }
    finally { setExporting(false); }
  };
  const previewCount = result => result.data ? number(result.data.length) + (result.meta?.hasMore ? '+' : '') : '—';
  const metrics = [
    ['Added this month', summary ? number(summary.this_month) : '—', 'monthly-contacts'],
    ['Missing email', previewCount(missing), 'missing-email'],
    ['Stale (>90 days)', previewCount(stale), 'stale-contacts'],
    ['Upcoming birthdays', previewCount(birthdays), 'upcoming-birthdays'],
  ];

  return <>
    <PageHeading title="Reports" description="Contact coverage, categories and activity from your directory.">
      <div className="page-actions">
        <Link className="button secondary" to="/reports?report=category-count&sql=1"><Code2 size={16} /> Show SQL</Link>
        <Button variant="primary" disabled={exporting} onClick={exportDirectory}>{exporting ? <Spinner /> : <Download size={16} />} Export contacts</Button>
      </div>
    </PageHeading>
    <div className="stat-strip report-stat-strip">
      {metrics.map(([label, value, id]) => <Link className="strip-stat" key={id} to={'/reports?report=' + id}>
        <span className="stat-label">{label}</span><div className="strip-value">{value}</div>
      </Link>)}
    </div>
    <div className="reports-overview">
      <section>
        <div className="section-heading"><h2>Contacts per category</h2><Link className="text-link" to="/reports?report=category-count">Full report <ArrowRight size={14} /></Link></div>
        <div className="panel table-scroll">
          {directoryStats.loading ? <Skeleton /> : directoryStats.error ? <ErrorState error={directoryStats.error} retry={directoryStats.retry} /> : counts.length ?
            <table className="report-table"><thead><tr><th scope="col">Category</th><th scope="col">Count</th><th scope="col">Share</th></tr></thead>
              <tbody>{counts.map(row => <tr key={row.category_id}><td>{row.category_name}</td><td>{number(row.contact_count)}</td><td>{shareLabel(row.contact_count, summary.contacts)}</td></tr>)}</tbody>
            </table> : <Empty title="No categories to show" />}
        </div>
      </section>
      <section>
        <div className="section-heading"><h2>Most active days</h2><Link className="text-link" to="/reports?report=active-days">Activity report <ArrowRight size={14} /></Link></div>
        <div className="panel">{active.loading ? <Skeleton /> : active.error ? <ErrorState error={active.error} retry={active.retry} /> :
          activity.length ? <DistributionList items={activity} scale={Math.max(...activity.map(item => item.value))} /> : <Empty title="No activity to show" />}</div>
      </section>
    </div>
    <div className="report-directory"><h2>Browse reports</h2><ReportMenu choose={choose} /></div>
  </>;
}

export function Reports() {
  const [search, setSearch] = useSearchParams();
  const showSql = search.get('sql') === '1';
  const key = Object.hasOwn(reports, search.get('report')) ? search.get('report') : null;
  const page = Number(search.get('page')) || 1;
  const report = useResource(key ? '/reports/' + key + '?page=' + page : null);
  const choose = id => setSearch({ report: id, ...(showSql && { sql: '1' }) });
  const setPage = value => setSearch({ report: key, page: value, ...(showSql && { sql: '1' }) });
  const toggleSql = () => {
    const next = new URLSearchParams(search);
    if (showSql) next.delete('sql');
    else next.set('sql', '1');
    setSearch(next, { replace: true });
  };
  if (!key) return <ReportOverview choose={choose} />;
  const [title, description, Icon, columns] = reports[key];
  return <>
    <PageHeading title="Reports"><Link to="/reports" className="button secondary">Report overview</Link></PageHeading>
    <div className="report-layout">
      <ReportMenu selected={key} choose={choose} />
      <section className="panel">
        <div className="panel-head"><div><h2>{title}</h2><p>{description}</p></div><Button aria-pressed={showSql} onClick={toggleSql}><Code2 size={17} />{showSql ? 'Hide SQL' : 'Show SQL'}</Button></div>
        {showSql && report.meta?.sql && <pre className="sql-code"><code>{report.meta.sql}</code></pre>}
        <ReportResults report={report} columns={columns} icon={Icon} page={page} setPage={setPage} />
      </section>
    </div>
  </>;
}

export function LiveSql() {
  const [search, setSearch] = useSearchParams();
  const requested = search.get('query');
  const key = Object.hasOwn(reports, requested) ? requested : 'category-count';
  const requestedPage = Number(search.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const [title, description, Icon, columns] = reports[key];
  const report = useResource('/reports/' + key + '?page=' + page);
  const choose = id => setSearch({ query: id });
  const setPage = value => setSearch({ query: key, page: value });
  const returned = report.data?.length;

  return <>
    <PageHeading title="Live SQL Query" description="Run read-only report queries against your directory." />
    <div className="report-layout">
      <div className="sql-presets">
        <h2>Preset queries</h2>
        <ReportMenu selected={key} choose={choose} label="Preset queries" />
      </div>
      <div className="sql-workspace">
        <section className="panel">
          <div className="panel-head">
            <div><h2>{title}</h2><p>{description}</p></div>
            <Button variant="primary" onClick={report.retry} disabled={report.loading}>
              {report.loading ? <Spinner /> : <Play size={14} />} Run query
            </Button>
          </div>
          {report.meta?.sql && <pre className="sql-code" aria-label="SQL statement"><code>{report.meta.sql}</code></pre>}
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Results</h2>
            <span className="sql-status" role="status">
              {report.loading ? 'Running query…' : returned != null ? number(returned) + (returned === 1 ? ' row' : ' rows') + (page > 1 || report.meta?.hasMore ? ' on this page' : '') : ''}
            </span>
          </div>
          <ReportResults report={report} columns={columns} icon={Icon} page={page} setPage={setPage} />
        </section>
      </div>
    </div>
  </>;
}

export function Activity() {
  const [page, setPage] = useState(1);
  const result = useResource('/activity?page=' + page);
  return <>
    <PageHeading title="Activity history" />
    <section className="panel activity-panel"><div className="panel-head"><h2>Contact changes</h2><ActivityIcon className="panel-icon" size={17} /></div>
      {result.loading ? <Skeleton lines={7} /> : result.error ? <ErrorState error={result.error} retry={result.retry} /> : <ActivityList rows={result.data} timeline />}
      {(page > 1 || result.meta?.hasMore) && <Pager page={page} previous={page > 1 ? () => setPage(page - 1) : null} next={result.meta?.hasMore ? () => setPage(page + 1) : null} />}
    </section>
  </>;
}

export function Analytics() {
  const result = useResource('/analytics');
  const data = result.data;
  const monthly = data?.monthly.map(row => ({ ...row, added: Number(row.added), cumulative: Number(row.cumulative), label: monthName(Number(row.month.slice(-2))) }));
  const months = data && Array.from({ length: 12 }, (_, index) => ({ label: monthName(index + 1), value: Number(data.birthdayMonths.find(item => item.month === index + 1)?.total || 0) }));
  return <>
    <PageHeading title="Analytics" />
    {result.loading ? <div className="panel"><Skeleton lines={7} /></div> : result.error ? <ErrorState error={result.error} retry={result.retry} /> :
      data && <div className="analytics-grid">
        <DataChart type="area" title="Contact growth" subtitle="Cumulative count over the last 12 months" data={monthly} value="cumulative" />
        <DataChart title="Monthly additions" subtitle="Contacts created in the last 12 months" data={monthly} value="added" series="Added" />
        <DataChart title="Contacts by category" data={data.categories} label="category_name" value="contact_count" />
        <DataChart title="Favourite distribution" type="pie" data={[{ label: 'Favourites', value: Number(data.summary.favourites) }, { label: 'Other contacts', value: Number(data.summary.contacts) - Number(data.summary.favourites) }]} height={205} />
        <DataChart title="Birthdays by month" subtitle={number(data.summary.with_birthday) + ' contacts with a recorded birthday'} data={months} series="Birthdays" />
      </div>}
  </>;
}
