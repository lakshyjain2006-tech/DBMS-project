import { BarChart3 } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Empty } from './common.jsx';
import { number } from '../utils/format.js';

const axis = { fill: 'var(--muted)', fontSize: 11 };
const tip = { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--line)', borderRadius: 8, boxShadow: 'var(--shadow)' };
const tooltip = <Tooltip contentStyle={tip} itemStyle={{ color: 'var(--text)' }} cursor={{ fill: 'var(--soft)' }} />;
const seriesColors = ['var(--blue)', 'var(--chart-muted)'];
const trimTick = value => String(value).length > 13 ? String(value).slice(0, 12) + '…' : value;
const margins = { top: 8, right: 12, left: 0, bottom: 3 };

export function DataChart({ title, subtitle, data, type = 'bar', label = 'label', value = 'value', height = 222, series = 'Contacts' }) {
  const drawn = data?.some(item => Number(item[value]) > 0);
  const axes = <>
    <CartesianGrid vertical={false} stroke="var(--line)" />
    <XAxis dataKey={label} tick={axis} axisLine={false} tickLine={false} tickMargin={9} minTickGap={12} tickFormatter={trimTick} />
    <YAxis width={32} allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
  </>;

  return <section className="panel chart-panel">
    <div className="panel-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div></div>
    {drawn ? <div className="chart-body" style={{ height }}><ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 350, height }}>
      {type === 'pie' ? <PieChart>
        <Pie data={data} dataKey={value} nameKey={label} innerRadius="66%" outerRadius="88%" stroke="none" isAnimationActive={false}>
          {data.map((item, index) => <Cell key={item[label]} fill={seriesColors[index % seriesColors.length]} />)}
        </Pie>{tooltip}
      </PieChart> : type === 'area' ? <AreaChart data={data} margin={margins}>
        {axes}{tooltip}
        <Area type="monotone" dataKey={value} name={series} stroke="var(--blue)" strokeWidth={2} fill="var(--blue-soft)" isAnimationActive={false} />
      </AreaChart> : <BarChart data={data} margin={margins} barCategoryGap="32%">
        {axes}{tooltip}
        <Bar dataKey={value} name={series} fill="var(--blue)" maxBarSize={38} radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>}
    </ResponsiveContainer></div> : <Empty title="No data yet" icon={BarChart3} />}
    {drawn && type === 'pie' && <div className="chart-legend">{data.map((item, index) =>
      <span key={item[label]}><i style={{ background: seriesColors[index % seriesColors.length] }} />{item[label]} <b>{number(item[value])}</b></span>,
    )}</div>}
  </section>;
}
