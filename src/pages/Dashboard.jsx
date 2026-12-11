import { Link, useOutletContext } from 'react-router-dom';
import { ArrowRight, Gift } from 'lucide-react';
import { useApp } from '../context/Providers.jsx';
import { useResource } from '../utils/hooks.js';
import { birthdayLabel, dateLabel, number, shareLabel } from '../utils/format.js';
import { Avatar, Badge, DistributionList, Empty, ErrorState, Skeleton } from '../components/common.jsx';
import { ActivityList } from '../components/ActivityList.jsx';

const metrics = [
  ['Total contacts', 'contacts', '/contacts'],
  ['Categories', 'categories', '/categories'],
  ['Favourite contacts', 'favourites', '/favorites'],
];

function Resource({ resource, children }) {
  if (resource.loading) return <Skeleton />;
  if (resource.error) return <ErrorState error={resource.error} retry={resource.retry} />;
  return children(resource.data);
}

export default function Dashboard() {
  const { user } = useApp();
  const { directoryStats: summary, birthdays } = useOutletContext();
  const recent = useResource('/dashboard/recent');
  const activity = useResource('/activity?limit=4');
  const date = new Intl.DateTimeFormat('en-IN', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date());
  const total = Number(summary.data?.contacts || 0);
  const categoryItems = summary.data?.category_breakdown.map(({ category_name, contact_count }) => ({
    label: category_name,
    value: Number(contact_count),
    detail: number(contact_count) + ' · ' + shareLabel(contact_count, total),
  }));

  return <>
    <header className="directory-intro">
      <div>
        <p className="dashboard-date">{date}</p>
        <h1>Welcome back, {user.name.split(' ')[0]}</h1>
        {summary.data && birthdays.data && <p className="intro-summary">
          {number(summary.data.categories)} {Number(summary.data.categories) === 1 ? 'category' : 'categories'}
          <span aria-hidden="true"> / </span>
          {number(birthdays.data.length)} {birthdays.data.length === 1 ? 'birthday' : 'birthdays'} in the next 7 days
        </p>}
      </div>
      <Link to="/contacts" className="button secondary">Browse directory <ArrowRight size={15} /></Link>
    </header>

    <div className="stat-strip" aria-label="Contact statistics">
      {metrics.map(([label, key, to]) => <div className="strip-stat" key={key}>
        <span className="stat-label">{label}</span>
        <div className="strip-value">
          <Link to={to} aria-label={(summary.data ? number(summary.data[key]) : '–') + ' ' + label}>
            {summary.data ? number(summary.data[key]) : '—'}
          </Link>
          {key === 'contacts' && summary.data && <Link className="stat-note" to="/reports?report=monthly-contacts">+{number(summary.data.this_month)} this month</Link>}
        </div>
      </div>)}
    </div>
    {summary.error && <ErrorState error={summary.error} retry={summary.retry} />}

    <div className="dashboard-grid overview-grid">
      <section className="birthday-panel">
        <div className="section-heading">
          <div><h2>Upcoming birthdays</h2><p>Next 7 days · UTC</p></div>
          <Link className="text-link" to="/reports?report=upcoming-birthdays">Birthday report <ArrowRight size={14} /></Link>
        </div>
        <div className="panel birthday-list"><Resource resource={birthdays}>{rows => rows?.length ? <div>
          {rows.slice(0, 4).map(person => <Link className={'compact-row' + (person.days_until === 0 ? ' birthday-today' : '')} key={person.contact_id} to={'/contacts/' + person.contact_id}>
            <Avatar name={person.name} photo={person.photo_url} />
            <div><strong>{person.name}</strong><small>{person.category_name} · {birthdayLabel(person.next_birthday)}</small></div>
            {person.days_until === 0 && <span className="today-badge">Birthday today</span>}
          </Link>)}
        </div> : <Empty icon={Gift} title="No birthdays in the next 7 days" />}</Resource></div>
      </section>

      <section>
        <div className="section-heading">
          <div><h2>Contacts per category</h2><p>Share of your directory</p></div>
          <Link className="text-link" to="/categories">Manage categories <ArrowRight size={14} /></Link>
        </div>
        <div className="panel">
          {summary.loading ? <Skeleton lines={6} /> : categoryItems?.length ?
            <DistributionList items={categoryItems} scale={total} /> : <Empty title="No categories to show" />}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Recently added</h2><Link className="text-link" to="/contacts?sort=newest">View all <ArrowRight size={14} /></Link></div>
        <Resource resource={recent}>{rows => rows?.length ? <div className="table-scroll">
          <table className="recent-table">
            <thead><tr><th scope="col">Name</th><th scope="col">Category</th><th scope="col" className="recent-date">Added</th></tr></thead>
            <tbody>{rows.map(person => <tr key={person.contact_id}>
              <td><Link className="contact-person" to={'/contacts/' + person.contact_id}>
                <Avatar name={person.name} photo={person.photo_url} />
                <span><strong title={person.name}>{person.name}</strong><small>{person.email || person.phone}</small></span>
              </Link></td>
              <td><Badge>{person.category_name}</Badge></td>
              <td className="recent-date">{dateLabel(person.created_at)}</td>
            </tr>)}</tbody>
          </table>
        </div> : <Empty title="No contacts yet" description="Add a contact to start your address book." />}</Resource>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Recent activity</h2><Link className="text-link" to="/activity">View history <ArrowRight size={14} /></Link></div>
        <Resource resource={activity}>{rows => <ActivityList rows={rows} />}</Resource>
      </section>
    </div>
  </>;
}
