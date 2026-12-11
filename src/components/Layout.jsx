import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion';
import { Activity, ArrowUp, BarChart3, Bell, BookOpen, ChevronDown, ChevronRight, ChevronsLeft, ContactRound, Gift, LayoutDashboard, LogOut, Menu, Moon, Plus, Search, Settings, SquareTerminal, Star, Sun, Tags, X } from 'lucide-react';
import { Avatar, Brand, Button, Empty, ErrorState, Skeleton } from './common.jsx';
import { useApp } from '../context/Providers.jsx';
import { useDebounced, useResource } from '../utils/hooks.js';
import { birthdayLabel, number } from '../utils/format.js';
import { messageFor } from '../services/api.js';
import ContactForm from './ContactForm.jsx';

const groups = [
  ['Workspace', [['Dashboard', '/', LayoutDashboard], ['All Contacts', '/contacts', ContactRound], ['Favourites', '/favorites', Star], ['Categories', '/categories', Tags]]],
  ['Insights', [['Analytics', '/analytics', BarChart3], ['Reports', '/reports', BookOpen], ['Live SQL Query', '/sql', SquareTerminal], ['Activity History', '/activity', Activity]]],
];
const pageTitles = new Map(groups.flatMap(([, items]) => items.map(([label, route]) => [route, label])));
pageTitles.set('/settings', 'Settings');
const fade = { duration: 0.16, ease: 'easeOut' };

