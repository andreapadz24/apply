"use client";
import { tr } from "../../lib/apply/i18n";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  BriefcaseBusiness, CalendarClock, CalendarDays, Clock3, Focus, Gift, Send, Target, CheckCircle2, ChevronDown, CircleX,
} from "lucide-react";
import {
  ACTIVE, FOLLOW_UP_DAYS, STATUSES, daysSince, formatDay, formatMoment, formatSalary, romeNow, statusInfo, todayLabel,
  type ApplicationSummary,
} from "../../lib/apply/model";
import { CompanyLogo, Empty, LocationLine, StatusPill, WorkTag } from "./elements";

import {applicationQueues,matchesPreset,type Preset} from "../../lib/apply/rules";
export {matchesPreset,type Preset} from "../../lib/apply/rules";

const metrics = [
  { key: "sent", get title(){return tr("Candidature inviate");}, icon: Send },
  { key: "active", get title(){return tr("Selezioni in corso");}, icon: Focus },
  { key: "meetings", get title(){return tr("Colloqui programmati");}, icon: CalendarDays },
  { key: "offers", get title(){return tr("Offerte ricevute");}, icon: Gift },
  { key: "rejected", get title(){return tr("Candidature rifiutate");}, icon: CircleX },
] as const;

export const metricLabels = Object.fromEntries(metrics.map((item) => [item.key, item.title])) as Record<Preset, string>;

function Distribution({ apps }: { apps: ApplicationSummary[] }) {
  const groups = [...STATUSES, null].map((status) => ({
    ...statusInfo(status), count: apps.filter((app) => app.status === status).length,
  })).filter((group) => group.count);
  return (
    <section className="distribution">
      <header className="section-head"><h2>{tr("Distribuzione per stato")}</h2><span className="section-meta">{apps.length} {apps.length === 1 ? tr("candidatura") : tr("candidature")}</span></header>
      {apps.length ? <>
        <div className="distribution-bar" aria-hidden="true">
          {groups.map((group) => <span className={"tone-" + group.tone} key={group.label} style={{ flexGrow: group.count }} />)}
        </div>
        <ul className="distribution-legend">{groups.map((group) => (
          <li key={group.label} className={"tone-" + group.tone}><span className="status-dot" />{group.label}<strong>{group.count}</strong></li>
        ))}</ul>
      </> : <p className="muted text-small">{tr("La distribuzione apparirà dopo la prima candidatura.")}</p>}
    </section>
  );
}

