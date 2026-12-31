import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import type { LiveBoard } from "../../core/live";
import { reportMessage } from "../../core/moderation";
import { CHAT_LIMIT, deleteMessage, getChat, markRead, sayInChat, type ChatMessage } from "../../core/projects";
import { day, failureOf } from "./ProjectsPage";
import { ReportButton } from "./Report";

const joined = (a: ChatMessage[], b: ChatMessage[]) =>
  [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort((x, y) => x.id - y.id);

/** The project's chat, kept up to date by the live connection. `open`: it is on screen. */
export function useChat(project: number, live: LiveBoard, connected: boolean, open: boolean) {
  const [messages, setMessages] = useState<ChatMessage[]>();
  const [older, setOlder] = useState(false);
  const [unread, setUnread] = useState(0);
  const [failure, setFailure] = useState<string>();
  const you = useRef(0);
  /** Messages that an admin hid or showed again while a page was being loaded, which may have the old text. */
  const amended = useRef(new Map<number, ChatMessage>());
  const latest = (all: ChatMessage[]) => all.map((m) => amended.current.get(m.id) ?? m);
  you.current = live.state.people.find((p) => p.id === live.state.you)?.user ?? you.current;

  useEffect(() => live.onChat((event) => {
    if (event.type === "unchat") return setMessages((all) => all?.filter((m) => m.id !== event.id));
    if (event.type === "rechat") {
      amended.current.set(event.message.id, event.message);
      return setMessages((all) => all && latest(all));
    }
    setMessages((all) => all && joined(all, [event.message]));
    if (event.message.user !== you.current) setUnread((n) => n + 1);
  }), [live]);

  // Also after a lost connection, for what was missed and what was deleted meanwhile.
  useEffect(() => {
    if (!connected) return;
    let current = true;
    amended.current.clear();
    getChat(project).then((page) => {
      if (!current) return;
      setMessages(latest(page.messages));
      setOlder(page.older);
      setUnread(page.unread);
    }, (e) => current && setFailure(failureOf(e)));
    return () => { current = false; };
  }, [project, connected]);

  const last = messages?.at(-1)?.id;
  useEffect(() => {
    if (!open || !unread || !last) return;
    const read = () => {
      if (document.visibilityState === "hidden") return;
      markRead(project, last).then((left) => setUnread(left.unread), () => {});
    };
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [project, open, unread, last]);

  const act = useCallback(async (run: () => Promise<void>) => {
    setFailure(undefined);
    try {
      await run();
      return true;
    } catch (e) {
      setFailure(failureOf(e));
      return false;
    }
  }, []);

  return {
    messages, older, unread, failure, you: you.current,
    say: (text: string) => act(async () => {
      const message = await sayInChat(project, text);
      setMessages((all) => joined(all ?? [], latest([message])));
    }),
    report: (id: number, reason: string) => reportMessage(project, id, reason),
    remove: (id: number) => act(async () => {
      await deleteMessage(project, id);
      setMessages((all) => all?.filter((m) => m.id !== id));
    }),
    more: () => act(async () => {
      const page = await getChat(project, messages?.[0]?.id);
      setMessages((all) => joined(latest(page.messages), all ?? []));
      setOlder(page.older);
    }),
  };
}

export function Chat({ chat, owner }: {
  chat: ReturnType<typeof useChat>;
  /** Whether this person owns the project, and so may delete any message. */
  owner: boolean;
}) {
  const { messages, older, failure, you, say, report, remove, more } = chat;
  const [sending, setSending] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  /** The list follows new messages unless someone has scrolled up to read. */
  const following = useRef(true);
  const last = messages?.at(-1)?.id;
  useLayoutEffect(() => {
    if (following.current && list.current) list.current.scrollTop = list.current.scrollHeight;
  });

  async function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSending(true);
    following.current = true;
    if (await say(String(new FormData(form).get("text") ?? ""))) form.reset();
    setSending(false);
  }

  return (
    <div className="chat">
      <div className="messages" ref={list} role="log" aria-label="Chat" tabIndex={0} key={last ? "some" : "none"}
           onScroll={(e) => { const l = e.currentTarget; following.current = l.scrollHeight - l.scrollTop - l.clientHeight < 40; }}>
        {older && <button className="link" onClick={() => { following.current = false; void more(); }}>Show older messages</button>}
        {messages?.length === 0 && <small>Nothing said yet. Everyone in the project can read and write here.</small>}
        {!messages && !failure && <small>Loading…</small>}
        {messages?.map((m) => (
          <article key={m.id} className={m.user === you ? "mine" : undefined}>
            <small><strong>{m.by}</strong>, {day(m.created_at)}</small>
            <p>{m.hidden ? <em>Hidden by an admin</em> : m.text}</p>
            {(m.user === you || owner) && (
              <button className="link" aria-label={`Delete the message by ${m.by}: ${m.text.slice(0, 40)}`} onClick={() => void remove(m.id)}>Delete</button>
            )}{" "}
            {m.user !== you && !m.hidden && (
              <ReportButton what={`the message by ${m.by}`} label={`Report the message by ${m.by}: ${m.text.slice(0, 40)}`} send={(reason) => report(m.id, reason)} />
            )}
          </article>
        ))}
      </div>
      <form onSubmit={post}>
        <textarea name="text" aria-label="Message" rows={2} required maxLength={CHAT_LIMIT} placeholder="Write to everyone in the project"
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    e.currentTarget.form!.requestSubmit();
                  }} />
        <button disabled={sending}>Send</button>
      </form>
      {failure && <p className="error" role="alert">{failure}</p>}
    </div>
  );
}
