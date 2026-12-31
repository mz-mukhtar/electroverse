import { useEffect, useState } from "react";
import { getGallery, type GalleryPage } from "../../core/public";
import { failureOf } from "../projects/ProjectsPage";
import "../projects/projects.css";

export const date = (seconds: number) => new Date(seconds * 1000).toLocaleDateString(undefined, { dateStyle: "medium" });

/** Every public project, newest first. */
export function Gallery() {
  const [asked, setAsked] = useState({ search: "", page: 1 });
  const [found, setFound] = useState<GalleryPage>();
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    let current = true;
    setFailure(undefined);
    getGallery(asked.search, asked.page).then((g) => current && setFound(g), (e) => current && setFailure(failureOf(e)));
    return () => { current = false; };
  }, [asked]);

  const turn = (by: number) => {
    setAsked((a) => ({ ...a, page: a.page + by }));
    window.scrollTo(0, 0);
  };

  return (
    <>
      <h1>Gallery</h1>
      <p className="lede">Circuits that others have built and published. Open one to read about it and run it, or copy it to change it.</p>
      <form className="named" role="search" onSubmit={(e) => {
        e.preventDefault();
        setAsked({ search: String(new FormData(e.currentTarget).get("search") ?? "").trim(), page: 1 });
      }}>
        <label>Search by title <input name="search" type="search" maxLength={80} /></label>
        <button>Search</button>
      </form>
      {failure && <p className="error" role="alert">{failure}</p>}
      {!found && !failure && <p>Loading…</p>}
      {found && (
        <>
          <p role="status">
            {found.total === 0 ? (asked.search ? `No title has “${asked.search}” in it.` : "Nothing has been published yet.")
              : `${found.total} ${found.total === 1 ? "project" : "projects"}${asked.search && ` with “${asked.search}” in the title`}`}
          </p>
          {found.projects.length > 0 && (
            <ul className="rows gallery-list">
              {found.projects.map((p) => (
                <li key={p.id}>
                  <a href={`#/public/${p.id}`}><span className="what"><strong>{p.title}</strong><span>By {p.author}, {date(p.published_at)}</span></span></a>
                </li>
              ))}
            </ul>
          )}
          {found.pages > 1 && (
            <nav className="pages" aria-label="Pages">
              <button disabled={asked.page <= 1} onClick={() => turn(-1)}>Newer</button>
              <span>Page {asked.page} of {found.pages}</span>
              <button disabled={asked.page >= found.pages} onClick={() => turn(1)}>Older</button>
            </nav>
          )}
        </>
      )}
    </>
  );
}
