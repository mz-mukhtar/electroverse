import { useEffect, useState, type FormEvent } from "react";
import { addComment, COMMENT_LIMIT, deleteComment, getComments, type Comment } from "../../core/projects";
import { day, failureOf } from "./ProjectsPage";

/** The comments on one version. `count` is how many the server last said there were. */
export function Comments({ project, version, name, count, owner, onCount }: {
  project: number;
  version: number;
  name: string;
  count: number;
  /** Whether this person owns the project, and so may delete any of them. */
  owner: boolean;
  onCount: (count: number) => void;
}) {
  const [comments, setComments] = useState<Comment[]>();
  const [failure, setFailure] = useState<string>();
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    if (comments?.length === count) return;
    let current = true;
    getComments(project, version).then((found) => current && setComments(found), (e) => current && setFailure(failureOf(e)));
    return () => { current = false; };
  }, [project, version, count]);

  async function act(run: () => Promise<Comment[]>) {
    setWaiting(true);
    setFailure(undefined);
    try {
      const now = await run();
      setComments(now);
      onCount(now.length);
      return true;
    } catch (e) {
      setFailure(failureOf(e));
      return false;
    } finally {
      setWaiting(false);
    }
  }

  async function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await act(() => addComment(project, version, String(new FormData(form).get("text") ?? "")))) form.reset();
  }

  return (
    <div className="comments">
      {comments?.map((c) => (
        <article key={c.id}>
          <small><strong>{c.by}</strong>, {day(c.created_at)}</small>
          <p>{c.text}</p>
          {(c.mine || owner) && (
            <button className="link" disabled={waiting} aria-label={`Delete the comment by ${c.by}: ${c.text.slice(0, 40)}`}
                    onClick={() => void act(() => deleteComment(project, version, c.id))}>Delete</button>
          )}
        </article>
      ))}
      {comments?.length === 0 && <small>No comments yet.</small>}
      {!comments && !failure && <small>Loading…</small>}
      <form onSubmit={post}>
        <textarea name="text" aria-label={`Comment on ${name}`} rows={2} required maxLength={COMMENT_LIMIT} />
        <button disabled={waiting}>Add comment</button>
      </form>
      {failure && <p className="error" role="alert">{failure}</p>}
    </div>
  );
}
