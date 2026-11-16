"use client";
import { useMemo, useState } from "react";
import {
  ApiError,
  createFixList,
  type TeamPerson,
  type TicketDetail,
  type TicketPriority,
} from "@/lib/api";
import { Dialog } from "@/components/ui/dialog";
import type { TicketItem } from "@/components/results/Workspace";
import { Spans } from "@/components/results/Rows";
import { plural } from "@/lib/format";
import { severityWord, TICKET_PRIORITY_TEXT } from "@/lib/vocab";
import { PeoplePicker } from "./parts";

const PRIORITIES: TicketPriority[] = ["low", "medium", "high", "urgent"];

/** A starting priority from the AI severity of what is ticketed: any high-severity item makes the list high. */
function suggestedPriority(items: TicketItem[]): TicketPriority {
  return items.some((i) => i.view?.severity === "high") ? "high" : "medium";
}

/**
 * The fix list as tickets (project manager): one website ticket with a sub-ticket per difference marked "Needs fix".
 * The list comes first — what will be ticketed, each item as it reads in the review — and items can be left out;
 * then the few settings every sub-ticket shares.
 */
export function FixListDialog({
  pid,
  checkId,
  people,
  items,
  title: initialTitle,
  alreadyTicketed = 0,
  onClose,
  onCreated,
}: {
  pid: string;
  checkId: string;
  people: TeamPerson[];
  items: TicketItem[];
  title: string;
  /** Items of the fix list left out because they already have a ticket. */
  alreadyTicketed?: number;
  onClose: () => void;
  onCreated: (t: TicketDetail, skipped: number) => void;
}) {
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(items.map((i) => i.diff_key)),
  );
  const [open, setOpen] = useState<string | null>(null);
  const [title, setTitle] = useState(initialTitle);
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [priority, setPriority] = useState<TicketPriority>(() =>
    suggestedPriority(items),
  );
  const suggested = useMemo(() => suggestedPriority(items), [items]);
  // the one frontend developer, when there is exactly one, is who fixes a website: picked for you
  const [assignees, setAssignees] = useState<string[]>(() => {
    const fe = people.filter((p) => p.role === "frontend");
    return fe.length === 1 ? [fe[0].id] : [];
  });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const chosen = items.filter((i) => picked.has(i.diff_key));
  const all = chosen.length === items.length;
  const ready = !!title.trim() && chosen.length > 0 && !busy;

  const toggle = (k: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await createFixList(pid, {
        title: title.trim(),
        description: note.trim(),
        priority,
        assignees,
        check_id: checkId,
        items: chosen.map(({ diff_key, title, description }) => ({
          diff_key,
          title,
          description,
        })),
      });
      onCreated(r.ticket, r.skipped.length);
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : String(x));
      setBusy(false);
    }
  }

  return (
    <Dialog title="Create a fix list" onClose={onClose} className="dlg-fix">
      <form className="dlg-form fx" onSubmit={(e) => void submit(e)}>
        <p className="dlg-text fx-lead">
          One ticket for this check, with a sub-ticket for each difference you
          marked <b>Needs fix</b>.
          {alreadyTicketed > 0 && (
            <>
              {" "}
              {plural(alreadyTicketed, "other item")} already{" "}
              {alreadyTicketed === 1 ? "has a ticket" : "have tickets"} and{" "}
              {alreadyTicketed === 1 ? "is" : "are"} left out.
            </>
          )}
        </p>

        {/* ---------- what will be ticketed ---------- */}
        <section className="fx-sec" aria-labelledby="fx-items-h">
          <div className="fx-sec-head">
            <h3 id="fx-items-h">
              Sub-tickets{" "}
              <span className="fx-count">
                {chosen.length === items.length
                  ? items.length
                  : `${chosen.length} of ${items.length}`}
              </span>
            </h3>
            {items.length > 1 && (
              <button
                type="button"
                className="fx-link"
                onClick={() =>
                  setPicked(
                    all ? new Set() : new Set(items.map((i) => i.diff_key)),
                  )
                }
              >
                {all ? "Leave all out" : "Include all"}
              </button>
            )}
          </div>
          <ul className="fx-list">
            {items.map((it) => {
              const v = it.view;
              const on = picked.has(it.diff_key);
              const expanded = open === it.diff_key;
              return (
                <li
                  key={it.diff_key}
                  className={`fx-item ${on ? "" : "fx-off"}`}
                >
                  <input
                    type="checkbox"
                    className="fx-check"
                    checked={on}
                    onChange={() => toggle(it.diff_key)}
                    disabled={busy}
                    aria-label={`Include ${it.title}`}
                  />
                  <div className="fx-main">
                    <div className="fx-top">
                      {v && <span className="fx-n">#{v.n}</span>}
                      <span className="fx-kind">{v?.kind ?? it.title}</span>
                      {v?.severity && (
                        <span className={`fx-sev fx-sev-${v.severity}`}>
                          {severityWord(v.severity)}
                        </span>
                      )}
                      {v && (
                        <span className="fx-where" dir="auto">
                          {v.where}
                        </span>
                      )}
                    </div>
                    {v && (
                      <>
                        {v.changes.length > 0 && !expanded ? (
                          <div className="fx-changes">
                            {v.changes.map((c, k) => (
                              <span key={k} dir="auto" className="chg">
                                {!(c.del && c.ins) && (
                                  <span className="fx-chg-tag">
                                    {c.del ? "Removed" : "Added"}
                                  </span>
                                )}
                                {c.del && (
                                  <span className="chg-del">{c.del}</span>
                                )}
                                {c.del && c.ins && (
                                  <span className="chg-arrow">→</span>
                                )}
                                {c.ins && (
                                  <span className="chg-ins">{c.ins}</span>
                                )}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div
                            className={`fx-panes ${expanded ? "fx-panes-open" : ""}`}
                          >
                            <div className="fx-pane">
                              <span className="col-label col-approved">
                                Approved
                              </span>
                              {v.extra ? (
                                <span className="fx-empty">
                                  Not in the approved content.
                                </span>
                              ) : (
                                <Spans segs={v.left} className="fx-txt" />
                              )}
                            </div>
                            <div className="fx-pane">
                              <span className="col-label">{v.head}</span>
                              {v.missing ? (
                                <span className="fx-missing">
                                  ⁁ {v.missing}
                                </span>
                              ) : (
                                <Spans segs={v.right} className="fx-txt" />
                              )}
                            </div>
                          </div>
                        )}
                        {expanded && v.reason && (
                          <p className="fx-reason" dir="auto">
                            <b>Model’s reason</b> {v.reason}
                          </p>
                        )}
                        {v.note && (
                          <p className="fx-note" dir="auto">
                            <b>Your note</b> {v.note}
                          </p>
                        )}
                        <button
                          type="button"
                          className="fx-link fx-more"
                          aria-expanded={expanded}
                          onClick={() => setOpen(expanded ? null : it.diff_key)}
                        >
                          {expanded ? "Show less" : "Show full text"}
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* ---------- what every sub-ticket shares ---------- */}
        <section className="fx-sec fx-settings" aria-label="Ticket settings">
          <label className="fld">
            <span>Ticket title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              dir="auto"
              required
              disabled={busy}
            />
          </label>
          {noteOpen ? (
            <label className="fld">
              <span>Note for the whole list</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                dir="auto"
                autoFocus
                disabled={busy}
                placeholder="Context for whoever picks this up: deadline, release, who to ask…"
              />
            </label>
          ) : (
            <button
              type="button"
              className="fx-link fx-add-note"
              onClick={() => setNoteOpen(true)}
            >
              + Add a note for the whole list
            </button>
          )}
          <div className="fx-row">
            <div className="fld">
              <span>
                Priority
                {priority === suggested && suggested === "high" && (
                  <em className="fx-hint"> · suggested, high-severity items</em>
                )}
              </span>
              <div className="fx-seg" role="radiogroup" aria-label="Priority">
                {PRIORITIES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={priority === p}
                    className={`fx-seg-btn ${priority === p ? "on" : ""} fx-pri-${p}`}
                    onClick={() => setPriority(p)}
                    disabled={busy}
                  >
                    {TICKET_PRIORITY_TEXT[p]}
                  </button>
                ))}
              </div>
            </div>
            <div className="fld">
              <span>Who fixes them</span>
              <PeoplePicker
                people={people}
                value={assignees}
                onChange={setAssignees}
                disabled={busy}
                kind="website"
              />
              {!assignees.length && (
                <span className="fx-warn">
                  Nobody picked: the sub-tickets wait unassigned until you
                  assign them.
                </span>
              )}
            </div>
          </div>
        </section>

        {err && (
          <div role="alert" className="field-err">
            {err}
          </div>
        )}

        <div className="fx-foot">
          <p className="fx-next">
            <b>What happens next:</b>{" "}
            {assignees.length
              ? "they fix each item and mark it done"
              : "whoever you assign fixes each item and marks it done"}
            ; the content team re-runs the check, and fixed items close by
            themselves.
          </p>
          <div className="dlg-actions">
            <button type="button" className="btn btn-lg" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-lg btn-primary"
              disabled={!ready}
            >
              {busy
                ? "Creating…"
                : chosen.length
                  ? `Create fix list · ${plural(chosen.length, "item")}`
                  : "Pick at least one item"}
            </button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