export default function Layout() {
  const { user, toast, signOut, theme, setTheme } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [open, setOpen] = useState('');
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const menuTrigger = useRef(null);
  const drawerClose = useRef(null);
  const reducedMotion = useReducedMotion();
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', y => {
    const belowFold = y > 440;
    if (belowFold !== showBackToTop) setShowBackToTop(belowFold);
  });
  const contactDetail = location.pathname.startsWith('/contacts/');
  const pageTitle = pageTitles.get(location.pathname) || 'Dashboard';
  const debounced = useDebounced(search.trim());
  const matches = useResource(open === 'search' && debounced ? '/contacts?limit=5&search=' + encodeURIComponent(debounced) : null);
  const birthdays = useResource('/dashboard/birthdays');
  const directoryStats = useResource('/dashboard/stats');
  const navCounts = { '/contacts': directoryStats.data?.contacts, '/favorites': directoryStats.data?.favourites, '/categories': directoryStats.data?.categories };
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const closeMenus = () => { setOpen(''); setMobile(false); };
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [location.pathname]);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 861px)');
    const onResize = event => { if (event.matches) setMobile(false); };
    media.addEventListener('change', onResize);
    return () => media.removeEventListener('change', onResize);
  }, []);
  useEffect(() => {
    if (mobile) drawerClose.current?.focus();
  }, [mobile]);

  const dismissDrawer = () => {
    setMobile(false);
    requestAnimationFrame(() => menuTrigger.current?.focus());
  };
  useEffect(() => {
    const onKey = event => {
      if (event.key === 'Escape') {
        setOpen('');
        if (mobile) dismissDrawer();
      }
      if (!mobile && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        document.getElementById('global-search')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobile]);
  const toggle = name => setOpen(value => value === name ? '' : name);
  const logOut = () => signOut().catch(error => toast(messageFor(error), true));
  const editContact = contact => setEditor({ contact });
  const nav = ([label, to, Icon]) => <NavLink end={to !== '/contacts'} to={to} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')} key={to} title={label} onClick={closeMenus}>
    <Icon size={16} strokeWidth={1.8} /><span>{label}</span>
    {navCounts[to] != null && <span className="nav-count" aria-hidden="true">{number(navCounts[to])}</span>}
  </NavLink>;
  const popup = (name, body) => <AnimatePresence>{open === name && <motion.div className={'popover ' + name}
    initial={{ opacity: 0, y: -3 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={fade}>{body}</motion.div>}</AnimatePresence>;

  return <div className={'shell ' + (collapsed ? 'collapsed' : '')}>
    {mobile && <div className="mobile-shade" onClick={dismissDrawer} />}
    <aside id="workspace-nav" className={'sidebar ' + (mobile ? 'mobile-open' : '')} aria-label="Workspace navigation">
      <div className="sidebar-head">
        <Link to="/" className="brand-link" onClick={closeMenus} aria-label="Connectly home"><Brand /></Link>
        <button ref={drawerClose} className="icon-button drawer-close" aria-label="Close menu" onClick={dismissDrawer}><X size={20} /></button>
      </div>
      <nav className="side-navigation" aria-label="Main navigation">{groups.map(([label, entries]) => <div className="nav-group" key={label}><p>{label}</p>{entries.map(nav)}</div>)}</nav>
      <div className="side-bottom">{nav(['Settings', '/settings', Settings])}
        <button className="nav-link collapse-control" onClick={() => setCollapsed(value => !value)} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}><ChevronsLeft size={18} /><span>Collapse sidebar</span></button>
      </div>
    </aside>
    <div className="main-shell" inert={mobile}>
      <header className="topbar">
        <div className="topbar-context">
          <button ref={menuTrigger} className="icon-button mobile-menu" aria-label="Open menu" aria-expanded={mobile} aria-controls="workspace-nav" onClick={() => { setOpen(''); setMobile(true); }}><Menu size={20} /></button>
          {contactDetail ? <nav className="workspace-title breadcrumbs" aria-label="Breadcrumb">
            <Link to="/contacts">Contacts</Link><ChevronRight size={14} /><span aria-current="page">Contact details</span>
          </nav> : <span className="workspace-title"><span className="workspace-prefix">Workspace <span aria-hidden="true">/</span></span> {pageTitle}</span>}
        </div>
        <div className="search-wrap">
          <form className="global-search" onSubmit={event => { event.preventDefault(); navigate('/contacts?q=' + encodeURIComponent(search.trim())); setOpen(''); }}>
            <Search size={18} /><input id="global-search" value={search} maxLength={100} onFocus={() => setOpen('search')} onChange={event => { setSearch(event.target.value); setOpen('search'); }} placeholder="Search contacts..." aria-label="Global search" />
            {search ? <button type="button" className="icon-button" aria-label="Clear global search" onClick={() => setSearch('')}><X size={15} /></button> : <kbd>Ctrl K</kbd>}
          </form>
          {popup('search', search.trim() ? <>
            {matches.error ? <ErrorState error={matches.error} retry={matches.retry} /> : matches.loading || debounced !== search.trim() ? <Skeleton lines={2} /> :
              matches.data?.length ? matches.data.map(person => <Link className="popover-row" key={person.contact_id} to={'/contacts/' + person.contact_id} onClick={() => { setOpen(''); setSearch(''); }}>
                <Avatar name={person.name} photo={person.photo_url} /><span><strong>{person.name}</strong><small>{person.phone}</small></span>
              </Link>) : <Empty title="No matching contacts" icon={Search} />}
            <button className="popover-link" onClick={() => { navigate('/contacts?q=' + encodeURIComponent(search.trim())); setOpen(''); }}>View search results</button>
          </> : <p className="popover-tip">Search by name, phone number or email.</p>)}
        </div>
        <div className="top-actions">
          <button className="icon-button theme-shortcut" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => setTheme(dark ? 'light' : 'dark')}>{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
          <Button variant="primary" className="top-add" onClick={() => { setOpen(''); editContact(null); }} aria-label="Add contact"><Plus size={19} /><span>Add Contact</span></Button>
          <div className="top-pop"><button className="icon-button notification" aria-expanded={open === 'notifications'} aria-label="Notifications" onClick={() => toggle('notifications')}><Bell size={20} />{birthdays.data?.length > 0 && <i />}</button>
            {popup('notifications', <><div className="popover-heading">Birthday reminders</div>{birthdays.error ? <ErrorState error={birthdays.error} retry={birthdays.retry} /> : birthdays.loading ? <Skeleton lines={2} /> :
              birthdays.data?.length ? birthdays.data.map(person => <Link key={person.contact_id} to={'/contacts/' + person.contact_id} className="popover-row" onClick={closeMenus}><span className="tiny-icon"><Gift size={17} /></span><span><strong>{person.name}</strong><small>{person.days_until === 0 ? 'Birthday today' : birthdayLabel(person.next_birthday)}</small></span></Link>) :
                <Empty icon={Gift} title="No upcoming birthdays" />}</>)}
          </div>
          <div className="top-pop profile-pop"><button className="profile-trigger" aria-label="Account menu" aria-expanded={open === 'profile'} onClick={() => toggle('profile')}><Avatar name={user.name} size="small" /><span>{user.name.split(' ')[0]}</span><ChevronDown size={15} /></button>
            {popup('profile', <><div className="popover-profile"><strong>{user.name}</strong><small>{user.email}</small></div>
              <Link className="popover-row" to="/settings" onClick={closeMenus}><Settings size={17} />Account settings</Link>
              <button className="popover-row" onClick={logOut}><LogOut size={17} />Sign out</button></>)}
          </div>
        </div>
      </header>
      {open && <button className="menu-dismiss" tabIndex={-1} aria-label="Dismiss menu" onClick={() => setOpen('')} />}
      <motion.main className="content" key={location.pathname} initial={reducedMotion ? false : { opacity: 0.86 }} animate={{ opacity: 1 }} transition={fade}>
        <Suspense fallback={<div className="panel"><Skeleton lines={6} /></div>}><Outlet context={{ editContact, directoryStats, birthdays }} /></Suspense>
      </motion.main>
      <AnimatePresence>
        {showBackToTop && !open && <motion.button className="back-to-top" aria-label="Back to top" type="button"
          initial={reducedMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}
          onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' })}>
          <ArrowUp size={19} />
        </motion.button>}
      </AnimatePresence>
    </div>
    {editor && <ContactForm contact={editor.contact} onClose={() => setEditor(null)} />}
  </div>;
}