function CareerCarousel({ apps, open }: { apps: ApplicationSummary[]; open: (id: string) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const frame = useRef<number | null>(null);
  const geometry = useRef({ width: 0, max: 0, cards: [] as { left: number; width: number }[] });
  const [view, setView] = useState({ max: 0, ratio: 1, start: 1, end: 1 });
  const lastView = useRef(view);
  // The range's native thumb owns its position while dragging. Scroll events only
  // synchronize once per paint; pixel updates do not re-render the cards.
  const sync = useCallback(() => {
    const node = track.current;
    if (!node) return;
    const { width, max, cards } = geometry.current;
    const left = Math.max(0, Math.min(max, node.scrollLeft));
    const range = slider.current;
    if (range) {
      if (Number(range.max) !== max) range.max = String(max);
      if (Math.abs(Number(range.value) - left) > .5) range.value = String(Math.round(left));
    }
    let first = 0, last = 0, nearest = 1, closestPortion = -1;
    for (let index = 0; index < cards.length; index++) {
      const card = cards[index];
      const overlap = Math.max(0, Math.min(card.left + card.width, left + width) - Math.max(card.left, left));
      const portion = card.width ? overlap / card.width : 0;
      if (portion > closestPortion) { nearest = index + 1; closestPortion = portion; }
      if (portion >= .5) { if (!first) first = index + 1; last = index + 1; }
    }
    const next = { max, ratio: width + max ? width / (width + max) : 1, start: first || nearest, end: last || nearest };
    const current = lastView.current;
    if (current.max !== next.max || current.ratio !== next.ratio || current.start !== next.start || current.end !== next.end) {
      lastView.current = next;
      setView(next);
    }
  }, []);
  const schedule = useCallback(() => {
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => { frame.current = null; sync(); });
  }, [sync]);
  useLayoutEffect(() => {
    const node = track.current;
    if (!node) return;
    const measure = () => {
      const width = node.clientWidth;
      geometry.current = {
        width, max: Math.max(0, node.scrollWidth - width),
        cards: Array.from(node.children, child => ({ left: (child as HTMLElement).offsetLeft, width: (child as HTMLElement).offsetWidth })),
      };
      sync();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    Array.from(node.children).forEach(child => observer.observe(child));
    measure();
    return () => {
      observer.disconnect();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, [apps.length, sync]);
  function scrollToPosition(value: number) {
    const node = track.current;
    if (!node) return;
    node.scrollLeft = Math.max(0, Math.min(geometry.current.max, value));
    schedule();
  }
  if (!apps.length) return <Empty compact icon={<BriefcaseBusiness size={20} />} title={tr("Nessuna candidatura da seguire")} />;
  return (
    <div className="career-carousel">
      <div className="career-carousel-track" id="ongoing-carousel-track" ref={track} onScroll={schedule} tabIndex={0}
        role="region" aria-label={tr("Candidature da seguire, scorri orizzontalmente")}>
        {apps.map(app => (
          <button type="button" className={"recent-tile carousel-tile tone-" + statusInfo(app.status).tone}
            onClick={() => open(app.id)} key={app.id}>
            <span className="recent-tile-top"><CompanyLogo app={app} /><span><strong>{app.company}</strong><small>{app.appliedDate ? formatDay(app.appliedDate) : tr("Data non indicata")}</small></span></span>
            <strong className="recent-tile-role">{app.role}</strong>
            <span className="recent-tile-pay">{formatSalary(app)}</span>
            <LocationLine app={app} />
            <span className="recent-tile-bottom"><WorkTag app={app} /><StatusPill status={app.status} /></span>
          </button>
        ))}
      </div>
      <div className="carousel-footer carousel-scrollbar-footer" hidden={view.max <= 3}>
        <span className="carousel-position">
          <span className="carousel-position-sizer" aria-hidden="true">{apps.length}–{apps.length} {tr("di")} {apps.length}</span>
          <span>{view.start === view.end ? view.start : view.start + "–" + view.end} {tr("di")} {apps.length}</span>
        </span>
        <input ref={slider} type="range" className="carousel-scrollbar" min={0} max={view.max} step={1} defaultValue={0}
          onInput={event => scrollToPosition(Number(event.currentTarget.value))}
          aria-label={tr("Scorri candidature a destra e sinistra")} aria-controls="ongoing-carousel-track"
          aria-valuetext={tr("{0} di {1} candidature",view.start === view.end ? view.start : view.start + "–" + view.end,apps.length)}
          style={{"--scroll-thumb-size": (view.ratio * 100) + "%"} as React.CSSProperties}/>
      </div>
    </div>
  );
}

function RejectedArchive({ apps, open, showAll }: { apps: ApplicationSummary[]; open: (id: string) => void; showAll: () => void }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <section className="rejected-archive surface" aria-labelledby="rejected-archive-title">
      <header className="section-head archive-head">
        <h2 id="rejected-archive-title"><span className="archive-icon"><CircleX size={21}/></span> {tr("Rifiutate")+" "}<span className="archive-count">{apps.length}</span></h2>
        <button type="button" className="text-button" onClick={showAll}>{tr("Vedi tutte")}</button>
      </header>
      {apps.length ? <>
        <p className="archive-subtitle">{tr("Fuori dalle candidature da seguire, sempre nello storico.")}</p>
        <div className="archive-list">
          {(expanded ? apps : apps.slice(0, 5)).map(app => (
            <button type="button" className="archive-row" key={app.id} onClick={() => open(app.id)}>
              <CompanyLogo app={app} />
              <span className="archive-row-info"><strong>{app.company}</strong><small>{app.role}</small></span>
              <StatusPill status={app.status} />
            </button>
          ))}
        </div>
        {apps.length > 5 && <button type="button" className="agenda-more archive-more" aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}>{expanded ? tr("Mostra meno") : tr("Mostra altre ") + (apps.length - 5)}<ChevronDown size={16} className={expanded ? "flipped" : ""} /></button>}
      </> : <p className="archive-empty">{tr("Nessuna candidatura rifiutata.")}</p>}
    </section>
  );
}

export function Overview({ apps, now, open, all, showPreset, pendingCount=0, openProspects }: {
  apps: ApplicationSummary[]; now: Date; open: (id: string) => void; all: () => void; showPreset: (value: Preset) => void; pendingCount?:number; openProspects?:()=>void;
}) {
  const wall = romeNow(now);
  const queues=applicationQueues(apps,wall);
  const upcoming=queues.upcoming.slice(0,3);
  const reminders=queues.reminders;
  const [agendaExpanded, setAgendaExpanded] = useState(false);
  const sent = apps.filter((app) => app.everSent).length;
  const active = apps.filter((app) => app.status && ACTIVE.includes(app.status)).length;
  const closed = apps.filter((app) => app.everSent && (app.status === "rejected" || app.status === "offer" || app.status === "withdrawn")).length;
  const today = wall.slice(0, 10);
  const dueNow = reminders.filter(({ due }) => due.slice(0,10) <= today).length;
  const activeRatio = sent ? Math.round(active / sent * 100) : 0;
  const todaySent = apps.filter((app) => app.everSent && app.appliedDate?.slice(0,10) === today).length;
  const {ongoing,rejected}=queues;
  return (
    <div className="view overview">
      <section className="hero" aria-labelledby="overview-title">
        <div className="hero-content">
          <time className="hero-date" dateTime={wall.slice(0, 10)}><CalendarDays size={15} />{todayLabel(now)}</time>
          <h1 id="overview-title">{tr("Your next")+" "}<span>{tr("chapter.")}</span></h1>
          <p className="hero-subtitle">{tr("Un solo posto per ogni candidatura, prossimo passo e nuova opportunità.")}</p>
          <div className="hero-career-actions"><button type="button" className="button hero-button" onClick={all}>{tr("Le mie candidature")}</button>{openProspects && <button type="button" className="button hero-prospect-button" onClick={openProspects}><Target size={18}/>{tr("Da candidare")+" "}<strong>{pendingCount}</strong></button>}</div>
        </div>
        <div className="career-progress" aria-label={tr("Stato della ricerca")}>
          <div className="progress-ring" style={{ "--progress": Math.min(100, activeRatio) + "%" } as React.CSSProperties}><span><strong>{active}</strong><small>{tr("attive")}</small></span></div>
          <div className="progress-summary"><span className="progress-kicker"><Target size={17} /> {tr("IL TUO PERCORSO")}</span><strong>{sent} {sent === 1 ? tr("candidatura inviata") : tr("candidature inviate")}</strong><span>{closed} {tr("selezioni concluse ·")+" "}{active} {tr("in corso")}</span>
            {todaySent > 0 && <span className="progress-today"><CheckCircle2 size={16} /> {todaySent} {todaySent === 1 ? tr("inviata oggi") : tr("inviate oggi")}</span>}
          </div>
        </div>
      </section>

      <div className="metrics" role="group" aria-label={tr("Panoramica della ricerca")}>
        {metrics.map(({ key, title, icon: Icon }) => {
          const value = apps.filter((app) => matchesPreset(app, key, wall)).length;
          return (
            <button key={key} type="button" className="metric" onClick={() => showPreset(key)} aria-label={title + ", " + value}>
              <Icon size={19} className="metric-icon" /><strong key={value}>{value}</strong><span>{title}</span>
            </button>
          );
        })}
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-column">
          <section className="recent" aria-labelledby="ongoing-title">
            <header className="section-head"><h2 id="ongoing-title">{tr("Candidature da seguire")+" "}<span className="carousel-count">{ongoing.length}</span></h2><button className="text-button" type="button" onClick={all}>{tr("Vedi tutte")}</button></header>
            <CareerCarousel apps={ongoing} open={open}/>
          </section>
          <RejectedArchive apps={rejected} open={open} showAll={() => showPreset("rejected")}/>
          <Distribution apps={apps} />
        </div>

        <aside className="agenda" aria-labelledby="agenda-title">
          <header className="section-head"><h2 id="agenda-title">{tr("In agenda")}</h2><CalendarDays size={21} /></header>
          <div className="agenda-summary"><span><Clock3 size={18}/><strong>{dueNow}</strong><small>{tr("da seguire oggi")}</small></span><span><CalendarClock size={18}/><strong>{reminders.length}</strong><small>{tr("follow-up totali")}</small></span></div>
          <section className="agenda-group">
            <h3><CalendarClock size={17} />{tr("Prossimi colloqui")+" "}<span className="agenda-count">{upcoming.length}</span></h3>
            {upcoming.length ? <div className="agenda-list">{upcoming.map((app) => (
              <button type="button" className="agenda-tile" onClick={() => open(app.id)} key={app.id}>
                <CompanyLogo app={app}/><span><strong>{app.company}</strong><small>{formatMoment(app.interviewAt!)}</small></span><span className="agenda-date-chip">{tr("Colloquio")}</span>
              </button>
            ))}</div> : <div className="agenda-empty"><CalendarDays size={20}/><span>{tr("Nessun colloquio programmato.")}</span></div>}
          </section>
          <section className="agenda-group">
            <h3><Clock3 size={17} />{tr("Follow-up")+" "}<span className="agenda-count">{reminders.length}</span></h3>
            {reminders.length ? <div className="agenda-list">{(agendaExpanded ? reminders : reminders.slice(0, 4)).map(({ app, explicit, due }) => {
              const overdue = due.slice(0,10) <= today;
              return <button type="button" className="agenda-tile" key={app.id} onClick={() => open(app.id)}>
                <CompanyLogo app={app}/><span><strong>{app.company}</strong><small>{app.nextStep || tr("Verifica aggiornamenti")}</small></span><span className={"agenda-date-chip" + (overdue ? " overdue" : "")}>{explicit ? formatDay(due) : tr("Da seguire")}</span>
              </button>;
            })}</div> : <div className="agenda-empty"><CheckCircle2 size={20}/><span>{tr("Nessun follow-up da seguire.")}</span></div>}
            {reminders.length > 4 && <button type="button" className="agenda-more" onClick={() => setAgendaExpanded(!agendaExpanded)} aria-expanded={agendaExpanded}>{agendaExpanded ? tr("Mostra meno") : tr("Mostra altri ") + (reminders.length - 4)} <ChevronDown size={16} className={agendaExpanded ? "flipped" : ""} /></button>}
          </section>
        </aside>
      </div>
    </div>
  );
}
