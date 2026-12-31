import { useEffect, useMemo, useState } from "react";
import { currentUser, features, type User } from "../core/account";
import { logAttempt } from "../core/attempts";
import { About } from "./about/About";
import { AdminPage, ReportedPage } from "./admin/AdminPage";
import { AccountPage, SignInPage, SignUpPage } from "./account/AccountPages";
import { LABS } from "./catalogue";
import { ExperimentPage } from "./experiment/ExperimentPage";
import { Help } from "./help/Help";
import { Home } from "./Home";
import { LabPage } from "./LabPage";
import { LabsPage } from "./LabsPage";
import { Components, TryBench } from "./parts/Components";
import { JoinPage } from "./projects/JoinPage";
import { OpenLab } from "./projects/OpenLab";
import { ProjectPage } from "./projects/ProjectPage";
import { ProjectsPage } from "./projects/ProjectsPage";
import { AssignmentPage } from "./classes/AssignmentPage";
import { ClassesPage, JoinClassPage } from "./classes/ClassesPage";
import { ClassPage } from "./classes/ClassPage";
import { SubmissionPage } from "./classes/SubmissionPage";
import { Gallery } from "./public/Gallery";
import { PublicPage } from "./public/PublicPage";
import { RebuildPage } from "./public/RebuildPage";
import { isWorkPage, parseRoute } from "./route";
import { AttemptContext, ExplainContext, SessionContext, StudyContext } from "./session";
import { TopBar } from "./TopBar";
import { openTour } from "./tour";

function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const changed = () => {
      const withoutTab = (h: string) => h.replace(/\/(manual|experiment|solution)$/, "");
      setHash((old) => {
        if (withoutTab(old) !== withoutTab(window.location.hash)) window.scrollTo(0, 0);
        return window.location.hash;
      });
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  return hash;
}

/** Who is signed in, and what is switched on. A server that does not answer means nothing is. */
function useServer() {
  const [user, setUser] = useState<User | null>();
  const [explaining, setExplaining] = useState(false);
  const [logging, setLogging] = useState(false);
  useEffect(() => {
    // An answer that comes late does not undo a sign-in made meanwhile.
    const known = (found: User | null) => setUser((now) => (now === undefined ? found : now));
    currentUser().then(known, () => known(null));
    features().then((f) => {
      setExplaining(f.explain);
      setLogging(f.attemptLog);
    }, () => {});
  }, []);
  const session = useMemo(() => ({ user, setUser }), [user]);
  return { session, explaining, logging };
}

export function App() {
  const preview = new URLSearchParams(window.location.search).has("preview");
  const route = parseRoute(useHash(), preview);
  const { session, explaining, logging } = useServer();
  const log = logging && session.user ? logAttempt : null;

  // The guide, on a first visit to any page, once that page is drawn. It waits
  // while someone is at work, on a form or a board of their own, rather than take them away.
  const working = isWorkPage(route);
  useEffect(() => {
    if (working) return;
    const timer = setTimeout(openTour, 500);
    return () => clearTimeout(timer);
  }, [working]);

  function content() {
    if (route.page === "about") return <About />;
    if (route.page === "signin") return <SignInPage />;
    if (route.page === "signup") return <SignUpPage />;
    if (route.page === "account") return <AccountPage />;
    if (route.page === "open") return <OpenLab />;
    if (route.page === "help") return <Help code={route.code} />;
    if (route.page === "join") return <JoinPage key={route.token} token={route.token} />;
    if (route.page === "projects") return route.project ? <ProjectPage key={route.project} id={route.project} /> : <ProjectsPage />;
    if (route.page === "gallery") return <Gallery />;
    if (route.page === "public") return route.rebuild ? <RebuildPage key={route.project} id={route.project} /> : <PublicPage key={route.project} id={route.project} />;
    if (route.page === "classes") {
      const { id, assignment, submission, join } = route;
      if (join !== undefined) return <JoinClassPage key={join} token={join} />;
      if (!id) return <ClassesPage />;
      if (submission) return <SubmissionPage key={submission} group={id} id={submission} />;
      return assignment ? <AssignmentPage key={assignment} group={id} id={assignment} /> : <ClassPage key={id} id={id} />;
    }
    if (route.page === "admin") return route.project ? <ReportedPage key={route.project} id={route.project} /> : <AdminPage />;
    if (route.page === "components") {
      return route.bench ? <TryBench item={route.item!} /> : <Components item={route.item} />;
    }
    if (route.page === "labs") return <LabsPage preview={preview} />;
    if (route.page === "lab") return <LabPage lab={route.lab} preview={preview} />;
    if (route.page === "experiment") {
      const lab = LABS.find((l) => l.id === route.lab)!;
      return (
        <ExperimentPage key={`${lab.id}/${route.experiment}`} lab={lab} experiment={route.experiment}
                        tab={route.tab} preview={preview} />
      );
    }
    return <Home />;
  }

  // A bench has its own slim header and its own main.
  const bench = route.page === "experiment" || (route.page === "components" && route.bench)
    || route.page === "open" || route.page === "public" || ((route.page === "projects" || route.page === "admin") && route.project !== undefined)
    || (route.page === "classes" && route.submission !== undefined);

  return (
    <SessionContext.Provider value={session}>
      <ExplainContext.Provider value={explaining}>
        <StudyContext.Provider value={logging}>
          <AttemptContext.Provider value={log}>
            {bench ? content() : (
              <>
                <TopBar page={route.page} />
                <main className={route.page}>
                  {content()}
                  <footer>
                    Device models are generic and nothing was measured on hardware. <a href="#/help">Help with errors</a>
                  </footer>
                </main>
              </>
            )}
          </AttemptContext.Provider>
        </StudyContext.Provider>
      </ExplainContext.Provider>
    </SessionContext.Provider>
  );
}
