import { Activity, Pencil, Plus, Trash2 } from 'lucide-react';
import { timeLabel } from '../utils/format.js';
import { Empty } from './common.jsx';

const actions = { INSERT: ['Added', Plus, 'add'], UPDATE: ['Updated', Pencil, 'edit'], DELETE: ['Deleted', Trash2, 'delete'] };
export function ActivityList({ rows = [], timeline = false }) {
  if (!rows.length) return <Empty icon={Activity} title="No activity yet" description="Contact changes will appear here." />;
  return <div className={timeline ? 'activity-list timeline' : 'activity-list'}>{rows.map(row => {
    const [verb, Icon, tone] = actions[row.action];
    return <div className="activity-row" key={row.log_id}>
      <span className={'activity-icon ' + tone}><Icon size={17} /></span>
      <p>{verb} <strong>{row.contact_name}</strong></p>
      <time dateTime={row.action_time}>{timeLabel(row.action_time)}</time>
    </div>;
  })}</div>;
}
