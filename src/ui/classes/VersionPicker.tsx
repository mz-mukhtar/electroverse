import { useEffect, useState } from "react";
import type { Saved } from "../../core/classes";
import { getProject, listProjects, type ProjectSummary, type VersionSummary } from "../../core/projects";
import { failureOf } from "../projects/ProjectsPage";

/** Chooses a saved version of one of this person's projects. */
export function VersionPicker({ which, onPick }: { which: (project: ProjectSummary) => boolean; onPick: (saved: Saved | undefined) => void }) {
  const [projects, setProjects] = useState<ProjectSummary[]>();
  const [project, setProject] = useState<number>();
  const [versions, setVersions] = useState<VersionSummary[]>();
  const [version, setVersion] = useState<number>();
  const [failure, setFailure] = useState<string>();

  useEffect(() => { listProjects().then((all) => setProjects(all.filter(which)), (e) => setFailure(failureOf(e))); }, []);
  useEffect(() => {
    setVersions(undefined);
    setVersion(undefined);
    if (!project) return;
    let current = true;
    getProject(project).then((p) => {
      if (!current) return;
      setVersions(p.versions);
      setVersion(p.versions[0]?.id);
    }, (e) => current && setFailure(failureOf(e)));
    return () => { current = false; };
  }, [project]);
  useEffect(() => onPick(project && version ? { project, version } : undefined), [project, version]);

  if (failure) return <p className="error" role="alert">{failure}</p>;
  if (projects?.length === 0) return <p>You have no project yet. Build a circuit in the <a href="#/open">open lab</a>, save it as a project, then save a version.</p>;
  return (
    <>
      <label>
        Project
        <select value={project ?? ""} onChange={(e) => setProject(Number(e.target.value) || undefined)}>
          <option value="">{projects ? "Choose one" : "Loading…"}</option>
          {projects?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      {versions && versions.length > 0 && (
        <label>
          Saved version
          <select value={version} onChange={(e) => setVersion(Number(e.target.value))}>
            {versions.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </label>
      )}
      {versions?.length === 0 && <p>This project has no saved version. <a href={`#/projects/${project}`}>Open it</a> and save one under Versions.</p>}
    </>
  );
}
